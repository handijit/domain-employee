import {
  fillText,
  mergeTexts,
  periodText,
  todayIso,
} from "@handijitcom/app-kit";
import type { Period } from "@handijitcom/app-kit";
import type { DataContext } from "@handijitcom/data/sqlite";
import { MONTH_NAMES } from "@handijitcom/date";
import type { ContactId } from "@handijitcom/domain-party";
import {
  EMPLOYEE_RECORD_TYPES,
  EMPLOYEE_TEXTS,
  employeeError,
  LIMITS,
  monthOf,
  shiftMonth,
} from "@handijitcom/domain-employee";
import type {
  EmployeeTextOverrides,
  LedgerEntry,
  LedgerEntryInput,
  LedgerMonth,
  PaymentMethod,
  Staff,
  StaffAccount,
  StaffAccountDays,
  StaffAccountView,
  StaffFigures,
  StaffMovement,
  StaffRow,
} from "@handijitcom/domain-employee";

import { planningPlace, skillCodesOf } from "./records";
import type { StaffContactsPort, StaffPlanningPort } from "./records";
import type { EmployeeService } from "./service";

/** The source of a commission entry: a person's statement of an approved period. */
const COMMISSION_STATEMENT = "commission.statement";

/** The money of an account entry, for the engine's till or bank. */
type StaffMoneyMovement = {
  /** `out`: the business pays; `in`: the person pays their rent. */
  readonly direction: "out" | "in";
  readonly method: PaymentMethod;
  /** Kuruş, above zero. */
  readonly amount: number;
  readonly date: string;
  readonly partyName: string;
  readonly category: string;
  readonly description: string;
  /** The entry it belongs to: `employee.ledger_entry` and its id. */
  readonly sourceType: string;
  readonly sourceId: string;
  /** The questions the user said yes to (`details.accept` of a refusal); left out when none was. */
  readonly accept?: readonly string[];
};

/** Where the account's money goes through (the engine's treasury), in the entry's transaction. */
type StaffMoneyPort = {
  /** Posts the movement and answers its id; a throw (no open till) undoes the entry. */
  readonly post: (movement: StaffMoneyMovement) => string;
  /** Takes a movement back (a counter-movement today). */
  readonly reverse: (
    movementId: string,
    why: { readonly reason: string }
  ) => void;
};

/** Options of `createStaffAccount`. */
type StaffAccountOptions = {
  readonly money: StaffMoneyPort;
  /** The contacts the cards stand on (`createPartyStore(...).contacts`). */
  readonly contacts: StaffContactsPort;
  /** The plan a new person may be put in; without it nobody is. */
  readonly planning?: StaffPlanningPort;
  /** The company's time zone, where today is taken. Default `Europe/Istanbul`. */
  readonly timeZone?: string;
  /** The program's words over `EMPLOYEE_TEXTS`, as `createEmployeeService` takes them. */
  readonly texts?: EmployeeTextOverrides;
};

/** A month in words ("Aralık 2026"). */
const monthName = (month: string): string =>
  `${MONTH_NAMES[Number(month.slice(5, 7)) - 1] as string} ${String(Number(month.slice(0, 4)))}`;

/** What a month did to what the person is owed. */
const changeOf = (month: LedgerMonth): number =>
  month.entitlement - month.rentCharged + month.rentPaid - month.paid;

/** The total of the account a movement counts in, as `ledger.months` adds it up. */
const TOTAL_OF: Readonly<
  Record<
    StaffMovement["kind"],
    keyof Omit<StaffAccountView["totals"], "remaining">
  >
> = {
  salary: "entitlement",
  commission: "entitlement",
  tip: "entitlement",
  own_expense: "entitlement",
  adjustment: "entitlement",
  advance: "paid",
  salary_payment: "paid",
  business_expense: "businessExpenses",
  rent_charge: "rentCharged",
  rent_payment: "rentPaid",
};

const joined = (parts: readonly string[]): string =>
  parts.filter((part) => part !== "").join(" · ");

/** A field the input may leave out, left out of the write too. */
const describe = (description: string | undefined): { description?: string } =>
  description === undefined ? {} : { description };

