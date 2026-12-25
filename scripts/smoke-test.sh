#!/bin/sh
# The gate measures the source; this measures the tarball a consumer installs. It packs the built
# package, installs the tarball into an empty project with its peers, loads every entry by its
# published name as an ES module and as CommonJS, and runs real work through each: the pure
# rules, a migrated file with a contact, a card with a qualification, a refusal, a ledger balance,
# the staff account through its channels, the staff record, and the settings drawn on the server.
# Run it after `npm run build`. Network access is needed for the peers.
set -e

ROOT="$(pwd)"
TARBALL="$ROOT/$(npm pack --silent | tail -n 1)"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"; rm -f "$TARBALL"' EXIT
cd "$WORK"
npm init -y >/dev/null
npx --prefix "$ROOT" handijit-smoke-install "$ROOT" --tarball "$TARBALL" @handijitcom/app-kit \
  @handijitcom/data @handijitcom/date @handijitcom/decimal @handijitcom/tr @handijitcom/tr-codes \
  @handijitcom/domain-party @handijitcom/domain-attachment @handijitcom/engine-kit \
  @handijitcom/ui react react-dom react-bootstrap-icons

cat > esm.mjs <<'JS'
import { DatabaseSync } from "node:sqlite";

import { createDataContext, migrateDataTables } from "@handijitcom/data/sqlite";
import { createPartyStore, migratePartySchema } from "@handijitcom/domain-party/sqlite";
import { addMonths, isEmployeeError } from "@handijitcom/domain-employee";
import { createEmployeeService, createStaffAccount, migrateEmployeeSchema, staffAccountOps, staffRecord } from "@handijitcom/domain-employee/sqlite";
import { createMemoryDocuments } from "@handijitcom/domain-employee/testing";

if (addMonths("2026-01-31", 1) !== "2026-02-28") throw new Error("ESM: the pure entry is broken");

const db = new DatabaseSync(":memory:");
migrateDataTables(db);
migratePartySchema(db);
migrateEmployeeSchema(db);
const data = createDataContext(db);
const party = createPartyStore(data);
const documents = createMemoryDocuments();
const employee = createEmployeeService(data, { contacts: party.contacts, documents });
const ali = party.contacts.save({ kind: "employee", name: "Ali", openAccount: false });
employee.skills.save({ name: "SRC", code: "src", kind: "qualification", validityMonths: 60 });
const card = employee.staff.save({ contactId: ali.id, skills: [{ code: "src", validFrom: "2026-01-15", documentId: documents.add("2027-01-01") }] });
if (employee.qualifications.validity({ on: "2026-12-15" })[0].status !== "expiring")
  throw new Error("ESM: the sqlite entry is broken");
try {
  employee.staff.save({ contactId: ali.id });
  throw new Error("ESM: a second card went through");
} catch (error) {
  if (!isEmployeeError(error) || error.code !== "CONFLICT") throw error;
}
if (card.skills.length !== 1) throw new Error("ESM: the card lost its skill");
employee.ledger.setSalary({ staffId: card.id, validFrom: "2026-10", amount: 3_000_000 });
employee.ledger.record({ staffId: card.id, kind: "advance", date: "2026-11-05", amount: 500_000, paymentMethod: "cash" });
if (employee.ledger.balance({ staffId: card.id, month: "2026-11" }).remaining !== 5_500_000)
  throw new Error("ESM: the ledger is broken");
const planned = [];
const account = createStaffAccount(data, employee, { contacts: party.contacts, money: { post: (movement) => { planned.push(movement); return "0193a3c4-7e21-7a3b-9c4d-0000000000b1"; }, reverse: () => {} } });
const ops = staffAccountOps({ isModuleOn: () => true, track: (_label, work) => data.transaction(work), transaction: (work) => data.transaction(work) }, employee, account);
const paid = ops["personnel.payment.record"]({ staff: card.id, kind: "advance", amount: 100_000, date: "2026-11-06", method: "cash" });
if (!paid.ok || planned.length !== 1 || account.person(card.id, "2026-11").figures.remaining !== 5_400_000)
  throw new Error("ESM: the staff account is broken");
if (staffRecord(data, employee, { contacts: party.contacts }).get(card.id).name !== "Ali")
  throw new Error("ESM: the staff record is broken");
console.log("@handijitcom/domain-employee, /sqlite, /testing: ESM OK");
JS

cat > cjs.cjs <<'JS'
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { AppKitProvider } = require("@handijitcom/app-kit/react");
const { StaffProvider, StaffSettings, STAFF_SCREEN_TEXTS } = require("@handijitcom/domain-employee/react");
const { EMPLOYEE_TEXTS, validateStaffInput } = require("@handijitcom/domain-employee");
const { EMPLOYEE_SCHEMA_VERSION, EMPLOYEE_MODULE } = require("@handijitcom/domain-employee/sqlite");
const { createMemoryUsers } = require("@handijitcom/domain-employee/testing");

if (validateStaffInput({ contactId: "" }, EMPLOYEE_TEXTS).fields.contactId !== EMPLOYEE_TEXTS.fields.required)
  throw new Error("CJS: the pure entry is broken");
if (EMPLOYEE_SCHEMA_VERSION !== 5 || EMPLOYEE_MODULE.after[0] !== "party" || typeof createMemoryUsers().add !== "function")
  throw new Error("CJS: the sqlite or testing entry is broken");
const html = renderToStaticMarkup(createElement(AppKitProvider, null,
  createElement(StaffProvider, { call: () => Promise.reject(new Error("no bridge")) }, createElement(StaffSettings))));
if (!html.includes(STAFF_SCREEN_TEXTS.settings.add)) throw new Error("CJS: the react entry is broken");
console.log("@handijitcom/domain-employee, /sqlite, /react, /testing: CJS OK");
JS

node esm.mjs
node cjs.cjs
