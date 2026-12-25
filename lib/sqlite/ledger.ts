import { isCalendarDate, isId } from "@handijitcom/data";
import { searchClause } from "@handijitcom/engine-kit/sqlite";
import {
  accruedSalaries,
  checkLedgerEntryShape,
  LEDGER_KINDS,
  ledgerEffect,
  LIMITS,
  isMonth,
  monthOf,
  salaryIn,
  shiftMonth,
  STAFF_STATUSES,
  validateLedgerEntryInput,
  validateSalaryInput,
} from "@handijitcom/domain-employee";
import type {
  ExpenseType,
  LedgerApi,
  LedgerEntry,
  LedgerEntryId,
  LedgerKind,
  LedgerMonth,
  LedgerTotals,
  PaymentMethod,
  Salary,
  SalaryId,
  SalaryStep,
  StaffId,
  StaffStatus,
} from "@handijitcom/domain-employee";

import { STAFF_SEARCH } from "./context";
import type { Context } from "./context";

/** A row of `employee_salary`. */
type SalaryRow = {
  id: string;
  version: number;
  created_at: string;
  updated_at: string;
  staff_id: string;
  valid_from: string;
  amount: number;
  note: string;
};

/** A row of `employee_ledger_entry` with its staff member's name. */
type EntryRow = {
  id: string;
  version: number;
  created_at: string;
  updated_at: string;
  staff_id: string;
  staff_name: string;
  kind: LedgerKind;
  date: string;
  month: string;
  amount: number;
  description: string;
  expense_type: ExpenseType | "";
  payment_method: PaymentMethod | null;
  source_type: string | null;
  source_id: string | null;
  cash_movement_id: string | null;
  reversal_of: string | null;
  reversed_by: string | null;
};

/** The card fields the ledger reads. */
type StaffRow = {
  id: string;
  name: string;
  hired_on: string | null;
  left_on: string | null;
  deleted_at: string | null;
};

/** A month's sums of each kind of entry. */
type KindSum = { month: string; kind: LedgerKind; total: number };

const toSalary = (row: SalaryRow): Salary => ({
  id: row.id as SalaryId,
  version: row.version,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  staffId: row.staff_id as StaffId,
  validFrom: row.valid_from,
  amount: row.amount,
  note: row.note,
});

const toEntry = (row: EntryRow): LedgerEntry => ({
  id: row.id as LedgerEntryId,
  version: row.version,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  staffId: row.staff_id as StaffId,
  staffName: row.staff_name,
  kind: row.kind,
  date: row.date,
  month: row.month,
  amount: row.amount,
  effect: ledgerEffect(row.kind, row.amount),
  description: row.description,
  expenseType: row.expense_type,
  paymentMethod: row.payment_method,
  sourceType: row.source_type,
  sourceId: row.source_id,
  cashMovementId: row.cash_movement_id,
  reversalOf: row.reversal_of as LedgerEntryId | null,
  reversedBy: row.reversed_by as LedgerEntryId | null,
});

const ENTRIES = `
  SELECT e.id, e.version, e.created_at, e.updated_at, e.staff_id, s.name AS staff_name, e.kind,
         e.date, e.month, e.amount, e.description, e.expense_type, e.payment_method,
         e.source_type, e.source_id, e.cash_movement_id, e.reversal_of, e.reversed_by
    FROM employee_ledger_entry e
    JOIN employee_staff s ON s.id = e.staff_id`;

/** Newest first: by day, then by when it was recorded. */
const NEWEST_FIRST = "ORDER BY e.date DESC, e.created_at DESC, e.id DESC";

/** Salaries oldest start first; of two with the same start, the later made last (it counts). */
const SALARIES = `SELECT * FROM employee_salary WHERE staff_id = ? AND deleted_at IS NULL
  ORDER BY valid_from, created_at, id`;

const zero = (): LedgerTotals => ({
  salary: 0,
  commission: 0,
  tips: 0,
  ownExpenses: 0,
  adjustments: 0,
  entitlement: 0,
  rentCharged: 0,
  rentPaid: 0,
  paid: 0,
  remaining: 0,
  businessExpenses: 0,
});

