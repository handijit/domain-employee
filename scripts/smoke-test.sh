#!/bin/sh
# The gate measures the source; this measures the tarball a consumer installs. It packs the built
# package, installs the tarball into an empty project with its peers, loads every entry by its
# published name as an ES module and as CommonJS, and runs real work through each: the pure
# rules, a migrated file with a contact, a card with a qualification and a refusal. Run it after
# `npm run build`. Network access is needed for the peers.
set -e

ROOT="$(pwd)"
TARBALL="$ROOT/$(npm pack --silent | tail -n 1)"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"; rm -f "$TARBALL"' EXIT
cd "$WORK"
npm init -y >/dev/null
npm install --ignore-scripts --no-audit --no-fund --loglevel=error \
  "$TARBALL" "@handijitcom/app-kit@^1.0.0" "@handijitcom/data@^2.1.0" \
  "@handijitcom/date@^1.0.0" "@handijitcom/decimal@^1.0.0" "@handijitcom/tr@^1.1.0" \
  "@handijitcom/tr-codes@^1.0.0" "@handijitcom/domain-party@^1.0.0" \
  "@handijitcom/domain-attachment@^1.0.0"

cat > esm.mjs <<'JS'
import { DatabaseSync } from "node:sqlite";

import { createDataContext, migrateDataTables } from "@handijitcom/data/sqlite";
import { createPartyStore, migratePartySchema } from "@handijitcom/domain-party/sqlite";
import { addMonths, isEmployeeError } from "@handijitcom/domain-employee";
import { createEmployeeService, migrateEmployeeSchema } from "@handijitcom/domain-employee/sqlite";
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
console.log("@handijitcom/domain-employee, /sqlite, /testing: ESM OK");
JS

cat > cjs.cjs <<'JS'
const { EMPLOYEE_TEXTS, validateStaffInput } = require("@handijitcom/domain-employee");
const { EMPLOYEE_SCHEMA_VERSION, EMPLOYEE_MODULE } = require("@handijitcom/domain-employee/sqlite");
const { createMemoryUsers } = require("@handijitcom/domain-employee/testing");

if (validateStaffInput({ contactId: "" }, EMPLOYEE_TEXTS).fields.contactId !== EMPLOYEE_TEXTS.fields.required)
  throw new Error("CJS: the pure entry is broken");
if (EMPLOYEE_SCHEMA_VERSION !== 1 || EMPLOYEE_MODULE.after[0] !== "party" || typeof createMemoryUsers().add !== "function")
  throw new Error("CJS: the sqlite or testing entry is broken");
console.log("@handijitcom/domain-employee, /sqlite, /testing: CJS OK");
JS

node esm.mjs
node cjs.cjs
