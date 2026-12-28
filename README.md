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
what is left), its tips and the rent of a rented place; the **resolver** another package (a
scheduling resource, a work order line, a commission line) names a staff member with
(`employee.staff`); and what an engine puts over them: the **records** of its settings, the
**staff account** with its money through a port, and the **React screens** of both.

## Table of contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [API reference](#api-reference)
- [Staff ledger](#staff-ledger)
- [Records](#records)
- [Staff account](#staff-account)
- [Screens](#screens)
- [Tables](#tables)
- [Errors](#errors)
- [Merged cards](#merged-cards)
- [Migrating from @handijit/domain-employee](#migrating-from-handijitdomain-employee)
- [License](#license)

## Requirements

- Node.js 24 or later (`node:sqlite`), or Electron's utility process.
- Peers: `@handijitcom/data` 2.6, `@handijitcom/app-kit` 8.31, `@handijitcom/engine-kit` 2.1,
  `@handijitcom/date` 1, `@handijitcom/tr` 1.1, `@handijitcom/domain-party` 1 (its tables come
  first: a card points at a contact) and `@handijitcom/domain-attachment` 1 (types only: the
  documents port).
- For `/react`: `react` 19 and `@handijitcom/ui` 4.16 (optional peers).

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
- For an engine: `STAFF_FIELDS`, `SKILL_FIELDS` (the records' fields for `defineRecord`),
  `staffAccountChannels(prefix?)`, `staffAccountOperations(prefix?, { rent? })` (the account's
  channels and their access) and `staffStatementTemplate({ key, name?, person? })` (the printed
  statement).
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
`employee.ledger.saved` (an entry taken back and the row that takes it back too) and `removed`
(to the bin) inside it, and a throw there undoes the write.

A card's skills are the whole set the form gives. A new skill, or one whose start moves (a
renewal), ends after the skill's `validityMonths` unless an end is given. A change of the skills
alone moves the card's `version`, so a second form that read the card before is refused.

`staff.list` also takes `status` as one, several or `"all"`, `skills` (codes, every one of them
held today), `anySkill` (skill ids, any of them on the card) and `sort` (`name`, `title`,
`hiredOn`, `leftOn`, `status`) with `direction`.

For an engine: `staffRecord`, `skillRecord` ([Records](#records)), `createStaffAccount`,
`staffAccountOps` ([Staff account](#staff-account)).

Also: `createStaffResolver(service.staff)`, `migrateEmployeeSchema`, `employeeSchemaVersion`,
`EMPLOYEE_MODULE` (for `engine-kit`, after `party`), `EMPLOYEE_SCHEMA_SQL` (step 1),
`EMPLOYEE_LEDGER_SQL` (step 2), `EMPLOYEE_LEDGER_ADJUSTMENT_SQL` (step 3), `EMPLOYEE_LEDGER_RENT_SQL` (step 4), `EMPLOYEE_LEDGER_REVERSAL_SQL` (step 5), `EMPLOYEE_SCHEMA_STEPS`, `EMPLOYEE_SCHEMA_VERSION`, `EMPLOYEE_TABLES` and `seedSkillId` (the
fixed id `skills.ensure` gives a code, the same in every file).

### Testing (`@handijitcom/domain-employee/testing`)

`createMemoryDocuments()` and `createMemoryUsers()`: in-memory documents and users ports.

## Staff ledger

Each staff member has one account (tek hesap) in kuruş. No payroll, SGK or gross-to-net is
worked out; cash (Kasa) movements are the engine's, and an entry only keeps the id of its own
(`cashMovementId`): the [staff account](#staff-account) posts both together.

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
  `ledger.remove(id, version)` (below), `ledger.get(id)`, `ledger.bySource(sourceType,
sourceId)` (the live entry a record posted, or null), and `ledger.entries({ staffId?,
kind?, from?, to?, search?, limit?, offset? })`, the history newest first (`{ rows, total }`).
- **Taking back:** `ledger.remove` on the entry's own day (or before it) moves it to the bin. On a
  later day the entry stays, and a row of the same kind with the opposite `amount` is added today,
  counted in today's month (the entry's own when that is later): a past month never changes. The
  two name each other (`reversedBy`, `reversalOf`); neither is changed or taken back again
  (`reversedEntry`), `bySource` finds neither, and the record may post again. A commission always
  goes to the bin.

| Kind               | Turkish               | What the person is owed | Needs                          |
| ------------------ | --------------------- | ----------------------- | ------------------------------ |
| `commission`       | Usta primi            | + (entitlement)         |                                |
| `tip`              | Bahşiş                | + (entitlement)         |                                |
| `own_expense`      | Kendi cebinden masraf | + (entitlement)         | `expenseType`                  |
| `business_expense` | İşletme masrafı       | none: a staff cost only | `expenseType`, `paymentMethod` |
| `advance`          | Avans / ara ödeme     | − (paid)                | `paymentMethod`                |
| `salary_payment`   | Maaş ödemesi          | − (paid)                | `paymentMethod`                |
| `rent_charge`      | Koltuk kirası         | − (the rent due)        |                                |
| `rent_payment`     | Kira tahsilatı        | + (the rent paid in)    | `paymentMethod`                |
| `adjustment`       | Düzeltme              | ± its signed amount     | `description`                  |

Amounts are above 0, except an adjustment's, which is signed and never 0 (a prorated month, an
opening balance). `expenseType` is `meal` (Yemek), `travel` (Yol), `social_security` (SGK primi),
`job` (İş masrafı) or `other` (Diğer); `paymentMethod` is `cash` (Nakit, Kasa) or `transfer`
(Havale, Banka). A kind that does not take one of them stores none (`""`, null).

- `ledger.balance({ staffId, month? })`: from the start up to `month` (default this month):
  `{ salary, commission, tips, ownExpenses, adjustments, entitlement, paid, rentCharged, rentPaid,
remaining, businessExpenses }`, where `entitlement = salary + commission + tips + ownExpenses +
adjustments` and `remaining` (kalan alacak) = `entitlement - rentCharged + rentPaid - paid`;
  below 0 the person owes the business.
- `ledger.months({ staffId, from, to })`: one row per month (at most 240) with that month's
  amounts and `remaining`, what is left at the month's end.
- `ledger.summary({ status?, search?, month? })`: one row per live card (default `active`), by
  name: `{ staffId, name, monthlySalary, tips, adjustments, entitlement, paid, rentCharged,
rentPaid, remaining, businessExpenses }`.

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

## Records

`staffRecord` and `skillRecord` are `engine-kit` `RecordService`s: what `serviceRecordOps` serves
an engine's Personel and Uzmanlık definitions with (list, get, save, remove, import and its undo).

```ts
const staff = staffRecord(data, employee, {
  contacts: party.contacts,
  planning: staffResources(data, scheduling, {
    subjectType: "employee.staff",
  }),
});
```

- A save changes only the fields it gives. The number, the unit, the skills' own details, the
  linked user and whatever else the form does not have stay as they are.
- `active` off marks a person as having left (today, unless `left_on` is given) and on brings them
  back; a suspended card stays suspended until the field changes. A person who left is kept.
- `planning` (`find`, `save`; `domain-scheduling`'s `staffResources` fits it) puts a person in the
  plan with `is_planned` and carries a new name there. Without it the field is not read or written.
- `extra` (`read`, `save`, `undoInsert`) keeps an engine's own fields in a table of its own, in the
  same transaction.
- Undoing an added card removes it with its contact, and is refused (`staffInUse`) once it has a
  salary or an entry.
- `skillRecord(service, { all? })` lists the skills in use; the `active` filter or `all` asks for
  the others.

## Staff account

`createStaffAccount(data, service, { money, contacts, planning?, timeZone?, texts? })` is the
person's account as an engine shows it. An entry and its money are written in one transaction.
How the money moves is the engine's: `money.post(movement)` gets the direction, the payment
method, the amount and the entry's id and answers the movement's id (a UUID); a throw (no open till) undoes
the entry. `money.reverse(id, { reason })` takes it back. A refusal that is a question
(`details.accept`, such as a till that does not hold the amount) is asked by the dialogs; its yes
comes back as `accept` on `pay`, `expense` and `receiveRent` and reaches `money.post` as
`movement.accept`.

```ts
const account = createStaffAccount(data, employee, {
  contacts: party.contacts,
  money: {
    post: (movement) => treasuryMovement(movement),
    reverse: (id, { reason }) => takeBack(id, reason),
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
account.person(veli, "2026-12").figures.remaining; // 2_540_000
```

- Read: `summary({ month?, status?, search? })`, `person(staffId, month?)`,
  `ledger(staffId, days?)` (each movement with what is left after it) and
  `statement(staffId, days?)`, what `staffStatementTemplate` prints. The days are a month, two days
  `{ from, to }` (either may be null) or, left out, every one: of two days the movements are in the
  order of their days and the opening is what the days before them left.
- By hand: `hire`, `removeStaff` (a card without entries), `pay` (advance or salary), `expense` (paid by the business or by the person),
  `adjust`, `receiveRent`, `removeEntry`. An entry an engine's record posted is not removed by hand
  (`postedEntry`, `commissionEntry`). `removeEntry` and `unpost` take the money back with the entry
  as `ledger.remove` does. `pay`, `expense` and `receiveRent` take no day that has not come (`futurePayment`); the row of a later day is called "Avans / ara ödeme iptali".
- By the engine: `post` (one live entry per source), `postOnce` (null when it is already posted),
  `unpost(sourceType, sourceId)`, `postCommission({ periodId, label, endsOn, lines })` and
  `unpostCommission({ periodId })`. A tip
  collected at the till is a `tip`, a period's chair rent a `rent_charge`.
- `staffAccountOps(world, service, account, { module?, channel?, rent?, texts? })` answers the
  channels of `staffAccountChannels` (default prefix `personnel`); `rent` adds the rent payment's.

## Screens

`/react` draws them over the program's bridge; `StaffProvider` gives the bridge, the word for a
person ("Usta", "Uzman", "Eğitmen"), the channels and the wording.

```tsx
import {
  StaffAccountsPage,
  StaffProvider,
} from "@handijitcom/domain-employee/react";

<StaffProvider call={call} person="Uzman" people="Uzmanlar" hasRent>
  <StaffAccountsPage onOpen={(staffId) => navigate(`/personel/${staffId}`)} />
</StaffProvider>;
```

- Ayarlar › Personel: `StaffSettings` and its dialog `StaffDialog`.
- The month's list: `StaffAccountsPage({ onOpen, tab?, onTabChange?, moreActions? })`.
- A person's page: `useStaffAccount(staffId)` reads it, every day to begin with; its `range` is what
  the program prints the statement of. `StaffAccountTab` (a month's figures and the movements of the
  days chosen) and `StaffSalariesCard` draw it. The commission tab is `domain-commission`'s.
- Dialogs: `NewStaffDialog`, `StaffPaymentDialog` (suggests what is left), `StaffExpenseDialog`,
  `StaffAdjustDialog`, `StaffRentDialog`, `StaffSalaryDialog`. Each asks for the person unless
  `staffId` is given.
- `StaffProvider`: `call(channel, input)`, `person`, `people`, `recordChannel`
  (`staff.employee`), `accountChannel` (`personnel`), `hasPlanning` (default true), `hasRent`
  (default false), `timeZone`, `now`, `texts` (over `STAFF_SCREEN_TEXTS`).

## Tables

`employee_department`, `employee_skill`, `employee_staff`, `employee_staff_skill` and
`employee_team_member`, all main tables with the common columns, in schema step 1, and the
ledger's `employee_salary` (`staff_id`, `valid_from` `YYYY-MM`, `amount` kuruş, `note`) and
`employee_ledger_entry` (`staff_id`, `kind`, `date`, `month`, `amount` kuruş, `description`,
`expense_type`, `payment_method`, `source_type`, `source_id`, `cash_movement_id`, `reversal_of`, `reversed_by`, `search`) in step
2, rebuilt in step 3 with the adjustment's checks and the expense and payment columns, and in step
4 with the tip and rent kinds, and in step 5 for the rows that take an entry back (version in `employee_schema`). Codes are unique among live rows through `code_key`; names are listed by
`name_sort` (`sortKeyTr`). `employee_staff.contact_id` references `party_contact`.

## Errors

An `EmployeeError` carries an ORTAK §10 `code` and the refusal in `details.reason`:

| Code        | Reasons                                                                                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `INVALID`   | `invalid` (with `fields`), `departmentCycle`, `departmentUnderTeam`, `teamNotTeam`                                                                                           |
| `NOT_FOUND` | `staffNotFound`, `departmentNotFound`, `skillNotFound`, `teamMemberNotFound`, `contactUnknown`, `userUnknown`, `salaryNotFound`, `ledgerEntryNotFound`                       |
| `CONFLICT`  | `contactHasStaff`, `staffCodeTaken`, `userTaken`, `departmentCodeTaken`, `skillCodeTaken`, `teamMemberExists`, `salaryExists`, `ledgerSourceTaken`                           |
| `BLOCKED`   | `departmentHasChildren`, `departmentHasStaff`, `departmentHasMembers`, `departmentKindLocked`, `skillInUse`, `staffInUse`, `commissionEntry`, `postedEntry`, `reversedEntry` |

A stale `version` is `@handijitcom/data`'s `VERSION_CONFLICT`.

## Merged cards

When two cards become one, `moveSubject(type, fromId, toId, reason?)` moves the staff card's contact
and the sources of ledger entries. Call it from domain-party's hooks, inside the merge's
transaction; a merge refused later takes everything back.

```ts
const party = createPartyStore(data, {
  onContactMerge: (from, to) => {
    service.moveSubject("party.contact", from, to);
  },
  onAccountMerge: (from, to) => {
    service.moveSubject("party.account", from, to);
  },
});
```

It answers `{ moved, merged }`; each moved row is journaled and keeps its version. When both
contacts have a staff card the merge is refused (`contactHasStaff`), and everything goes back: two
people's wages never become one by a merge.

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
