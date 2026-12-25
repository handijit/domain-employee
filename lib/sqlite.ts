// The data process's entry: the module's tables and their migration on `@handijitcom/data`, the
// service over the host's data context, and the resolver another package names a staff member
// with. It runs where the database is (Electron's utility process, or Node in a test).
export { createStaffAccount } from "./sqlite/account";
export type {
  StaffAccountOptions,
  StaffMoneyMovement,
  StaffMoneyPort,
} from "./sqlite/account";
export { staffAccountOps } from "./sqlite/account-ops";
export type { StaffAccountOpsOptions } from "./sqlite/account-ops";
export type {
  EmployeeContactPort,
  EmployeeDocumentPort,
  EmployeeServiceOptions,
  EmployeeUserPort,
} from "./sqlite/context";
export { skillRecord, staffRecord } from "./sqlite/records";
export type {
  EmployeeRecord,
  EmployeeRecordQuery,
  EmployeeRecordRow,
  EmployeeRecordSave,
  EmployeeRecordVersion,
  SkillRecordOptions,
  StaffContactsPort,
  StaffPlace,
  StaffPlanningPort,
  StaffRecord,
  StaffRecordChange,
  StaffRecordExtra,
  StaffRecordOptions,
} from "./sqlite/records";
export {
  EMPLOYEE_LEDGER_ADJUSTMENT_SQL,
  EMPLOYEE_LEDGER_RENT_SQL,
  EMPLOYEE_LEDGER_REVERSAL_SQL,
  EMPLOYEE_LEDGER_SQL,
  EMPLOYEE_MODULE,
  EMPLOYEE_SCHEMA_SQL,
  EMPLOYEE_SCHEMA_STEPS,
  EMPLOYEE_SCHEMA_VERSION,
  employeeSchemaVersion,
  migrateEmployeeSchema,
} from "./sqlite/schema";
export type { MigrateEmployeeOptions } from "./sqlite/schema";
export { createEmployeeService, createStaffResolver } from "./sqlite/service";
export type { EmployeeService, StaffResolver } from "./sqlite/service";
export { seedSkillId } from "./sqlite/skills";
export type { SubjectMove, SubjectMover } from "./sqlite/subject-move";
export { EMPLOYEE_TABLES } from "./sqlite/tables";
