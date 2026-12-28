import { fillText, mergeTexts } from "@handijitcom/app-kit";
import type { Period } from "@handijitcom/app-kit";
import { isCalendarDate } from "@handijitcom/data";
import type { FieldIssue } from "@handijitcom/data";
import {
  EMPLOYEE_TEXTS,
  EmployeeError,
  EXPENSE_TYPES,
  isEmployeeError,
  isMonth,
  LIMITS,
  PAYMENT_METHODS,
  staffAccountChannels,
} from "@handijitcom/domain-employee";
import type {
  EmployeeTextOverrides,
  EmployeeTexts,
  StaffAccount,
} from "@handijitcom/domain-employee";
import { inputSchema } from "@handijitcom/engine-kit";
import type { StandardSchema } from "@handijitcom/engine-kit";
import { operation, operationTable } from "@handijitcom/engine-kit/sqlite";
import type {
  OperationTable,
  OperationWorld,
} from "@handijitcom/engine-kit/sqlite";

import type { EmployeeService } from "./service";

/** Options of `staffAccountOps`. */
type StaffAccountOpsOptions = {
  /** The module the operations belong to. Default `personnel`. */
  readonly module?: string;
  /** The channels' prefix (`staffAccountChannels`). Default `personnel`. */
  readonly channel?: string;
  /** Whether the engine rents out places: adds the rent channel. Default false. */
  readonly rent?: boolean;
  /** The program's words over `EMPLOYEE_TEXTS`, as `createStaffAccount` takes them. */
  readonly texts?: EmployeeTextOverrides;
};

/** Reads one input: each field through a check, a wrong one as an issue in the user's words. */
const createReader = (texts: EmployeeTexts) => {
  const t = texts.fields;
  type Read = ReturnType<typeof fieldsOf>;
  const fieldsOf = (given: Readonly<Record<string, unknown>>) => {
    const issues: FieldIssue[] = [];
    const refuse = (field: string, message: string): undefined => {
      issues.push({ field, message });
      return undefined;
    };
    /** Null and nothing are a field left out. */
    const isLeftOut = (field: string): boolean =>
      (given[field] ?? undefined) === undefined;
    const when = <T>(
      field: string,
      isRight: (value: unknown) => boolean,
      message: string,
      isOptional = false
    ): T => {
      if (isOptional && isLeftOut(field)) return undefined as T;
      const value = given[field];
      return (
        isRight(value)
          ? value
          : refuse(field, isLeftOut(field) ? t.required : message)
      ) as T;
    };
    const text = (field: string, max: number): string | undefined => {
      const value = when<string | undefined>(
        field,
        (each) => typeof each === "string",
        t.required,
        true
      )?.trim();
      return value !== undefined && value.length > max
        ? refuse(field, fillText(t.tooLong, { max }))
        : value;
    };
    const amount = (field: string, min: number, message: string): number =>
      when(
        field,
        (value) =>
          Number.isSafeInteger(value) &&
          (value as number) >= min &&
          (value as number) <= LIMITS.amount &&
          (value !== 0 || min === 0),
        message
      );
    const words = (field: string, message: string): string[] | undefined =>
      when<string[] | undefined>(
        field,
        (value) =>
          Array.isArray(value) &&
          value.every((each) => typeof each === "string"),
        message,
        true
      );
    return {
      issues,
      refuse,
      text,
      amount,
      id: (field: string): string =>
        when(
          field,
          (value) => typeof value === "string" && value !== "",
          t.invalidId
        ),
      version: (field: string, isOptional = false) =>
        when<number>(
          field,
          (value) => Number.isSafeInteger(value) && (value as number) >= 1,
          t.invalidVersion,
          isOptional
        ),
      month: (field: string, isOptional = false) =>
        when<string>(field, isMonth, t.invalidMonth, isOptional),
      day: (field: string): string =>
        when(
          field,
          (value) => typeof value === "string" && isCalendarDate(value),
          t.invalidDay
        ),
      /** `from` and `to`, either left open by null; null when neither is sent. */
      range: (): Period | null => {
        if (given["from"] === undefined && given["to"] === undefined)
          return null;
        const day = (field: "from" | "to"): string | null =>
          when<string | undefined>(
            field,
            (value) => typeof value === "string" && isCalendarDate(value),
            t.invalidDay,
            true
          ) ?? null;
        const [from, to] = [day("from"), day("to")];
        if (from !== null && to !== null && from > to)
          refuse("to", t.invalidDay);
        return { from, to };
      },
      choice: <T extends string>(
        field: string,
        options: readonly T[],
        message = t.invalidChoice,
        isOptional = false
      ): T =>
        when(
          field,
          (value) => (options as readonly unknown[]).includes(value),
          message,
          isOptional
        ),
      required: (field: string, max: number, message = t.required): string =>
        text(field, max) || (refuse(field, message) as never),
      ids: (field: string) => words(field, t.invalidId),
      words: (field: string) => words(field, t.invalidChoice),
    };
  };
  return <T>(read: (fields: Read, given: unknown) => T) =>
    inputSchema<T>((value) => {
      const given =
        typeof value === "object" && value !== null
          ? (value as Record<string, unknown>)
          : {};
      const fields = fieldsOf(given);
      const output = read(fields, given);
      // A field refused twice is said once.
      const issues = fields.issues.filter(
        (issue, index) =>
          fields.issues.findIndex((each) => each.field === issue.field) ===
          index
      );
      return issues.length > 0 ? { issues } : { value: output };
    }) as StandardSchema<unknown, T>;
};

