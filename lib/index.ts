// The pure entry: the module's vocabularies, texts and errors, the checks of every input, the
// validity rule of a staff member's skill and the bridge a screen reaches the service with. It
// loads in Electron's main process, the data process, a renderer and Node alike, and keeps no
// day rules of its own: `@handijitcom/date` does the day arithmetic, `@handijitcom/app-kit`
// fills its texts and `@handijitcom/data` gives its error class and id checks.
export {
  asEmployeeClient,
  createEmployeeClient,
  createEmployeeDispatcher,
  EMPLOYEE_API_METHODS,
  EMPLOYEE_ERROR_REVIVERS,
  EMPLOYEE_WRITE_METHODS,
} from "./shared/api-methods";
export {
  DEFAULT_PAGE,
  EMPLOYEE_RECORD_TYPES,
  EMPLOYMENT_TYPES,
  LEDGER_EFFECTS,
  LEDGER_KINDS,
  LIMITS,
  SKILL_KINDS,
  SKILL_LEVELS,
  STAFF_STATUSES,
  UNIT_KINDS,
  VALIDITY_STATUSES,
} from "./shared/constants";
export {
  EMPLOYEE_REFUSAL_CODES,
  EmployeeError,
  employeeError,
  hasErrors,
  isEmployeeError,
  reviveEmployeeError,
  toFieldIssues,
} from "./shared/errors";
export type {
  EmployeeErrorCode,
  EmployeeRefusal,
  FieldErrors,
} from "./shared/errors";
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
} from "./shared/rules";
export type { Employment, SalaryStep, ValidityInput } from "./shared/rules";
export { EMPLOYEE_TEXTS } from "./shared/texts";
export type { EmployeeTextOverrides, EmployeeTexts } from "./shared/texts";
export {
  skillCodeOf,
  validateDepartmentInput,
  validateLedgerEntryInput,
  validateSalaryInput,
  validateSkillInput,
  validateStaffInput,
  validateTeamMemberInput,
} from "./shared/validation";
export type {
  CheckedDepartment,
  CheckedLedgerEntry,
  CheckedSalary,
  CheckedSkill,
  CheckedStaff,
  CheckedStaffSkill,
} from "./shared/validation";
export type {
  DepartmentApi,
  EmployeeApi,
  EmployeeClient,
  EmployeeMethod,
  LedgerApi,
  QualificationApi,
  SkillApi,
  StaffApi,
  TeamApi,
} from "./types/api";
export type {
  DepartmentId,
  LedgerEntryId,
  SalaryId,
  SkillId,
  StaffId,
  StaffSkillId,
  TeamMemberId,
} from "./types/ids";
export type {
  Department,
  DepartmentFields,
  DepartmentInput,
  DepartmentNode,
  EmployeeEvent,
  EmploymentType,
  LedgerBalanceQuery,
  LedgerEntry,
  LedgerEntryChange,
  LedgerEntryInput,
  LedgerEntryList,
  LedgerEntryQuery,
  LedgerKind,
  LedgerMonth,
  LedgerMonthsQuery,
  LedgerSummaryQuery,
  LedgerSummaryRow,
  LedgerTotals,
  RecordMeta,
  Salary,
  SalaryInput,
  Skill,
  SkillFields,
  SkillInput,
  SkillKind,
  SkillSeed,
  Staff,
  StaffFields,
  StaffInput,
  StaffList,
  StaffQuery,
  StaffResolution,
  StaffRow,
  StaffSkill,
  StaffSkillInput,
  StaffStatus,
  TeamMember,
  TeamMemberInput,
  UnitKind,
  ValidityQuery,
  ValidityRow,
  ValidityStatus,
} from "./types/model";
