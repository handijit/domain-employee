// The pure entry: the module's vocabularies, texts and errors, the checks of every input, the
// validity rule of a staff member's skill and the bridge a screen reaches the service with. It
// loads in Electron's main process, the data process, a renderer and Node alike, and keeps no
// day rules of its own: `@handijitcom/date` does the day arithmetic, `@handijitcom/app-kit`
// fills its texts and `@handijitcom/data` gives its error class and id checks.
export {
  staffAccountChannels,
  staffAccountOperations,
} from "./shared/account-channels";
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
  EXPENSE_TYPE_KINDS,
  EXPENSE_TYPES,
  LEDGER_EFFECTS,
  LEDGER_KINDS,
  LIMITS,
  PAYMENT_METHOD_KINDS,
  PAYMENT_METHODS,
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
export { SKILL_FIELDS, STAFF_FIELDS } from "./shared/record-fields";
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
export { staffStatementTemplate } from "./shared/statement-template";
export type {
  StaffStatementTemplate,
  StaffStatementTemplateOptions,
} from "./shared/statement-template";
export { EMPLOYEE_TEXTS } from "./shared/texts";
export type { EmployeeTextOverrides, EmployeeTexts } from "./shared/texts";
export {
  checkLedgerEntryShape,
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
  LedgerEntryShape,
} from "./shared/validation";
export type {
  StaffAccount,
  StaffAccountAction,
  StaffAccountDays,
  StaffAccountRow,
  StaffAccountStatus,
  StaffAccountSummary,
  StaffAccountView,
  StaffAdjustInput,
  StaffCommissionPosting,
  StaffExpenseInput,
  StaffFigures,
  StaffHireInput,
  StaffMovement,
  StaffPayInput,
  StaffPerson,
  StaffPostInput,
  StaffRentInput,
  StaffStatement,
} from "./types/account";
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
  ExpenseType,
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
  PaymentMethod,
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
  StaffSort,
  StaffStatus,
  TeamMember,
  TeamMemberInput,
  UnitKind,
  ValidityQuery,
  ValidityRow,
  ValidityStatus,
} from "./types/model";
