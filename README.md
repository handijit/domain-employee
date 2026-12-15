# @handijitcom/domain-employee

> Formerly `@handijit/domain-employee` 0.1.0 (unpublished); see [Migrating](#migrating-from-handijitdomain-employee).

[![npm version](https://img.shields.io/npm/v/@handijitcom/domain-employee.svg)](https://www.npmjs.com/package/@handijitcom/domain-employee)
[![license](https://img.shields.io/npm/l/@handijitcom/domain-employee.svg)](./LICENSE)

Staff for Han Dijit's desktop programs (the service engine's `staff` module), in plain
TypeScript on `@handijitcom/data`'s contract layer: a **staff card** over a `domain-party`
contact with a personnel number, title, unit, status, employment type and the `access` user it
signs in as; the **department and team tree** with team leads; the company's **skills and
qualifications**, whose validity on a day follows their start, their length in months and the
expiry of the `domain-attachment` document that proves them; each staff member's **ledger**
(tek hesap: monthly net salary, commission, expenses, advances and payments, what is owed and
what is left); and the **resolver** another
package (a scheduling resource, a work order line, a commission line) names a staff member with
(`employee.staff`).

## Table of contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [API reference](#api-reference)
- [Staff ledger](#staff-ledger)
- [Tables](#tables)
- [Errors](#errors)
- [Migrating from @handijit/domain-employee](#migrating-from-handijitdomain-employee)
- [License](#license)

## Requirements

- Node.js 24 or later (`node:sqlite`), or Electron's utility process.
- Peers: `@handijitcom/data` 2.1, `@handijitcom/app-kit` 1 to 4, `@handijitcom/date` 1,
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
  `VALIDITY_STATUSES`, `SKILL_LEVELS`, `LEDGER_KINDS`, `LEDGER_EFFECTS`, `EXPENSE_TYPES`,
  `EXPENSE_TYPE_KINDS`, `PAYMENT_METHODS`, `PAYMENT_METHOD_KINDS`, `LIMITS`,
  `DEFAULT_PAGE`, `EMPLOYEE_RECORD_TYPES`.
- Texts: `EMPLOYEE_TEXTS` (Turkish; a program lays its own words over them with `texts`).
- Checks of every input, as field errors: `validateStaffInput`, `validateDepartmentInput`,
  `validateSkillInput`, `validateTeamMemberInput`, `validateSalaryInput`,
  `validateLedgerEntryInput`, `checkLedgerEntryShape`, `skillCodeOf`.
- Rules: `validityOf`, `holdsSkill`, `addMonths`, `staffLabel`, `isPlannable`; the ledger's
  `isMonth`, `monthOf`, `shiftMonth`, `salaryIn`, `accruedSalaries`, `ledgerEffect`.
- Errors: `EmployeeError`, `isEmployeeError`, `employeeError`, `EMPLOYEE_REFUSAL_CODES`,
  `hasErrors`, `toFieldIssues`, `reviveEmployeeError`.
- The bridge: `EMPLOYEE_API_METHODS`, `EMPLOYEE_WRITE_METHODS`, `createEmployeeClient`,
  `createEmployeeDispatcher`, `asEmployeeClient`, `EMPLOYEE_ERROR_REVIVERS`.

### Service (`@handijitcom/domain-employee/sqlite`)

`createEmployeeService(data, { contacts, documents?, users?, timeZone?, texts?, onEvent? })`
answers `staff` (`save`, `get`, `list`, `byContact`, `byUser`, `linkUser`, `refreshName`,
`remove`, `restore`, `titles`, `resolve`), `departments` (`save`, `get`, `list`, `tree`,
`remove`), `teams` (`add`, `setLead`, `remove`, `members`, `ofStaff`), `skills` (`save`, `get`,
`list`, `ensure`, `remove`), `qualifications` (`validity`, `holds`) and `ledger` (below). Every
write runs in the context's transaction; `onEvent` hears `employee.staff.saved`, `removed`,
`restored` and `user_linked`, `employee.salary.saved` and `removed`, and
`employee.ledger.saved` and `removed` inside it, and a throw there undoes the write.

A card's skills are the whole set the form gives. A new skill, or one whose start moves (a
renewal), ends after the skill's `validityMonths` unless an end is given. A change of the skills
alone moves the card's `version`, so a second form that read the card before is refused.

Also: `createStaffResolver(service.staff)`, `migrateEmployeeSchema`, `employeeSchemaVersion`,
`EMPLOYEE_MODULE` (for `engine-kit`, after `party`), `EMPLOYEE_SCHEMA_SQL` (step 1),
`EMPLOYEE_LEDGER_SQL` (step 2), `EMPLOYEE_LEDGER_ADJUSTMENT_SQL` (step 3), `EMPLOYEE_SCHEMA_STEPS`, `EMPLOYEE_SCHEMA_VERSION`, `EMPLOYEE_TABLES` and `seedSkillId` (the
fixed id `skills.ensure` gives a code, the same in every file).

### Testing (`@handijitcom/domain-employee/testing`)

`createMemoryDocuments()` and `createMemoryUsers()`: in-memory documents and users ports.

## Staff ledger

Each staff member has one account (tek hesap) in kuruş. No payroll, SGK or gross-to-net is
worked out; cash (Kasa) movements are the engine's, and an entry only keeps the id of its own
(`cashMovementId`).

- **Salary:** `ledger.setSalary({ staffId, validFrom: "YYYY-MM", amount, note?, version? })` sets
  the monthly net salary from a month on. One live salary per staff member and month: the one
  already set is replaced only with its `version` (without it: `salaryExists`).
  `ledger.salaries(staffId)` lists them newest first; `ledger.removeSalary(id, version)`.
- **Accrual (computed, not stored):** every month from the first salary's start up to the month
  asked owes the salary in effect that month (the latest start on or before it), a whole month
  each, none before the month of `hiredOn` or after the month of `leftOn`.
- **Entries:** `ledger.record({ staffId, kind, date, month?, amount, description?, expenseType?,
paymentMethod?, sourceType?, sourceId?, cashMovementId? })`; `month` (the month it counts in)
  defaults to the date's month. A second live entry with the same `sourceType` and `sourceId` is
  refused (`ledgerSourceTaken`): the engine posts an approved commission period to a person once.
  `ledger.update({ id, version, kind?, date?, month?, amount?, description?, expenseType?,
paymentMethod?, cashMovementId? })` (the staff member and the source stay; a month that followed
  the date follows a new date; the merged entry is checked again for its kind),
  `ledger.remove(id, version)` (to the bin), `ledger.get(id)`, and `ledger.entries({ staffId?,
kind?, from?, to?, search?, limit?, offset? })`, the history newest first (`{ rows, total }`).

| Kind               | Turkish                   | What the person is owed | Needs                          |
| ------------------ | ------------------------- | ----------------------- | ------------------------------ |
| `commission`       | Usta primi                | + (entitlement)         |                                |
| `own_expense`      | Personelin yaptığı masraf | + (entitlement)         | `expenseType`                  |
| `business_expense` | Personel gideri           | none: a staff cost only | `expenseType`, `paymentMethod` |
| `advance`          | Avans / ara ödeme         | − (paid)                | `paymentMethod`                |
| `salary_payment`   | Maaş ödemesi              | − (paid)                | `paymentMethod`                |
| `adjustment`       | Düzeltme                  | ± its signed amount     | `description`                  |

Amounts are above 0, except an adjustment's, which is signed and never 0 (a prorated month, an
opening balance). `expenseType` is `meal` (Yemek), `travel` (Yol), `social_security` (SGK primi),
`job` (İş masrafı) or `other` (Diğer); `paymentMethod` is `cash` (Nakit, Kasa) or `transfer`
(Havale, Banka). A kind that does not take one of them stores none (`""`, null).

- `ledger.balance({ staffId, month? })`: from the start up to `month` (default this month):
  `{ salary, commission, ownExpenses, adjustments, entitlement, paid, remaining,
businessExpenses }`, where `entitlement = salary + commission + ownExpenses + adjustments` and
  `remaining` (kalan alacak) = `entitlement - paid`.
- `ledger.months({ staffId, from, to })`: one row per month (at most 240) with that month's
  amounts and `remaining`, what is left at the month's end.
- `ledger.summary({ status?, search?, month? })`: one row per live card (default `active`), by
  name: `{ staffId, name, monthlySalary, adjustments, entitlement, paid, remaining,
businessExpenses }`.

```ts
employee.ledger.setSalary({
  staffId: card.id,
  validFrom: "2026-10",
  amount: 3_000_000,
});
employee.ledger.record({
  staffId: card.id,
  kind: "advance",
  date: "2026-11-05",
  amount: 500_000,
  paymentMethod: "cash",
});
employee.ledger.balance({ staffId: card.id, month: "2026-11" }).remaining; // 5_500_000
```

## Tables

`employee_department`, `employee_skill`, `employee_staff`, `employee_staff_skill` and
`employee_team_member`, all main tables with the common columns, in schema step 1, and the
ledger's `employee_salary` (`staff_id`, `valid_from` `YYYY-MM`, `amount` kuruş, `note`) and
`employee_ledger_entry` (`staff_id`, `kind`, `date`, `month`, `amount` kuruş, `description`,
`expense_type`, `payment_method`, `source_type`, `source_id`, `cash_movement_id`, `search`) in step
2, rebuilt in step 3 with the adjustment's checks and the two new columns (version in
`employee_schema`). Codes are unique among live rows through `code_key`; names are listed by
`name_sort` (`sortKeyTr`). `employee_staff.contact_id` references `party_contact`.

## Errors

An `EmployeeError` carries an ORTAK §10 `code` and the refusal in `details.reason`:

| Code        | Reasons                                                                                                                                                |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `INVALID`   | `invalid` (with `fields`), `departmentCycle`, `departmentUnderTeam`, `teamNotTeam`                                                                     |
| `NOT_FOUND` | `staffNotFound`, `departmentNotFound`, `skillNotFound`, `teamMemberNotFound`, `contactUnknown`, `userUnknown`, `salaryNotFound`, `ledgerEntryNotFound` |
| `CONFLICT`  | `contactHasStaff`, `staffCodeTaken`, `userTaken`, `departmentCodeTaken`, `skillCodeTaken`, `teamMemberExists`, `salaryExists`, `ledgerSourceTaken`     |
| `BLOCKED`   | `departmentHasChildren`, `departmentHasStaff`, `departmentHasMembers`, `departmentKindLocked`, `skillInUse`                                            |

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