/** The total each kind of entry is summed in. */
const TOTAL_OF = {
  commission: "commission",
  tip: "tips",
  own_expense: "ownExpenses",
  business_expense: "businessExpenses",
  adjustment: "adjustments",
  advance: "paid",
  salary_payment: "paid",
  rent_charge: "rentCharged",
  rent_payment: "rentPaid",
} as const satisfies Record<LedgerKind, keyof LedgerTotals>;

/** Fills a month's entitlement and its own remaining (before the months before it). */
const settle = (totals: LedgerTotals): LedgerTotals => {
  totals.entitlement =
    totals.salary +
    totals.commission +
    totals.tips +
    totals.ownExpenses +
    totals.adjustments;
  totals.remaining =
    totals.entitlement - totals.rentCharged + totals.rentPaid - totals.paid;
  return totals;
};

const createLedger = (x: Context): LedgerApi => {
  const { stores, texts } = x;

  const staffRow = (id: unknown, deleted = false): StaffRow | undefined =>
    typeof id === "string" && isId(id)
      ? (stores.staff.get(id, { deleted }) as StaffRow | undefined)
      : undefined;

  /** A card a read names: in the bin too (its history stays); otherwise the refusal. */
  const readStaff = (id: unknown): StaffRow =>
    staffRow(id, true) ?? x.fail("staffNotFound");

  /** A live card a write names, or the refusal on the field. */
  const liveStaff = (id: string): StaffRow =>
    staffRow(id) ??
    x.fail("staffNotFound", {}, { staffId: texts.errors.staffNotFound });

  const entryRow = (id: string): EntryRow | undefined =>
    x.get<EntryRow>(`${ENTRIES} WHERE e.id = ? AND e.deleted_at IS NULL`, id);

  const needEntry = (id: unknown): EntryRow =>
    (typeof id === "string" && isId(id) ? entryRow(id) : undefined) ??
    x.fail("ledgerEntryNotFound");

  /** An entry a write may still touch: neither taken back nor the row that takes one back. */
  const openEntry = (id: unknown): EntryRow => {
    const row = needEntry(id);
    if (row.reversal_of !== null || row.reversed_by !== null)
      x.fail("reversedEntry");
    return row;
  };

  const monthArg = (value: unknown, caller: string, field: string): string => {
    if (value === undefined) return monthOf(x.today());
    if (!isMonth(value))
      throw new TypeError(`${caller}: ${field} must be a month YYYY-MM`);
    return value;
  };

  const steps = (staffId: string): SalaryStep[] =>
    x
      .all<SalaryRow>(SALARIES, staffId)
      .map((row) => ({ validFrom: row.valid_from, amount: row.amount }));

  /**
   * A staff member's totals of each month that has any, through `until`, in order: the salary
   * accrued and the sums of the entries counted in it.
   */
  const monthly = (
    staff: StaffRow,
    until: string
  ): { totals: Map<string, LedgerTotals>; salaries: SalaryStep[] } => {
    const salaries = steps(staff.id);
    const totals = new Map<string, LedgerTotals>();
    const of = (month: string): LedgerTotals => {
      let found = totals.get(month);
      if (found === undefined) {
        found = zero();
        totals.set(month, found);
      }
      return found;
    };
    const accrued = accruedSalaries(
      salaries,
      { hiredOn: staff.hired_on, leftOn: staff.left_on },
      until
    );
    for (const [month, amount] of accrued) of(month).salary = amount;
    for (const sum of x.all<KindSum>(
      `SELECT month, kind, SUM(amount) AS total FROM employee_ledger_entry
        WHERE staff_id = ? AND deleted_at IS NULL AND month <= ?
        GROUP BY month, kind`,
      staff.id,
      until
    ))
      of(sum.month)[TOTAL_OF[sum.kind]] += sum.total;
    for (const month of totals.values()) settle(month);
    return { totals, salaries };
  };

  /** The sum of every month's totals. */
  const sumOf = (totals: Iterable<LedgerTotals>): LedgerTotals => {
    const sum = zero();
    for (const month of totals) {
      sum.salary += month.salary;
      sum.commission += month.commission;
      sum.tips += month.tips;
      sum.ownExpenses += month.ownExpenses;
      sum.adjustments += month.adjustments;
      sum.rentCharged += month.rentCharged;
      sum.rentPaid += month.rentPaid;
      sum.paid += month.paid;
      sum.businessExpenses += month.businessExpenses;
    }
    return settle(sum);
  };

  // ------------------------------------------------------------------------------- salaries ---

  const setSalary: LedgerApi["setSalary"] = (input) => {
    const { value, fields } = validateSalaryInput(input, texts);
    x.invalid(fields);
    return x.tx(() => {
      const staff = liveStaff(value.staffId as string);
      const current = x
        .all<SalaryRow>(SALARIES, staff.id)
        .findLast((row) => row.valid_from === value.validFrom);
      // A version names the salary of that month the form read: gone since, it is refused.
      if (current === undefined && value.version !== null)
        x.fail("salaryNotFound");
      if (current !== undefined && value.version === null)
        x.fail("salaryExists", {
          name: staff.name,
          month: value.validFrom as string,
        });
      const values = {
        amount: value.amount,
        note: value.note ?? current?.note ?? "",
      };
      const row = (
        current === undefined
          ? stores.salary.insert({
              staff_id: staff.id,
              valid_from: value.validFrom,
              ...values,
            })
          : stores.salary.update(current.id, value.version as number, values)
      ) as SalaryRow;
      const salary = toSalary(row);
      x.emit({
        type: "employee.salary.saved",
        salary,
        created: current === undefined,
      });
      return salary;
    });
  };

  const salaries: LedgerApi["salaries"] = (staffId) => {
    const staff = readStaff(staffId);
    return x.all<SalaryRow>(SALARIES, staff.id).reverse().map(toSalary);
  };

  const removeSalary: LedgerApi["removeSalary"] = (id, version) => {
    x.tx(() => {
      const row =
        typeof id === "string" && isId(id)
          ? (stores.salary.get(id) as SalaryRow | undefined)
          : undefined;
      if (row === undefined) x.fail("salaryNotFound");
      const removed = stores.salary.remove(row.id, version) as SalaryRow;
      x.emit({ type: "employee.salary.removed", salary: toSalary(removed) });
    });
  };

  // -------------------------------------------------------------------------------- entries ---

  const sourceRow = (
    sourceType: string,
    sourceId: string
  ): EntryRow | undefined =>
    x.get<EntryRow>(
      `${ENTRIES} WHERE e.source_type = ? AND e.source_id = ? AND e.deleted_at IS NULL
          AND e.reversal_of IS NULL AND e.reversed_by IS NULL
        ORDER BY e.created_at, e.id LIMIT 1`,
      sourceType,
      sourceId
    );

  const record: LedgerApi["record"] = (input) => {
    const { value, fields } = validateLedgerEntryInput(input, texts);
    x.invalid(fields);
    if (value.id !== null)
      throw new TypeError("ledger.record: a new entry has no id");
    return x.tx(() => {
      const staff = liveStaff(value.staffId as string);
      const sourceType = value.sourceType ?? null;
      const sourceId = value.sourceId ?? null;
      if (
        sourceType !== null &&
        sourceRow(sourceType, sourceId as string) !== undefined
      )
        x.fail("ledgerSourceTaken", { name: staff.name });
      const date = value.date as string;
      const row = stores.ledgerEntry.insert({
        staff_id: staff.id,
        kind: value.kind,
        date,
        month: value.month ?? monthOf(date),
        amount: value.amount,
        description: value.description ?? "",
        expense_type: value.expenseType,
        payment_method: value.paymentMethod,
        source_type: sourceType,
        source_id: sourceId,
        cash_movement_id: value.cashMovementId ?? null,
      });
      const entry = toEntry(entryRow(row.id as string) as EntryRow);
      x.emit({ type: "employee.ledger.saved", entry, created: true });
      return entry;
    });
  };

  const get: LedgerApi["get"] = (id) => {
    if (typeof id !== "string" || !isId(id)) return null;
    const row = entryRow(id);
    return row === undefined ? null : toEntry(row);
  };

  const bySource: LedgerApi["bySource"] = (sourceType, sourceId) => {
    if (typeof sourceType !== "string" || typeof sourceId !== "string")
      throw new TypeError(
        "ledger.bySource: the source type and the source id are required"
      );
    const row = sourceRow(sourceType, sourceId);
    return row === undefined ? null : toEntry(row);
  };

  const update: LedgerApi["update"] = (input) => {
    if (((input as { id?: unknown } | null)?.id ?? null) === null)
      throw new TypeError("ledger.update: id and version are required");
    const { value, fields } = validateLedgerEntryInput(input, texts);
    x.invalid(fields);
    if (value.id === null)
      throw new TypeError("ledger.update: id and version are required");
    return x.tx(() => {
      const current = openEntry(value.id);
      const date = value.date ?? current.date;
      // A month that followed the old day follows the new one.
      const month =
        value.month ??
        (current.month === monthOf(current.date)
          ? monthOf(date)
          : current.month);
      // The whole entry is checked again for its kind: a new kind may ask for a field.
      const shape = checkLedgerEntryShape(
        {
          kind: value.kind ?? current.kind,
          amount: value.amount ?? current.amount,
          description: value.description ?? current.description,
          expenseType: value.expenseType ?? current.expense_type,
          paymentMethod:
            value.paymentMethod === undefined
              ? current.payment_method
              : value.paymentMethod,
        },
        texts
      );
      x.invalid(shape.fields);
      stores.ledgerEntry.update(current.id, value.version as number, {
        kind: shape.value.kind,
        date,
        month,
        amount: shape.value.amount,
        description: shape.value.description,
        expense_type: shape.value.expenseType,
        payment_method: shape.value.paymentMethod,
        cash_movement_id:
          value.cashMovementId === undefined
            ? current.cash_movement_id
            : value.cashMovementId,
      });
      const entry = toEntry(entryRow(current.id) as EntryRow);
      x.emit({ type: "employee.ledger.saved", entry, created: false });
      return entry;
    });
  };

  /** The entry stays on its day; a row with the opposite amount is added today. */
  const reverse = (row: EntryRow, version: number, today: string): void => {
    const month = monthOf(today);
    const { id } = stores.ledgerEntry.insert({
      staff_id: row.staff_id,
      kind: row.kind,
      date: today,
      // Counted in a month ahead, it is taken back in that month.
      month: row.month > month ? row.month : month,
      amount: -row.amount,
      description: row.description,
      expense_type: row.expense_type,
      payment_method: row.payment_method,
      source_type: row.source_type,
      source_id: row.source_id,
      cash_movement_id: null,
      reversal_of: row.id,
    });
    stores.ledgerEntry.update(row.id, version, { reversed_by: id });
    for (const [at, created] of [
      [row.id, false],
      [id as string, true],
    ] as const)
      x.emit({
        type: "employee.ledger.saved",
        entry: toEntry(entryRow(at) as EntryRow),
        created,
      });
  };

  const remove: LedgerApi["remove"] = (id, version) => {
    x.tx(() => {
      const row = openEntry(id);
      const today = x.today();
      if (row.kind !== "commission" && row.date < today) {
        reverse(row, version, today);
        return;
      }
      const removed = stores.ledgerEntry.remove(row.id, version) as EntryRow;
      x.emit({
        type: "employee.ledger.removed",
        entry: toEntry({ ...row, ...removed, staff_name: row.staff_name }),
      });
    });
  };

  const entries: LedgerApi["entries"] = (query = {}) => {
    const where = ["e.deleted_at IS NULL"];
    const params: (string | number)[] = [];
    if (query.staffId !== undefined) {
      if (typeof query.staffId !== "string" || !isId(query.staffId))
        throw new TypeError("ledger.entries: staffId must be a staff id");
      where.push("e.staff_id = ?");
      params.push(query.staffId);
    }
    if (query.kind !== undefined) {
      if (!(LEDGER_KINDS as readonly string[]).includes(query.kind))
        throw new TypeError("ledger.entries: kind must be a ledger kind");
      where.push("e.kind = ?");
      params.push(query.kind);
    }
    for (const [key, sign] of [
      ["from", ">="],
      ["to", "<="],
    ] as const) {
      const day = query[key];
      if (day === undefined) continue;
      if (typeof day !== "string" || !isCalendarDate(day))
        throw new TypeError(
          `ledger.entries: ${key} must be a calendar day YYYY-MM-DD`
        );
      where.push(`e.date ${sign} ?`);
      params.push(day);
    }
    if (query.search !== undefined && typeof query.search !== "string")
      throw new TypeError("ledger.entries: search must be a string");
    const search = searchClause("e.search", query.search ?? "");
    if (search.sql !== "") where.push(search.sql);
    params.push(...(search.params as string[]));
    const { offset, limit } = x.page(query);
    const filter = where.join(" AND ");
    const total = (
      x.get<{ total: number }>(
        `SELECT COUNT(*) AS total FROM employee_ledger_entry e WHERE ${filter}`,
        ...params
      ) as { total: number }
    ).total;
    const rows = x.all<EntryRow>(
      `${ENTRIES} WHERE ${filter} ${NEWEST_FIRST} LIMIT ? OFFSET ?`,
      ...params,
      limit,
      offset
    );
    return { rows: rows.map(toEntry), total };
  };

  // --------------------------------------------------------------------------------- totals ---

  const balance: LedgerApi["balance"] = (query) => {
    const staff = readStaff(query?.staffId);
    const until = monthArg(query.month, "ledger.balance", "month");
    return sumOf(monthly(staff, until).totals.values());
  };

  const months: LedgerApi["months"] = (query) => {
    const staff = readStaff(query?.staffId);
    const from = monthArg(query.from ?? null, "ledger.months", "from");
    const to = monthArg(query.to ?? null, "ledger.months", "to");
    if (to < from || shiftMonth(from, LIMITS.months) <= to)
      throw new TypeError(
        `ledger.months: from must come before to, at most ${String(LIMITS.months)} months`
      );
    const { totals } = monthly(staff, to);
    const before = [...totals.entries()]
      .filter(([month]) => month < from)
      .map(([, month]) => month);
    let remaining = sumOf(before).remaining;
    const rows: LedgerMonth[] = [];
    for (let month = from; month <= to; month = shiftMonth(month, 1)) {
      const own = totals.get(month) ?? zero();
      remaining += own.remaining;
      rows.push({ month, ...own, remaining });
    }
    return rows;
  };

  const summary: LedgerApi["summary"] = (query = {}) => {
    const until = monthArg(query.month, "ledger.summary", "month");
    const where = ["deleted_at IS NULL"];
    const params: string[] = [];
    const status = query.status ?? "active";
    if (status !== "all") {
      if (!(STAFF_STATUSES as readonly string[]).includes(status))
        throw new TypeError(
          "ledger.summary: status must be a staff status or all"
        );
      where.push("status = ?");
      params.push(status as StaffStatus);
    }
    if (query.search !== undefined && typeof query.search !== "string")
      throw new TypeError("ledger.summary: search must be a string");
    const search = searchClause(STAFF_SEARCH, query.search ?? "");
    if (search.sql !== "") where.push(search.sql);
    params.push(...(search.params as string[]));
    return x
      .all<StaffRow>(
        `SELECT id, name, hired_on, left_on, deleted_at FROM employee_staff s
          WHERE ${where.join(" AND ")} ORDER BY name_sort, id`,
        ...params
      )
      .map((staff) => {
        const { totals, salaries: steps } = monthly(staff, until);
        const sum = sumOf(totals.values());
        return {
          staffId: staff.id as StaffId,
          name: staff.name,
          monthlySalary: salaryIn(steps, until),
          tips: sum.tips,
          adjustments: sum.adjustments,
          entitlement: sum.entitlement,
          rentCharged: sum.rentCharged,
          rentPaid: sum.rentPaid,
          paid: sum.paid,
          remaining: sum.remaining,
          businessExpenses: sum.businessExpenses,
        };
      });
  };

  return {
    setSalary,
    salaries,
    removeSalary,
    record,
    get,
    bySource,
    update,
    remove,
    entries,
    balance,
    months,
    summary,
  };
};

export { createLedger };