/** The channels' names of the fields a refusal names. */
const FIELD_OF: ReadonlyMap<string, string> = new Map([
  ["staffId", "staff"],
  ["paymentMethod", "method"],
]);

/** Runs an operation; a refusal of the service names the channel's fields. */
const answered = <T>(work: () => T): T => {
  try {
    return work();
  } catch (error) {
    if (!isEmployeeError(error) || error.fields.length === 0) throw error;
    throw new EmployeeError(error.message, error.code, {
      fields: error.fields.map(({ field, message }) => ({
        field: FIELD_OF.get(field) ?? field,
        message,
      })),
      details: error.details,
      cause: error,
    });
  }
};

/**
 * The account's operations of an engine (its channels: `staffAccountChannels`,
 * `staffAccountOperations`): the month's list, a person's page and movements, a new person,
 * salaries, payments, expenses, corrections, rent paid in and an entry removed. Each answers
 * `{ ok: true, value }` or the refusal (`operationTable`).
 */
const staffAccountOps = (
  world: OperationWorld,
  { ledger }: Pick<EmployeeService, "ledger">,
  account: StaffAccount,
  {
    module = "personnel",
    channel = "personnel",
    rent = false,
    texts: overrides,
  }: StaffAccountOpsOptions = {}
): OperationTable => {
  const texts = mergeTexts(EMPLOYEE_TEXTS, overrides);
  const t = texts.fields;
  const channels = staffAccountChannels(channel);
  const input = createReader(texts);

  return operationTable(world, module, {
    [channels.summary]: operation({
      input: input((read) => ({
        month: read.month("month", true),
        status: read.choice(
          "status",
          ["active", "left"] as const,
          t.invalidChoice,
          true
        ),
        search: read.text("search", LIMITS.description),
      })),
      run: (query) => account.summary(query),
    }),
    [channels.person]: operation({
      input: input((read) => ({
        staff: read.id("staff"),
        month: read.month("month", true),
      })),
      run: ({ staff, month }) => answered(() => account.person(staff, month)),
    }),
    [channels.ledger]: operation({
      input: input((read) => ({
        staff: read.id("staff"),
        month: read.month("month", true),
        range: read.range(),
      })),
      run: ({ staff, month, range }) =>
        answered(() => account.ledger(staff, month ?? range)),
    }),
    [channels.hire]: operation({
      input: input((read, given) => ({
        name: read.required("name", 200),
        phone: read.text("phone", LIMITS.description),
        title: read.text("title", LIMITS.title),
        skills: read.ids("skills"),
        hiredOn: read.day("hiredOn"),
        salary: read.amount("salary", 0, t.invalidSalary),
        isPlanned: (given as { isPlanned?: unknown }).isPlanned === true,
      })),
      undo: texts.account.hired,
      run: (person) => answered(() => ({ id: account.hire(person) })),
    }),
    // The salary already set from that month is replaced with its version.
    [channels.setSalary]: operation({
      input: input((read) => ({
        staff: read.id("staff"),
        validFrom: read.month("validFrom"),
        amount: read.amount("amount", 0, t.invalidSalary),
        note: read.text("note", LIMITS.description),
        version: read.version("version", true),
      })),
      undo: texts.account.salarySaved,
      run: ({ staff, validFrom, amount, note, version }) =>
        answered(() => {
          const salary = ledger.setSalary({
            staffId: staff,
            validFrom,
            amount,
            ...(note === undefined ? {} : { note }),
            ...(version === undefined ? {} : { version }),
          });
          return { id: salary.id, version: salary.version };
        }),
    }),
    [channels.removeSalary]: operation({
      input: input((read) => ({
        id: read.id("id"),
        version: read.version("version"),
      })),
      undo: texts.account.salaryRemoved,
      run: ({ id, version }) => {
        ledger.removeSalary(id, version);
        return {};
      },
    }),
    [channels.pay]: operation({
      input: input((read) => ({
        staffId: read.id("staff"),
        kind: read.choice("kind", ["advance", "salary_payment"] as const),
        amount: read.amount("amount", 1, t.invalidAmount),
        date: read.day("date"),
        method: read.choice("method", PAYMENT_METHODS, t.paymentMethodRequired),
        description: read.text("description", LIMITS.description),
        accept: read.words("accept"),
      })),
      write: true,
      run: (payment) =>
        answered(() => {
          const entry = account.pay(payment);
          return { id: entry.id, movement: entry.cashMovementId };
        }),
    }),
    [channels.expense]: operation({
      input: input((read) => {
        const paidBy = read.choice("paidBy", ["business", "staff"] as const);
        const method = read.choice(
          "method",
          PAYMENT_METHODS,
          t.paymentMethodRequired,
          true
        );
        if (paidBy === "business" && method === undefined)
          read.refuse("method", t.paymentMethodRequired);
        return {
          staffId: read.id("staff"),
          paidBy,
          expenseType: read.choice(
            "expenseType",
            EXPENSE_TYPES,
            t.expenseTypeRequired
          ),
          amount: read.amount("amount", 1, t.invalidAmount),
          date: read.day("date"),
          method,
          description: read.text("description", LIMITS.description),
          accept: read.words("accept"),
        };
      }),
      write: true,
      run: (expense) =>
        answered(() => {
          const entry = account.expense(expense);
          return { id: entry.id, movement: entry.cashMovementId };
        }),
    }),
    [channels.adjust]: operation({
      input: input((read) => ({
        staffId: read.id("staff"),
        month: read.month("month"),
        amount: read.amount("amount", -LIMITS.amount, t.invalidAdjustment),
        description: read.required(
          "description",
          LIMITS.description,
          t.adjustmentNeedsDescription
        ),
      })),
      undo: texts.account.adjusted,
      run: (correction) =>
        answered(() => ({ id: account.adjust(correction).id })),
    }),
    ...(rent
      ? {
          [channels.receiveRent]: operation({
            input: input((read) => ({
              staffId: read.id("staff"),
              amount: read.amount("amount", 1, t.invalidAmount),
              date: read.day("date"),
              method: read.choice(
                "method",
                PAYMENT_METHODS,
                t.paymentMethodRequired
              ),
              description: read.text("description", LIMITS.description),
              accept: read.words("accept"),
            })),
            write: true,
            run: (payment) =>
              answered(() => {
                const entry = account.receiveRent(payment);
                return { id: entry.id, movement: entry.cashMovementId };
              }),
          }),
        }
      : {}),
    [channels.removeEntry]: operation({
      input: input((read) => ({
        id: read.id("id"),
        version: read.version("version"),
      })),
      write: true,
      run: ({ id, version }) => {
        account.removeEntry(id, version);
        return {};
      },
    }),
  });
};

export { staffAccountOps };
export type { StaffAccountOpsOptions };
