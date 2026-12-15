// The module's record ids: UUIDv7 strings (ORTAK §3), branded so that one kind of id is not
// passed where another is expected. A plain string from a screen or another process is checked
// by the service and accepted.

declare const brand: unique symbol;

/** An id of one kind of record. */
type Id<Kind extends string> = string & { readonly [brand]: Kind };

type StaffId = Id<"employee.staff">;
type DepartmentId = Id<"employee.department">;
type SkillId = Id<"employee.skill">;
type StaffSkillId = Id<"employee.staff_skill">;
type TeamMemberId = Id<"employee.team_member">;
type SalaryId = Id<"employee.salary">;
type LedgerEntryId = Id<"employee.ledger_entry">;

export type {
  DepartmentId,
  LedgerEntryId,
  SalaryId,
  SkillId,
  StaffId,
  StaffSkillId,
  TeamMemberId,
};
