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
} as const;

/** A skill's code: lower-case ASCII, digits, `_` and `-` (`mechanical`, `src-2`). */
const SKILL_CODE_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}$/;

/** A colour of a staff member on a board: `#rrggbb`. */
const COLOR_PATTERN = /^#[0-9a-f]{6}$/;

export {
  COLOR_PATTERN,
  DEFAULT_PAGE,
  EMPLOYEE_RECORD_TYPES,
  EMPLOYMENT_TYPES,
  LIMITS,
  SKILL_CODE_PATTERN,
  SKILL_KINDS,
  SKILL_LEVELS,
  STAFF_STATUSES,
  UNIT_KINDS,
  VALIDITY_STATUSES,
};
