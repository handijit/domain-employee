import { DatabaseSync } from "node:sqlite";

import { createDataContext, migrateDataTables } from "@handijitcom/data/sqlite";
import {
  createPartyStore,
  migratePartySchema,
} from "@handijitcom/domain-party/sqlite";
import { expect, test } from "vitest";

import { isEmployeeError } from "../lib/index";
import {
  createEmployeeService,
  createStaffAccount,
  migrateEmployeeSchema,
} from "../lib/sqlite";

// The README's quick start, as written there.
test("quick start", () => {
  const db = new DatabaseSync(":memory:");
  migrateDataTables(db);
  migratePartySchema(db);
  migrateEmployeeSchema(db);
  const data = createDataContext(db);
  const party = createPartyStore(data);
  const employee = createEmployeeService(data, { contacts: party.contacts });

  const ali = party.contacts.save({
    kind: "employee",
    name: "Ali Yılmaz",
    openAccount: false,
  });
  employee.skills.save({
    name: "SRC belgesi",
    code: "src",
    kind: "qualification",
    validityMonths: 60,
  });
  const card = employee.staff.save({
    contactId: ali.id,
    title: "Usta",
    skills: [{ code: "src", validFrom: "2026-01-15" }],
  });
  expect(card.skills[0]?.validUntil).toBe("2031-01-15");
  expect(employee.qualifications.holds(card.id, ["src"], "2030-12-31")).toBe(
    true
  );

  let reason: unknown;
  try {
    employee.staff.save({ contactId: ali.id });
  } catch (error) {
    if (isEmployeeError(error)) reason = error.details.reason;
  }
  expect(reason).toBe("contactHasStaff");
});

// The README's staff account, as written there.
test("staff account", () => {
  const db = new DatabaseSync(":memory:");
  migrateDataTables(db);
  migratePartySchema(db);
  migrateEmployeeSchema(db);
  const data = createDataContext(db);
  const party = createPartyStore(data);
  const employee = createEmployeeService(data, { contacts: party.contacts });
  const account = createStaffAccount(data, employee, {
    contacts: party.contacts,
    money: {
      post: () => "0193a3c4-7e21-7a3b-9c4d-0000000000b1",
      reverse: () => undefined,
    },
  });
  const veli = account.hire({
    name: "Veli Kaya",
    hiredOn: "2026-12-01",
    salary: 3_000_000,
    isPlanned: false,
  });
  account.pay({
    staffId: veli,
    kind: "advance",
    amount: 500_000,
    date: "2026-12-10",
    method: "cash",
  });
  account.post({
    staffId: veli,
    kind: "tip",
    amount: 40_000,
    date: "2026-12-11",
    sourceType: "salon.tip",
    sourceId: "receipt-1",
  });
  expect(account.person(veli, "2026-12").figures.remaining).toBe(2_540_000);
});
