import { daysBetween, getDaysInMonth } from "@handijitcom/date";

import type { StaffStatus, ValidityStatus } from "../types/model";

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

export { addMonths, holdsSkill, isPlannable, staffLabel, validityOf };
export type { ValidityInput };
