import { DatabaseSync } from "node:sqlite";

import { migrateDataTables, migrateModule } from "@handijitcom/data/sqlite";
import { migratePartySchema } from "@handijitcom/domain-party/sqlite";
import { describe, expect, test } from "vitest";

import {
  createStaffResolver,
  EMPLOYEE_LEDGER_SQL,
  EMPLOYEE_MODULE,
  EMPLOYEE_SCHEMA_SQL,
  EMPLOYEE_SCHEMA_STEPS,
  EMPLOYEE_SCHEMA_VERSION,
  EMPLOYEE_TABLES,
  employeeSchemaVersion,
  migrateEmployeeSchema,
} from "../../lib/sqlite";
import { openDb, openService } from "../support/db";

describe("schema", () => {
  test("two steps, idempotent, versioned in employee_schema", () => {
    const db = new DatabaseSync(":memory:");
    migrateDataTables(db);
    migratePartySchema(db);
    expect(employeeSchemaVersion(db)).toBe(0);
    expect(migrateEmployeeSchema(db)).toEqual({ from: 0, to: 2 });
    expect(
      migrateEmployeeSchema(db, { transaction: (work) => work() })
    ).toEqual({ from: 2, to: 2 });
    expect(employeeSchemaVersion(db)).toBe(EMPLOYEE_SCHEMA_VERSION);
    expect(EMPLOYEE_SCHEMA_STEPS).toEqual([
      EMPLOYEE_SCHEMA_SQL,
      EMPLOYEE_LEDGER_SQL,
    ]);
  });

  test("a file at version 1 takes the ledger's step alone", () => {
    const db = new DatabaseSync(":memory:");
    migrateDataTables(db);
    migratePartySchema(db);
    migrateModule(db, { name: "employee", steps: [EMPLOYEE_SCHEMA_SQL] });
    expect(employeeSchemaVersion(db)).toBe(1);
    expect(migrateEmployeeSchema(db)).toEqual({ from: 1, to: 2 });
    expect(() =>
      db.exec(`INSERT INTO employee_ledger_entry (id, created_at, updated_at, staff_id, kind, date, month, amount)
               VALUES ('0193a3c4-7e21-7a3b-9c4d-000000000001', 'x', 'x', 's', 'bonus', '2026-11-01', '2026-11', 1)`)
    ).toThrow(/CHECK/);
  });

  test("the declared tables match the made ones, column for column", () => {
    const db = openDb();
    for (const table of Object.values(EMPLOYEE_TABLES)) {
      const made = (
        db.prepare(`PRAGMA table_info(${table.name})`).all() as {
          name: string;
        }[]
      ).map((c) => c.name);
      expect(made.length, table.name).toBeGreaterThan(0);
      for (const column of Object.keys(table.columns))
        expect(made, `${table.name}.${column}`).toContain(column);
    }
    expect(Object.keys(EMPLOYEE_TABLES).sort()).toEqual([
      "department",
      "ledgerEntry",
      "salary",
      "schema",
      "skill",
      "staff",
      "staffSkill",
      "teamMember",
    ]);
    expect(EMPLOYEE_MODULE).toMatchObject({
      name: "employee",
      layer: "domain",
      after: ["party"],
    });
    expect(EMPLOYEE_MODULE.tables.map((table) => table.name)).toContain(
      "employee_schema"
    );
  });

  test("a staff card's contact is a foreign key to party_contact", () => {
    const db = openDb();
    expect(() =>
      db.exec(`INSERT INTO employee_staff (id, created_at, updated_at, contact_id, name, status, employment_type)
               VALUES ('0193a3c4-7e21-7a3b-9c4d-000000000001', 'x', 'x', '0193a3c4-7e21-7a3b-9c4d-000000000002', 'A', 'active', 'employee')`)
    ).toThrow(/FOREIGN KEY/);
  });
});

describe("createStaffResolver", () => {
  test("resolve, resolveMany and search over the staff cards", () => {
    const { service, contact } = openService();
    const ali = service.staff.save({
      contactId: contact("Ali Usta"),
      title: "Usta",
    });
    service.staff.save({
      contactId: contact("Ali Kalfa"),
      status: "suspended",
    });
    const resolver = createStaffResolver(service.staff);
    expect(resolver.type).toBe("employee.staff");
    expect(resolver.resolve(ali.id)?.label).toBe("Ali Usta — Usta");
    expect(resolver.resolve("x")).toBeNull();
    expect(resolver.resolveMany([ali.id]).length).toBe(1);
    expect(resolver.search("ali").map((r) => r.name)).toEqual(["Ali Usta"]);
    expect(resolver.search("ali", 0).length).toBe(1);
  });
});
