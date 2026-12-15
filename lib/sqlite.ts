// The data process's entry: the module's tables and their migration on `@handijitcom/data`, the
// service over the host's data context, and the resolver another package names a staff member
// with. It runs where the database is (Electron's utility process, or Node in a test).
export type {
  EmployeeContactPort,
  EmployeeDocumentPort,
  EmployeeServiceOptions,
  EmployeeUserPort,
} from "./sqlite/context";
export {
  EMPLOYEE_LEDGER_ADJUSTMENT_SQL,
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
export { EMPLOYEE_TABLES } from "./sqlite/tables";
