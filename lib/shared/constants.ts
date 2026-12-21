// The module's closed vocabularies and limits. A value stored in a column is one of these; the
// sentences shown for them are the program's (`EMPLOYEE_TEXTS`).

/**
 * The polymorphic type values of the module's records (ORTAK §2: `<short name>.<entity>`), the
 * way another package names them: a scheduling resource's person, a work order line's
 * mechanic, a commission line's staff member, a document attached to a staff card.
 */
const EMPLOYEE_RECORD_TYPES = {
  staff: "employee.staff",
  department: "employee.department",
  skill: "employee.skill",
  salary: "employee.salary",
  ledgerEntry: "employee.ledger_entry",
} as const;

/**
 * Where a staff member stands: `active` works and is planned, `suspended` is kept off the plan
 * for a while (unpaid leave, a long report), `left` no longer works here (the card stays, so
 * history keeps its name).
 */
const STAFF_STATUSES = ["active", "suspended", "left"] as const;

/**
 * How a staff member works for the company: on its payroll, as a self-employed person paid per
 * job, through a subcontractor, as an intern or as a volunteer.
 */
const EMPLOYMENT_TYPES = [
  "employee",
  "freelancer",
  "subcontractor",
  "intern",
  "volunteer",
] as const;

/** A unit of the organisation tree: a department, or a team (a team may sit under either). */
const UNIT_KINDS = ["department", "team"] as const;

/**
 * A skill is what a staff member can do (mechanical, electrical); a qualification is a skill a
 * certificate or licence proves, which runs out and may need its document.
 */
const SKILL_KINDS = ["skill", "qualification"] as const;

/**
 * What `qualifications.validity` says of a staff member's skill on a day: `valid`, `expiring`
 * (runs out within the window asked), `expired`, `missing_document` (the skill needs a document
 * and none is linked), `document_removed` (the linked document is gone or in the bin), or
 * `not_started` (its validity starts later).
 */
const VALIDITY_STATUSES = [
  "valid",
  "expiring",
  "expired",
  "missing_document",
  "document_removed",
  "not_started",
] as const;

/**
 * An entry of a staff member's ledger (tek hesap): `commission` the usta primi the engine posts
 * for a month, `own_expense` a job expense the person paid out of pocket (owed back),
 * `business_expense` spending of the business for the person (meals, travel, SGK premium: a
 * staff cost that does not change what the person is owed), `advance` an advance or a partial
 * payment, `salary_payment` a salary payment, and `adjustment` a manual signed correction (a
 * prorated month, an opening balance) with its reason. For a workplace that rents out places
 * and collects tips: `tip` a tip the business took in for the person (owed to them),
 * `rent_charge` the rent of their place for a period (owed by them), and `rent_payment` rent
 * they paid in.
 */
const LEDGER_KINDS = [
  "commission",
  "own_expense",
  "business_expense",
  "advance",
  "salary_payment",
  "adjustment",
  "tip",
  "rent_charge",
  "rent_payment",
] as const;

/** What an expense was for: meals, travel, the SGK premium, the job itself, or something else. */
const EXPENSE_TYPES = [
  "meal",
  "travel",
  "social_security",
  "job",
  "other",
] as const;

/** How money moved for an entry: in cash (Kasa) or by transfer (Banka). */
const PAYMENT_METHODS = ["cash", "transfer"] as const;

/** The kinds of entry that name an expense type (and only these). */
const EXPENSE_TYPE_KINDS = Object.freeze([
  "own_expense",
  "business_expense",
] as const);

/**
 * The kinds of entry that name a payment method (and only these): money the business paid, and
 * the rent it took in (`rent_payment`).
 */
const PAYMENT_METHOD_KINDS = Object.freeze([
  "advance",
  "salary_payment",
  "business_expense",
  "rent_payment",
] as const);

/**
 * How an entry of each kind moves what the person is owed: `1` adds its amount (entitlement; an
 * adjustment's amount carries its own sign), `-1` takes it off (paid, or a rent charged), `0`
 * leaves it (a staff cost only).
 */
const LEDGER_EFFECTS = Object.freeze({
  commission: 1,
  own_expense: 1,
  business_expense: 0,
  advance: -1,
  salary_payment: -1,
  adjustment: 1,
  tip: 1,
  rent_charge: -1,
  rent_payment: 1,
} as const);

/** A level of a staff member's skill: 1 (beginner) to 5 (master). */
const SKILL_LEVELS = { min: 1, max: 5 } as const;

/** The default page of a list. */
const DEFAULT_PAGE = 50;

/** The lengths and counts the module accepts. */
const LIMITS = {
  code: 40,
  name: 120,
  title: 80,
  note: 1000,
  costCenter: 40,
  color: 7,
  skillsPerStaff: 50,
  page: 500,
  resolve: 500,
  /** The longest a qualification lasts from its start, in months (50 years). */
  validityMonths: 600,
  /** The longest window `qualifications.validity` looks ahead, in days. */
  withinDays: 366,
  /** A ledger entry's description. */
  description: 500,
  /** A ledger entry's source type and source id (the engine's record that posted it). */
  source: 120,
  /** The largest amount of a salary or a ledger entry, in kuruş (one billion lira). */
  amount: 100_000_000_000,
  /** The most months `ledger.months` answers at once (twenty years). */
  months: 240,
} as const;

/** A skill's code: lower-case ASCII, digits, `_` and `-` (`mechanical`, `src-2`). */
const SKILL_CODE_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}$/;

/** A colour of a staff member on a board: `#rrggbb`. */
const COLOR_PATTERN = /^#[0-9a-f]{6}$/;

/**
 * A month `YYYY-MM` (a salary's start, the month a ledger entry counts in), years 1900 to 2999.
 */
const MONTH_PATTERN = /^(19|2[0-9])[0-9]{2}-(0[1-9]|1[0-2])$/;

export {
  COLOR_PATTERN,
  DEFAULT_PAGE,
  EMPLOYEE_RECORD_TYPES,
  EMPLOYMENT_TYPES,
  EXPENSE_TYPE_KINDS,
  EXPENSE_TYPES,
  LEDGER_EFFECTS,
  LEDGER_KINDS,
  LIMITS,
  MONTH_PATTERN,
  PAYMENT_METHOD_KINDS,
  PAYMENT_METHODS,
  SKILL_CODE_PATTERN,
  SKILL_KINDS,
  SKILL_LEVELS,
  STAFF_STATUSES,
  UNIT_KINDS,
  VALIDITY_STATUSES,
};