/** Every page of a list, one after the other. */
const allPages = <T>(
  read: (page: { offset: number; limit: number }) => {
    rows: T[];
    total: number;
  }
): T[] => {
  const rows: T[] = [];
  for (;;) {
    const page = read({ offset: rows.length, limit: LIMITS.page });
    rows.push(...page.rows);
    if (rows.length >= page.total) return rows;
  }
};

/**
 * Each person's one account over the service's ledger. The month's net salary is accrued, never
 * entered; an approved commission month, a tip, the person's own expenses and the corrections
 * add to what they are owed; the rent of their place and what they are paid take it down.
 *
 * Money moves through `money`: every payment and every expense the business pays goes out, rent
 * the person pays comes in, and the entry keeps the movement's id. Removing an entry takes its
 * movement back; an entry is never edited in place. Taken back on a later day than its own, the
 * entry stays and a row with the opposite amount is added today, as the till's is. An entry the
 * engine posted for a record of its own is one per source and goes only with that record (`unpost`).
 */
const createStaffAccount = (
  context: DataContext,
  service: EmployeeService,
  {
    money,
    contacts,
    planning,
    timeZone = "Europe/Istanbul",
    texts: overrides,
  }: StaffAccountOptions
): StaffAccount => {
  const { staff, ledger } = service;
  const texts = mergeTexts(EMPLOYEE_TEXTS, overrides);
  const { labels, account: words } = texts;

  const today = (): string => todayIso(context.now(), timeZone);
  const thisMonth = (): string => monthOf(today());
  const need = (staffId: string): Staff => {
    const card = staff.get(staffId);
    if (card === null)
      throw employeeError(
        texts,
        "staffNotFound",
        {},
        { staffId: texts.errors.staffNotFound }
      );
    return card;
  };

  /** Every live entry of a person, oldest first (the service pages them newest first). */
  const entriesOf = (staffId: string): LedgerEntry[] =>
    allPages((page) => ledger.entries({ staffId, ...page })).sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
    );

  /** The first month a person's account has anything in: a salary, an entry or the joining. */
  const firstMonthOf = (
    card: Staff,
    entries: readonly LedgerEntry[]
  ): string => {
    const months = [
      ...ledger.salaries(card.id).map((salary) => salary.validFrom),
      ...entries.map((entry) => entry.month),
      ...(card.hiredOn === null ? [] : [monthOf(card.hiredOn)]),
    ].sort();
    return months[0] ?? thisMonth();
  };

  const figuresOf = (staffId: string, at: string): StaffFigures => {
    const [row] = ledger.months({ staffId, from: at, to: at }) as [LedgerMonth];
    return {
      month: at,
      entitlement: row.entitlement,
      paid: row.paid,
      businessExpenses: row.businessExpenses,
      rentCharged: row.rentCharged,
      rentPaid: row.rentPaid,
      remaining: row.remaining,
      carried: row.remaining - changeOf(row),
    };
  };

  const monthView = (card: Staff, chosen: string | null): StaffAccountView => {
    const entries = entriesOf(card.id);
    const last = [thisMonth(), ...entries.map((entry) => entry.month)]
      .sort()
      .at(-1) as string;
    const to = chosen ?? last;
    const start = chosen ?? firstMonthOf(card, entries);
    const earliest = shiftMonth(to, 1 - LIMITS.months);
    // Someone who joins in a later month has nothing yet: this month alone.
    const from = start > to ? to : start < earliest ? earliest : start;
    const months = ledger.months({ staffId: card.id, from, to });
    const first = months[0] as LedgerMonth;
    const opening = first.remaining - changeOf(first);
    const shown = new Set(months.map((row) => row.month));
    const salaries: Omit<StaffMovement, "remaining">[] = months
      .filter((row) => row.salary !== 0)
      .map((row) => ({
        id: null,
        version: null,
        kind: "salary",
        kindLabel: words.salary,
        date: `${row.month}-01`,
        month: row.month,
        description: "",
        expenseType: "",
        paymentMethod: null,
        method: null,
        amount: row.salary,
        signed: row.salary,
        isRemovable: false,
      }));
    const moves: Omit<StaffMovement, "remaining">[] = entries
      .filter((entry) => shown.has(entry.month))
      .map((entry) => ({
        id: entry.id,
        version: entry.version,
        kind: entry.kind,
        kindLabel:
          entry.reversalOf === null
            ? labels.ledgerKind[entry.kind]
            : fillText(words.cancelled, {
                kind: labels.ledgerKind[entry.kind],
              }),
        date: entry.date,
        month: entry.month,
        description: entry.description,
        expenseType:
          entry.expenseType === "" ? "" : labels.expenseType[entry.expenseType],
        paymentMethod:
          entry.paymentMethod === null
            ? null
            : labels.paymentMethod[entry.paymentMethod],
        method: entry.paymentMethod,
        amount: entry.amount,
        signed: entry.effect,
        isRemovable:
          entry.kind !== "commission" &&
          entry.sourceType === null &&
          entry.reversalOf === null &&
          entry.reversedBy === null,
      }));
    // Within a month the salary comes first (on its first day), then the entries by their day.
    let remaining = opening;
    const rows = [...salaries, ...moves]
      .sort(
        (a, b) =>
          a.month.localeCompare(b.month) ||
          Number(b.id === null) - Number(a.id === null) ||
          a.date.localeCompare(b.date)
      )
      .map((row): StaffMovement => {
        remaining += row.signed;
        return { ...row, remaining };
      });
    const totals = {
      entitlement: 0,
      paid: 0,
      businessExpenses: 0,
      rentCharged: 0,
      rentPaid: 0,
    };
    for (const row of months)
      for (const key of Object.keys(totals) as (keyof typeof totals)[])
        totals[key] += row[key];
    return {
      month: chosen,
      from,
      to,
      opening,
      rows,
      totals: { ...totals, remaining },
    };
  };

  /** The movements of two days, in the order of their days, with what the days before them left. */
  const daysView = (card: Staff, { from, to }: Period): StaffAccountView => {
    const all = monthView(card, null);
    const totals = {
      entitlement: 0,
      paid: 0,
      businessExpenses: 0,
      rentCharged: 0,
      rentPaid: 0,
    };
    let { opening } = all;
    const rows: StaffMovement[] = [];
    let remaining = opening;
    // A month's salary is on its first day, before that day's own movements.
    const inOrder = [...all.rows].sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        Number(b.id === null) - Number(a.id === null)
    );
    for (const row of inOrder) {
      if (to !== null && row.date > to) break;
      remaining += row.signed;
      if (from !== null && row.date < from) {
        opening = remaining;
        continue;
      }
      totals[TOTAL_OF[row.kind]] += row.amount;
      rows.push({ ...row, remaining });
    }
    return { ...all, opening, rows, totals: { ...totals, remaining } };
  };

  const view = (card: Staff, days: StaffAccountDays): StaffAccountView =>
    typeof days === "object" && days !== null
      ? daysView(card, days)
      : monthView(card, days);

  // --------------------------------------------------------------------------------- writes ---

  const movementOf = (
    entry: LedgerEntry,
    method: PaymentMethod,
    accept: readonly string[] | undefined
  ): StaffMoneyMovement => ({
    direction: entry.kind === "rent_payment" ? "in" : "out",
    method,
    amount: entry.amount,
    date: entry.date,
    partyName: entry.staffName,
    category: words.category,
    description: joined([
      fillText(words.movementNote, {
        kind: labels.ledgerKind[entry.kind],
        name: entry.staffName,
      }),
      entry.expenseType === "" ? "" : labels.expenseType[entry.expenseType],
      entry.description,
    ]),
    sourceType: EMPLOYEE_RECORD_TYPES.ledgerEntry,
    sourceId: entry.id,
    ...(accept === undefined ? {} : { accept }),
  });

  /** Money is paid today or was paid before: a wrong year would sit on the account for good. */
  const notAhead = <T extends { readonly date: string }>(input: T): T => {
    if (input.date > today())
      throw employeeError(
        texts,
        "futurePayment",
        {},
        { date: texts.errors.futurePayment }
      );
    return input;
  };

  /** Records an entry and, when money moved, its movement, whose id the entry keeps. */
  const record = (
    input: LedgerEntryInput,
    accept?: readonly string[]
  ): LedgerEntry =>
    context.transaction(() => {
      need(input.staffId);
      const entry = ledger.record(input);
      if (entry.paymentMethod === null) return entry;
      return ledger.update({
        id: entry.id,
        version: entry.version,
        cashMovementId: money.post(
          movementOf(entry, entry.paymentMethod, accept)
        ),
      });
    });

  /** An entry and its movement go together, so a movement is taken back once. */
  const take = (entry: LedgerEntry, version: number): void => {
    context.transaction(() => {
      if (entry.cashMovementId !== null)
        money.reverse(entry.cashMovementId, {
          reason: fillText(words.reversal, {
            kind: labels.ledgerKind[entry.kind],
            name: entry.staffName,
          }),
        });
      ledger.remove(entry.id, version);
    });
  };

  const postOnce: StaffAccount["postOnce"] = (input) =>
    ledger.bySource(input.sourceType, input.sourceId) === null
      ? record(input)
      : null;

  return Object.freeze({
    summary: ({ month: at = thisMonth(), status = "active", search } = {}) => {
      const cards = new Map(
        allPages((page) => staff.list({ status: "all", ...page })).map(
          (card) => [card.id, card] as const
        )
      );
      const counts = { active: 0, left: 0 };
      for (const card of cards.values())
        counts[card.status === "left" ? "left" : "active"] += 1;
      const wanted = search?.trim() ?? "";
      const rows = ledger
        .summary({
          status: "all",
          month: at,
          ...(wanted === "" ? {} : { search: wanted }),
        })
        .map((row) => ({ ...row, card: cards.get(row.staffId) as StaffRow }))
        .filter(({ card }) => (card.status === "left") === (status === "left"))
        .map(({ card, monthlySalary }) => {
          const figures = figuresOf(card.id, at);
          return {
            id: card.id,
            name: card.name,
            title: card.title,
            monthlySalary,
            entitlement: figures.entitlement,
            rentCharged: figures.rentCharged,
            paid: figures.paid,
            remaining: figures.remaining,
          };
        });
      return { month: at, rows, counts };
    },
    person: (staffId, at = thisMonth()) => {
      const card = need(staffId);
      const place = planning?.find(card.id) ?? null;
      const salaries = ledger.salaries(card.id);
      return {
        card: {
          id: card.id,
          version: card.version,
          name: card.name,
          title: card.title,
          phone: contacts.get(card.contactId as ContactId)?.phoneE164 ?? "",
          skills: card.skills.map((skill) => ({
            id: skill.skillId,
            name: skill.name,
          })),
          status: card.status,
          hiredOn: card.hiredOn,
          leftOn: card.leftOn,
        },
        salaries: salaries.map(({ id, version, validFrom, amount, note }) => ({
          id,
          version,
          validFrom,
          amount,
          note,
        })),
        // Newest start first: the one in effect is the first that has begun.
        monthlySalary:
          salaries.find((salary) => salary.validFrom <= at)?.amount ?? null,
        resource:
          place === null
            ? null
            : {
                id: place.id,
                version: place.version,
                name: place.name,
                dailyCapacityMin: place.dailyCapacityMin,
                status: place.status,
              },
        figures: figuresOf(card.id, at),
      };
    },
    ledger: (staffId, days = null) => view(need(staffId), days),
    statement: (staffId, days = null) => {
      const card = need(staffId);
      const { from, to, opening, rows, totals } = view(card, days);
      const range = typeof days === "object" ? days : null;
      const last =
        typeof days === "string"
          ? days
          : range !== null && range.to !== null
            ? monthOf(range.to)
            : thisMonth();
      const salary = ledger
        .salaries(card.id)
        .find((each) => each.validFrom <= last);
      return {
        document: { title: words.statementTitle, subtitle: card.name },
        person: {
          name: card.name,
          title: card.title,
          monthlySalary: salary?.amount ?? 0,
        },
        period:
          range !== null
            ? periodText(range)
            : days === null && from !== to
              ? `${monthName(from)} – ${monthName(to)}`
              : monthName(to),
        opening,
        rows: rows.map((row) => ({
          date: row.date,
          kindLabel: row.kindLabel,
          description: joined([
            row.expenseType,
            row.paymentMethod ?? "",
            row.description,
          ]),
          signed: row.signed,
          remaining: row.remaining,
        })),
        totals,
        rentChargedLabel: labels.ledgerTotals.rentCharged,
        rentPaidLabel: labels.ledgerTotals.rentPaid,
        remainingLabel:
          totals.remaining < 0 ? words.remainingOwing : words.remainingOwed,
        remainingAmount: Math.abs(totals.remaining),
      };
    },
    hire: ({ name, phone = "", title, skills, hiredOn, salary, isPlanned }) =>
      context.transaction(() => {
        const contact = contacts.save({
          kind: "employee",
          entity: "person",
          openAccount: false,
          name,
          ...(phone === "" ? {} : { phone }),
        });
        const codes = skillCodesOf(service, texts, skills ?? []);
        const card = staff.save({
          contactId: contact.id,
          title: title ?? "",
          hiredOn,
          skills: codes,
        });
        ledger.setSalary({
          staffId: card.id,
          validFrom: monthOf(hiredOn),
          amount: salary,
        });
        if (isPlanned)
          planning?.save(
            planningPlace(card.id, card.name, codes, contact.phoneE164)
          );
        return card.id;
      }),
    removeStaff: (staffId, version) => {
      context.transaction(() => {
        const card = need(staffId);
        if (ledger.entries({ staffId, limit: 1 }).total > 0)
          throw employeeError(texts, "staffHasEntries", { name: card.name });
        staff.remove(staffId, version);
      });
    },
    pay: ({ method, description, accept, ...input }) =>
      record(
        {
          ...notAhead(input),
          paymentMethod: method,
          ...describe(description),
        },
        accept
      ),
    expense: ({ paidBy, method, description, accept, ...input }) =>
      record(
        {
          ...notAhead(input),
          kind: paidBy === "business" ? "business_expense" : "own_expense",
          paymentMethod: method ?? null,
          ...describe(description),
        },
        accept
      ),
    adjust: ({ month, ...input }) => {
      const day = today();
      return record({
        ...input,
        kind: "adjustment",
        date: monthOf(day) === month ? day : `${month}-01`,
        month,
      });
    },
    receiveRent: ({ method, description, accept, ...input }) =>
      record(
        {
          ...notAhead(input),
          kind: "rent_payment",
          paymentMethod: method,
          ...describe(description),
        },
        accept
      ),
    removeEntry: (entryId, version) => {
      const entry = ledger.get(entryId);
      if (entry === null) throw employeeError(texts, "ledgerEntryNotFound");
      if (entry.kind === "commission")
        throw employeeError(texts, "commissionEntry");
      if (entry.sourceType !== null) throw employeeError(texts, "postedEntry");
      if (entry.reversedBy !== null)
        throw employeeError(texts, "reversedEntry");
      take(entry, version);
    },
    post: (input) => record(input),
    postOnce,
    unpost: (sourceType, sourceId) => {
      const entry = ledger.bySource(sourceType, sourceId);
      if (entry === null) return false;
      take(entry, entry.version);
      return true;
    },
    postCommission: ({ periodId, label, endsOn, lines }) => {
      context.transaction(() => {
        for (const { staffId, amount } of lines) {
          if (amount <= 0) continue;
          ledger.record({
            staffId,
            kind: "commission",
            date: endsOn,
            amount,
            description: fillText(words.commissionNote, {
              kind: labels.ledgerKind.commission,
              period: label,
            }),
            sourceType: COMMISSION_STATEMENT,
            sourceId: `${periodId}:${staffId}`,
          });
        }
      });
    },
    unpostCommission: ({ periodId }) =>
      context.transaction(() => {
        // Every person's statement of the period: `<period>:<staff>`.
        const posted = context.db
          .prepare(
            `SELECT id, version FROM employee_ledger_entry
             WHERE source_type = ? AND source_id > ? || ':' AND source_id < ? || ';' AND deleted_at IS NULL`
          )
          .all(COMMISSION_STATEMENT, periodId, periodId) as {
          id: string;
          version: number;
        }[];
        for (const { id, version } of posted) ledger.remove(id, version);
        return posted.length;
      }),
  } satisfies StaffAccount);
};

export { createStaffAccount };
export type { StaffAccountOptions, StaffMoneyMovement, StaffMoneyPort };
