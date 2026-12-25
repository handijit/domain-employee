import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import {
  createDataContext,
  migrateDataTables,
  migrateModule,
} from "@handijitcom/data/sqlite";
import {
  createPartyStore,
  migratePartySchema,
} from "@handijitcom/domain-party/sqlite";
import { describe, expect, test } from "vitest";

import {
  createEmployeeService,
  createStaffResolver,
  EMPLOYEE_LEDGER_ADJUSTMENT_SQL,
  EMPLOYEE_LEDGER_RENT_SQL,
  EMPLOYEE_LEDGER_REVERSAL_SQL,
  EMPLOYEE_LEDGER_SQL,
  EMPLOYEE_MODULE,
  EMPLOYEE_SCHEMA_SQL,
  EMPLOYEE_SCHEMA_STEPS,
  EMPLOYEE_SCHEMA_VERSION,
  EMPLOYEE_TABLES,
  employeeSchemaVersion,
  migrateEmployeeSchema,
} from "../../lib/sqlite";
import { NOW, openDb, openService } from "../support/db";

describe("schema", () => {
  test("five steps, idempotent, versioned in employee_schema", () => {
    const db = new DatabaseSync(":memory:");
    migrateDataTables(db);
    migratePartySchema(db);
    expect(employeeSchemaVersion(db)).toBe(0);
    expect(migrateEmployeeSchema(db)).toEqual({ from: 0, to: 5 });
    expect(
      migrateEmployeeSchema(db, { transaction: (work) => work() })
    ).toEqual({ from: 5, to: 5 });
    expect(employeeSchemaVersion(db)).toBe(EMPLOYEE_SCHEMA_VERSION);
    expect(EMPLOYEE_SCHEMA_STEPS).toEqual([
      EMPLOYEE_SCHEMA_SQL,
      EMPLOYEE_LEDGER_SQL,
      EMPLOYEE_LEDGER_ADJUSTMENT_SQL,
      EMPLOYEE_LEDGER_RENT_SQL,
      EMPLOYEE_LEDGER_REVERSAL_SQL,
    ]);
  });

  test("a file at version 1 takes the ledger's steps", () => {
    const db = new DatabaseSync(":memory:");
    migrateDataTables(db);
    migratePartySchema(db);
    migrateModule(db, { name: "employee", steps: [EMPLOYEE_SCHEMA_SQL] });
    expect(employeeSchemaVersion(db)).toBe(1);
    expect(migrateEmployeeSchema(db)).toEqual({ from: 1, to: 5 });
    expect(() =>
      db.exec(`INSERT INTO employee_ledger_entry (id, created_at, updated_at, staff_id, kind, date, month, amount)
               VALUES ('0193a3c4-7e21-7a3b-9c4d-000000000001', 'x', 'x', 's', 'bonus', '2026-11-01', '2026-11', 1)`)
    ).toThrow(/CHECK/);
  });

  test("a file of the published 1.4.3 keeps every row, entry and balance", () => {
    const fixture = (name: string): string =>
      readFileSync(new URL(`../fixtures/${name}`, import.meta.url), "utf8");
    const before = JSON.parse(fixture("employee-1.4.3.json")) as {
      entries: { rows: object[]; total: number };
      summary: object[];
      months: Record<string, object[]>;
      removed: number;
    };
    const db = new DatabaseSync(":memory:");
    db.exec(fixture("employee-1.4.3.sql"));
    db.exec("PRAGMA foreign_keys = ON");
    const read = () =>
      db.prepare("SELECT * FROM employee_ledger_entry ORDER BY id").all();
    const rows = read();
    // As a program's chain does: data's own tables first.
    migrateDataTables(db);
    expect(migrateEmployeeSchema(db)).toEqual({ from: 3, to: 5 });
    const free = { reversal_of: null, reversed_by: null };
    expect(read()).toEqual(rows.map((row) => ({ ...row, ...free })));
    expect(rows.filter((row) => row.deleted_at !== null)).toHaveLength(
      before.removed
    );
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);

    const data = createDataContext(db, { now: () => NOW });
    const { ledger } = createEmployeeService(data, {
      contacts: createPartyStore(data).contacts,
    });
    const none = { tips: 0, rentCharged: 0, rentPaid: 0 };
    expect(ledger.entries({ limit: 500 })).toEqual({
      ...before.entries,
      rows: before.entries.rows.map((row) => ({
        ...row,
        reversalOf: null,
        reversedBy: null,
      })),
    });
    expect(ledger.summary({ status: "all" })).toEqual(
      before.summary.map((row) => ({ ...row, ...none }))
    );
    for (const [staffId, months] of Object.entries(before.months))
      expect(
        ledger.months({ staffId, from: "2026-08", to: "2026-11" })
      ).toEqual(months.map((month) => ({ ...month, ...none })));
    const [staffId] = Object.keys(before.months) as [string];
    expect(
      ledger.record({ staffId, kind: "tip", date: "2026-11-12", amount: 1 })
        .kind
    ).toBe("tip");
  });

  test("step 3 copies the ledger's rows and checks the adjustment's rules", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = ON");
    migrateDataTables(db);
    migratePartySchema(db);
    migrateModule(db, {
      name: "employee",
      steps: [EMPLOYEE_SCHEMA_SQL, EMPLOYEE_LEDGER_SQL],
    });
    const data = createDataContext(db);
    const party = createPartyStore(data);
    const staff = createEmployeeService(data, {
      contacts: party.contacts,
    }).staff.save({
      contactId: party.contacts.save({
        kind: "employee",
        name: "Ali",
        openAccount: false,
      }).id,
    });
    db.prepare(
      `INSERT INTO employee_ledger_entry
               (id, version, created_at, updated_at, deleted_at, staff_id, kind, date, month, amount,
                description, source_type, source_id, cash_movement_id, search)
             VALUES ('0193a3c4-7e21-7a3b-9c4d-000000000001', 3, 'c', 'u', 'd', ?, 'advance',
                     '2026-11-05', '2026-11', 500, 'Avans', 'src', 'p1', 'cm', 'avans')`
    ).run(staff.id);
    expect(migrateEmployeeSchema(db)).toEqual({ from: 2, to: 5 });
    expect(db.prepare("SELECT * FROM employee_ledger_entry").all()).toEqual([
      {
        id: "0193a3c4-7e21-7a3b-9c4d-000000000001",
        version: 3,
        created_at: "c",
        updated_at: "u",
        deleted_at: "d",
        staff_id: staff.id,
        kind: "advance",
        date: "2026-11-05",
        month: "2026-11",
        amount: 500,
        description: "Avans",
        expense_type: "",
        payment_method: null,
        source_type: "src",
        source_id: "p1",
        cash_movement_id: "cm",
        reversal_of: null,
        reversed_by: null,
        search: "avans",
      },
    ]);
    const indexes = (
      db.prepare("PRAGMA index_list(employee_ledger_entry)").all() as {
        name: string;
      }[]
    )
      .map((index) => index.name)
      .sort();
    expect(indexes).toEqual([
      "employee_ledger_entry_date_idx",
      "employee_ledger_entry_source_idx",
      "employee_ledger_entry_staff_idx",
      "sqlite_autoindex_employee_ledger_entry_1",
    ]);
    db.exec("PRAGMA foreign_keys = OFF");
    const insert = (values: string) => () =>
      db.exec(`INSERT INTO employee_ledger_entry
                 (id, created_at, updated_at, staff_id, kind, date, month, amount, description,
                  expense_type, payment_method)
               VALUES ('0193a3c4-7e21-7a3b-9c4d-00000000000${values}`);
    expect(
      insert(
        "2', 'x', 'x', 's', 'adjustment', '2026-11-01', '2026-11', -5, 'Devir', '', NULL)"
      )
    ).not.toThrow();
    // Below zero is an adjustment, or the row that takes an entry back.
    db.exec(`INSERT INTO employee_ledger_entry
               (id, created_at, updated_at, staff_id, kind, date, month, amount, payment_method,
                reversal_of)
             VALUES ('0193a3c4-7e21-7a3b-9c4d-000000000010', 'x', 'x', 's', 'advance',
                     '2026-11-06', '2026-11', -500, 'cash', '0193a3c4-7e21-7a3b-9c4d-000000000001')`);
    expect(() =>
      db.exec(`UPDATE employee_ledger_entry SET reversed_by = reversal_of
                WHERE reversal_of IS NOT NULL`)
    ).toThrow(/CHECK/);
    for (const bad of [
      "3', 'x', 'x', 's', 'adjustment', '2026-11-01', '2026-11', 0, 'Sıfır', '', NULL)",
      "4', 'x', 'x', 's', 'advance', '2026-11-01', '2026-11', -5, '', '', 'cash')",
      "5', 'x', 'x', 's', 'adjustment', '2026-11-01', '2026-11', 5, '', '', NULL)",
      "6', 'x', 'x', 's', 'advance', '2026-11-01', '2026-11', 5, '', 'meal', 'cash')",
      "7', 'x', 'x', 's', 'own_expense', '2026-11-01', '2026-11', 5, '', 'job', 'cash')",
      "8', 'x', 'x', 's', 'own_expense', '2026-11-01', '2026-11', 5, '', 'fuel', NULL)",
      "9', 'x', 'x', 's', 'advance', '2026-11-01', '2026-11', 5, '', '', 'card')",
    ])
      expect(insert(bad), bad).toThrow(/CHECK/);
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
