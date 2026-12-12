# @handijitcom/domain-employee

> Formerly `@handijit/domain-employee` 0.1.0 (unpublished); see [Migrating](#migrating-from-handijitdomain-employee).

[![npm version](https://img.shields.io/npm/v/@handijitcom/domain-employee.svg)](https://www.npmjs.com/package/@handijitcom/domain-employee)
[![license](https://img.shields.io/npm/l/@handijitcom/domain-employee.svg)](./LICENSE)

Staff for Han Dijit's desktop programs (the service engine's `staff` module), in plain
TypeScript on `@handijitcom/data`'s contract layer: a **staff card** over a `domain-party`
contact with a personnel number, title, unit, status, employment type and the `access` user it
signs in as; the **department and team tree** with team leads; the company's **skills and
qualifications**, whose validity on a day follows their start, their length in months and the
expiry of the `domain-attachment` document that proves them; and the **resolver** another
package (a scheduling resource, a work order line, a commission line) names a staff member with
(`employee.staff`).

## Table of contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [API reference](#api-reference)
- [Tables](#tables)
- [Errors](#errors)
- [Migrating from @handijit/domain-employee](#migrating-from-handijitdomain-employee)
- [License](#license)

## Requirements

- Node.js 24 or later (`node:sqlite`), or Electron's utility process.
- Peers: `@handijitcom/data` 2.1, `@handijitcom/app-kit` 1, `@handijitcom/date` 1,
  `@handijitcom/tr` 1.1, `@handijitcom/domain-party` 1 (its tables come first: a card points at a
  contact) and `@handijitcom/domain-attachment` 1 (types only: the documents port).

## Installation

```sh
npm install @handijitcom/domain-employee
```

## Quick start

```ts
import { DatabaseSync } from "node:sqlite";

import { createDataContext, migrateDataTables } from "@handijitcom/data/sqlite";
import {
  createPartyStore,
  migratePartySchema,
} from "@handijitcom/domain-party/sqlite";
import { isEmployeeError } from "@handijitcom/domain-employee";
import {
  createEmployeeService,
  migrateEmployeeSchema,
} from "@handijitcom/domain-employee/sqlite";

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
card.skills[0]?.validUntil; // "2031-01-15"
employee.qualifications.holds(card.id, ["src"], "2030-12-31"); // true

try {
  employee.staff.save({ contactId: ali.id });
} catch (error) {
  if (isEmployeeError(error)) error.details.reason; // "contactHasStaff" (code CONFLICT)
}
```

## API reference

### Pure entry (`@handijitcom/domain-employee`)

- Vocabularies and limits: `STAFF_STATUSES`, `EMPLOYMENT_TYPES`, `UNIT_KINDS`, `SKILL_KINDS`,
  `VALIDITY_STATUSES`, `SKILL_LEVELS`, `LIMITS`, `DEFAULT_PAGE`, `EMPLOYEE_RECORD_TYPES`.
- Texts: `EMPLOYEE_TEXTS` (Turkish; a program lays its own words over them with `texts`).
- Checks of every input, as field errors: `validateStaffInput`, `validateDepartmentInput`,
  `validateSkillInput`, `validateTeamMemberInput`, `skillCodeOf`.
- Rules: `validityOf`, `holdsSkill`, `addMonths`, `staffLabel`, `isPlannable`.
- Errors: `EmployeeError`, `isEmployeeError`, `employeeError`, `EMPLOYEE_REFUSAL_CODES`,
  `hasErrors`, `toFieldIssues`, `reviveEmployeeError`.
- The bridge: `EMPLOYEE_API_METHODS`, `EMPLOYEE_WRITE_METHODS`, `createEmployeeClient`,
  `createEmployeeDispatcher`, `asEmployeeClient`, `EMPLOYEE_ERROR_REVIVERS`.

### Service (`@handijitcom/domain-employee/sqlite`)

`createEmployeeService(data, { contacts, documents?, users?, timeZone?, texts?, onEvent? })`
answers `staff` (`save`, `get`, `list`, `byContact`, `byUser`, `linkUser`, `refreshName`,
`remove`, `restore`, `titles`, `resolve`), `departments` (`save`, `get`, `list`, `tree`,
`remove`), `teams` (`add`, `setLead`, `remove`, `members`, `ofStaff`), `skills` (`save`, `get`,
`list`, `ensure`, `remove`) and `qualifications` (`validity`, `holds`). Every write runs in the
context's transaction; `onEvent` hears `employee.staff.saved`, `removed`, `restored` and
`user_linked` inside it, and a throw there undoes the write.

A card's skills are the whole set the form gives. A new skill, or one whose start moves (a
renewal), ends after the skill's `validityMonths` unless an end is given. A change of the skills
alone moves the card's `version`, so a second form that read the card before is refused.

Also: `createStaffResolver(service.staff)`, `migrateEmployeeSchema`, `employeeSchemaVersion`,
`EMPLOYEE_MODULE` (for `engine-kit`, after `party`), `EMPLOYEE_SCHEMA_SQL`,
`EMPLOYEE_SCHEMA_STEPS`, `EMPLOYEE_SCHEMA_VERSION`, `EMPLOYEE_TABLES` and `seedSkillId` (the
fixed id `skills.ensure` gives a code, the same in every file).

### Testing (`@handijitcom/domain-employee/testing`)

`createMemoryDocuments()` and `createMemoryUsers()`: in-memory documents and users ports.

## Tables

`employee_department`, `employee_skill`, `employee_staff`, `employee_staff_skill` and
`employee_team_member`, all main tables with the common columns, in one schema step (version in
`employee_schema`). Codes are unique among live rows through `code_key`; names are listed by
`name_sort` (`sortKeyTr`). `employee_staff.contact_id` references `party_contact`.

## Errors

An `EmployeeError` carries an ORTAK §10 `code` and the refusal in `details.reason`:

| Code        | Reasons                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| `INVALID`   | `invalid` (with `fields`), `departmentCycle`, `departmentUnderTeam`, `teamNotTeam`                            |
| `NOT_FOUND` | `staffNotFound`, `departmentNotFound`, `skillNotFound`, `teamMemberNotFound`, `contactUnknown`, `userUnknown` |
| `CONFLICT`  | `contactHasStaff`, `staffCodeTaken`, `userTaken`, `departmentCodeTaken`, `skillCodeTaken`, `teamMemberExists` |
| `BLOCKED`   | `departmentHasChildren`, `departmentHasStaff`, `departmentHasMembers`, `departmentKindLocked`, `skillInUse`   |

A stale `version` is `@handijitcom/data`'s `VERSION_CONFLICT`.

## Migrating from @handijit/domain-employee

- Renamed to `@handijitcom/domain-employee` on the `@handijitcom` peers.
- The timesheet ledger (`timesheet.*`, `employee_timesheet_line`, `EMPLOYEE_DATED_TABLES`,
  `validateTimesheetLine`) is gone: the service engine leaves timesheets to a later version.
- Refusal codes are ORTAK §10's with `details.reason` (`STAFF_NOT_FOUND` → `NOT_FOUND` /
  `staffNotFound`, `INVALID_INPUT` → `INVALID` / `invalid`).
- `CARI_CONTACT` is gone: `domain-party`'s `PARTY_RECORD_TYPES.contact` names a contact.
- `EMPLOYEE_SCHEMA_V1_SQL` is `EMPLOYEE_SCHEMA_SQL`; the tables gained `name_sort` and
  `employee_staff.parts_changes`, and the contact key references `party_contact`.

## License

[MIT](./LICENSE)
