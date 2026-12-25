import { describe, expect, test } from "vitest";

import * as pure from "../lib/index";
import * as react from "../lib/react";
import * as sqlite from "../lib/sqlite";
import * as testing from "../lib/testing";

// The public surface of every entry, name for name (NPM_PACKAGE.md section 12): a name missing
// or added here is a breaking change or a new feature, never an accident.

describe("entries", () => {
  test("the pure entry", () => {
    expect(Object.keys(pure).sort()).toEqual([
      "DEFAULT_PAGE",
      "EMPLOYEE_API_METHODS",
      "EMPLOYEE_ERROR_REVIVERS",
      "EMPLOYEE_RECORD_TYPES",
      "EMPLOYEE_REFUSAL_CODES",
      "EMPLOYEE_TEXTS",
      "EMPLOYEE_WRITE_METHODS",
      "EMPLOYMENT_TYPES",
      "EXPENSE_TYPES",
      "EXPENSE_TYPE_KINDS",
      "EmployeeError",
      "LEDGER_EFFECTS",
      "LEDGER_KINDS",
      "LIMITS",
      "PAYMENT_METHODS",
      "PAYMENT_METHOD_KINDS",
      "SKILL_FIELDS",
      "SKILL_KINDS",
      "SKILL_LEVELS",
      "STAFF_FIELDS",
      "STAFF_STATUSES",
      "UNIT_KINDS",
      "VALIDITY_STATUSES",
      "accruedSalaries",
      "addMonths",
      "asEmployeeClient",
      "checkLedgerEntryShape",
      "createEmployeeClient",
      "createEmployeeDispatcher",
      "employeeError",
      "hasErrors",
      "holdsSkill",
      "isEmployeeError",
      "isMonth",
      "isPlannable",
      "ledgerEffect",
      "monthOf",
      "reviveEmployeeError",
      "salaryIn",
      "shiftMonth",
      "skillCodeOf",
      "staffAccountChannels",
      "staffAccountOperations",
      "staffLabel",
      "staffStatementTemplate",
      "toFieldIssues",
      "validateDepartmentInput",
      "validateLedgerEntryInput",
      "validateSalaryInput",
      "validateSkillInput",
      "validateStaffInput",
      "validateTeamMemberInput",
      "validityOf",
    ]);
    expect(pure.EMPLOYEE_RECORD_TYPES.staff).toBe("employee.staff");
    expect(Object.isFrozen(pure.EMPLOYEE_API_METHODS)).toBe(true);
  });

  test("the sqlite and testing entries", () => {
    expect(Object.keys(sqlite).sort()).toEqual([
      "EMPLOYEE_LEDGER_ADJUSTMENT_SQL",
      "EMPLOYEE_LEDGER_RENT_SQL",
      "EMPLOYEE_LEDGER_REVERSAL_SQL",
      "EMPLOYEE_LEDGER_SQL",
      "EMPLOYEE_MODULE",
      "EMPLOYEE_SCHEMA_SQL",
      "EMPLOYEE_SCHEMA_STEPS",
      "EMPLOYEE_SCHEMA_VERSION",
      "EMPLOYEE_TABLES",
      "createEmployeeService",
      "createStaffAccount",
      "createStaffResolver",
      "employeeSchemaVersion",
      "migrateEmployeeSchema",
      "seedSkillId",
      "skillRecord",
      "staffAccountOps",
      "staffRecord",
    ]);
    expect(Object.keys(testing).sort()).toEqual([
      "createMemoryDocuments",
      "createMemoryUsers",
    ]);
  });

  test("the react entry", () => {
    expect(Object.keys(react).sort()).toEqual([
      "NewStaffDialog",
      "STAFF_SCREEN_TEXTS",
      "StaffAccountTab",
      "StaffAccountsPage",
      "StaffAdjustDialog",
      "StaffDialog",
      "StaffExpenseDialog",
      "StaffPaymentDialog",
      "StaffProvider",
      "StaffRentDialog",
      "StaffSalariesCard",
      "StaffSalaryDialog",
      "StaffSettings",
      "useStaffAccount",
    ]);
  });
});
