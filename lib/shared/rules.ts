import { daysBetween, getDaysInMonth } from "@handijitcom/date";

import type { LedgerKind, StaffStatus, ValidityStatus } from "../types/model";
import { LEDGER_EFFECTS, MONTH_PATTERN } from "./constants";

// The module's rules that every process shares: a qualification's end from its length, whether
// a staff member's skill holds on a day, and how another package labels a staff member. Pure:
// the day arithmetic is `@handijitcom/date`'s.

/**
 * The calendar day `months` months after `day`, the day of the month kept and clamped to the
 * month's length (31 January plus one month is 28 or 29 February). A qualification taken on
 * 15 January 2026 for 60 months runs until 15 January 2031.
 */
const addMonths = (day: string, months: number): string => {
  const [year, month, date] = day.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const index = year * 12 + (month - 1) + months;
  const nextYear = Math.floor(index / 12);
  const nextMonth = index - nextYear * 12 + 1;
  const nextDate = Math.min(date, getDaysInMonth(nextYear, nextMonth));
  return `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}-${String(nextDate).padStart(2, "0")}`;
};

/** What `validityOf` reads of a staff member's skill. */
type ValidityInput = {
  validFrom: string | null;
  validUntil: string | null;
  /** Whether the skill needs a linked document. */
  documentRequired: boolean;
  documentId: string | null;
  /**
   * The linked document as `domain-attachment` has it: its expiry, and whether it is gone or in
   * the bin. `undefined` when no documents port is bound (the document is then taken on trust).
   */
  document?: { expiresOn: string | null; removed: boolean } | undefined;
};

/** Whether a staff member's skill holds on `on`, until when, and how many days are left. */
const validityOf = (
  input: ValidityInput,
  on: string,
  withinDays: number
): {
  status: ValidityStatus;
  validUntil: string | null;
  daysLeft: number | null;
} => {
  const fromDocument =
    input.document === undefined || input.document.removed
      ? null
      : input.document.expiresOn;
  const ends = [input.validUntil, fromDocument].filter(
    (end): end is string => end !== null
  );
  const validUntil = ends.length === 0 ? null : (ends.sort()[0] as string);
  const daysLeft = validUntil === null ? null : daysBetween(on, validUntil);
  const status: ValidityStatus =
    input.documentId !== null && input.document?.removed === true
      ? "document_removed"
      : input.documentRequired && input.documentId === null
        ? "missing_document"
        : input.validFrom !== null && input.validFrom > on
          ? "not_started"
          : daysLeft !== null && daysLeft < 0
            ? "expired"
            : daysLeft !== null && daysLeft <= withinDays
              ? "expiring"
              : "valid";
  return { status, validUntil, daysLeft };
};

/** Whether a status counts as holding the skill (planned work may rely on it). */
const holdsSkill = (status: ValidityStatus): boolean =>
  status === "valid" || status === "expiring";

/** A staff member's label in another package: "Ali Yılmaz — Usta", or the name alone. */
const staffLabel = (name: string, title: string): string =>
  title === "" ? name : `${name} — ${title}`;

/** Whether a staff member can be planned. */
const isPlannable = (status: StaffStatus): boolean => status === "active";

// ------------------------------------------------------------------------------------ ledger ---

/** Whether a value is a month `YYYY-MM` (years 1900 to 2999). */
const isMonth = (value: unknown): value is string =>
  typeof value === "string" && MONTH_PATTERN.test(value);

/** The month `YYYY-MM` of a calendar day `YYYY-MM-DD`. */
const monthOf = (day: string): string => day.slice(0, 7);

/** The month `count` months after `month` (`YYYY-MM`; before it when `count` is negative). */
const shiftMonth = (month: string, count: number): string => {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
  const next = index + count;
  const year = Math.floor(next / 12);
  return `${String(year).padStart(4, "0")}-${String(next - year * 12 + 1).padStart(2, "0")}`;
};

/** A monthly salary from a month on (`ledger.setSalary`), as the accrual reads it. */
type SalaryStep = { validFrom: string; amount: number };

/** The days a staff member joined and left, as the accrual reads them. */
type Employment = { hiredOn: string | null; leftOn: string | null };

/**
 * The salary in effect in `month`: the one with the latest start on or before it (of two with
 * the same start, the later in the list), or null before the first.
 */
const salaryIn = (
  steps: readonly SalaryStep[],
  month: string
): number | null => {
  let found: SalaryStep | null = null;
  for (const step of steps)
    if (
      step.validFrom <= month &&
      (found === null || step.validFrom >= found.validFrom)
    )
      found = step;
  return found === null ? null : found.amount;
};

/**
 * The salary a staff member is owed for each month, from the first salary's start through
 * `until`: the salary in effect that month, a whole month for every month worked (no
 * proration), none before the month of `hiredOn` or after the month of `leftOn`. Only the
 * months that accrue are in the map, in order.
 */
const accruedSalaries = (
  steps: readonly SalaryStep[],
  employment: Employment,
  until: string
): Map<string, number> => {
  const accrued = new Map<string, number>();
  if (steps.length === 0) return accrued;
  const first = steps.reduce(
    (earliest, step) => (step.validFrom < earliest ? step.validFrom : earliest),
    until
  );
  const hired =
    employment.hiredOn === null ? null : monthOf(employment.hiredOn);
  const left = employment.leftOn === null ? null : monthOf(employment.leftOn);
  for (let month = first; month <= until; month = shiftMonth(month, 1)) {
    if (hired !== null && month < hired) continue;
    if (left !== null && month > left) break;
    const amount = salaryIn(steps, month);
    if (amount !== null) accrued.set(month, amount);
  }
  return accrued;
};

/** What an entry does to what the person is owed: its amount, minus it, or 0. */
const ledgerEffect = (kind: LedgerKind, amount: number): number =>
  LEDGER_EFFECTS[kind] === 0 ? 0 : LEDGER_EFFECTS[kind] * amount;

export {
  accruedSalaries,
  addMonths,
  holdsSkill,
  isMonth,
  isPlannable,
  ledgerEffect,
  monthOf,
  salaryIn,
  shiftMonth,
  staffLabel,
  validityOf,
};
export type { Employment, SalaryStep, ValidityInput };
