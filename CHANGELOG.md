# Changelog

All notable changes to this package are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.11.0] - 2026-12-28

### Added

- `ledger` and `statement` of the staff account take two days, `{ from, to }` (either may be null), beside a month: the
  movements are in the order of their days, the opening is what the days before them left, and the statement says
  the days. The `ledger` channel takes `from` and `to`.
- `useStaffAccount` `range` and `setRange`: the days shown. **A program that prints the statement passes `range`**;
  `month` is there only when the days are exactly one month.

### Changed

- A person's account opens with every movement and is narrowed by app-kit's period picker: this month, last month, this
  year, last year or two days. It opened with this month. The figures stay a month's: the one the days end in.
- The peer `@handijitcom/app-kit` is 8.32 or later.

## [1.10.0] - 2026-12-28

### Added

- `pay`, `expense` and `receiveRent` (and their channels) take `accept?: string[]`, the questions
  the user said yes to; `money.post` gets them as `movement.accept`, left out when there is none.
  An engine whose `post` hands them to `domain-treasury` can pay out of a till that is short.
- The payment, expense and rent dialogs ask a refusal that is a question (`details.accept`) with
  app-kit's: "Düzelt" leads back to the amount, "Evet, yine de" writes it.

### Changed

- The peer `@handijitcom/app-kit` is 8.31 or later.

### Fixed

- The printed statement leaves out what has nothing to say: the salary of someone without one, what was carried in and the
  totals when they are zero. A whole account of one month reads "Aralık 2026", not "Aralık 2026 – Aralık 2026".

## [1.9.0] - 2026-12-28

### Added

- `account.removeStaff(staffId, version)`: a card added by mistake goes, its salary with it; one with entries is refused
  (`staffHasEntries`). `staff.restore` brings it back.
- `account.unpostCommission({ periodId })`: a period's posted commission comes off every account.

### Changed

- `account.pay`, `expense` and `receiveRent` refuse a day that has not come (`futurePayment`, on `date`). An entry dated
  ahead by an earlier version is removed as any other (`removeEntry`).

## [1.8.1] - 2026-12-27

### Fixed

- `StaffPaymentDialog` and `StaffRentDialog`: the suggested amount goes with the person, the day and the kind it was
  suggested for. After choosing A and then B, A's amount stayed in the field when B was owed nothing or could not be
  read, and could be paid to B. An amount that was typed stays; an advance no longer keeps the salary's suggestion.
- `StaffRentDialog` asks again when the day changes, as the payment does.

## [1.8.0] - 2026-12-25

### Added

- Schema step 5 (`EMPLOYEE_LEDGER_REVERSAL_SQL`): `reversal_of` and `reversed_by` on `employee_ledger_entry`;
  `reversalOf` and `reversedBy` on a `LedgerEntry`. The `reversedEntry` refusal.

### Changed

- An entry taken back on a later day than its own is no longer deleted: it stays on its day, and a row with the
  opposite amount is added today ("Avans / ara ödeme iptali"), on the same day as the till's counter-movement. So
  `removeEntry`, `unpost` and `ledger.remove` leave a past month's account, statement and remaining as they were. Taken
  back on its own day it goes without a trace, and a commission is deleted as before. No signature changed.
- `ledger.update` refuses an entry that was taken back, and the row that takes it back.
- "Sil" on a movement of an earlier day says it stays and is cancelled today.

## [1.7.1] - 2026-12-24

### Changed

- The tables' number and money columns say why they are not edited (`readOnly`, ui 4.24 `DataTable`), so an engine's
  screens pass `undeclaredCells`. Requires `@handijitcom/ui` 4.24.
- Works with `@handijitcom/domain-attachment` 2 (peer `^1.0.0 || ^2.0.0`).

## [1.7.0] - 2026-12-23

### Fixed

- Staff lists (`staff.list`, `staffRecord`, the ledger's summary and the account screen) also find a person
  by the phone of their card: "0532 555 12 34", its last four digits, "Ali 0532 555 12 34". The account
  screen's search box says so.

### Changed

- `@handijitcom/engine-kit` 2.22 or newer is needed: its `searchClause` reads the phone.

## [1.6.2] - 2026-12-22

### Changed

- `@handijitcom/app-kit` 8 is accepted beside 7: nothing this package uses changed in it.

## [1.6.1] - 2026-12-22

### Fixed

- No button of the package sends the form it stands in by itself: each says its type, and lint
  (`handijit/button-has-type`, `@handijitcom/config` 1.6) refuses one that does not.

## [1.6.0] - 2026-12-22

### Added

- `moveSubject(type, fromId, toId, reason?)`: when two cards become one, moves the staff card's
  contact and the sources of ledger entries inside the merge's transaction (`SubjectMover`,
  `SubjectMove`). When both contacts have a staff card the merge is refused (`contactHasStaff`),
  and everything goes back: two people's wages never become one by a merge.

## [1.5.0] - 2026-12-22

### Added

- `staffRecord` and `skillRecord` (`/sqlite`), with `STAFF_FIELDS` and `SKILL_FIELDS`: the staff
  and the skills as `engine-kit` record services. A save changes only the fields it gives, a
  suspended card stays suspended, the list sorts by each column, and an added card can be undone.
- `createStaffAccount` and `staffAccountOps` (`/sqlite`), with `staffAccountChannels`,
  `staffAccountOperations` and `staffStatementTemplate`: a person's account as an engine shows it
  (salary, advance, expenses, correction, payments, what is left, the month's view, the
  statement). Money moves through a port (`StaffMoneyPort`); the package knows no till.
- The ledger kinds `tip` (Bahşiş, owed), `rent_charge` (Koltuk kirası, taken off) and
  `rent_payment` (Kira tahsilatı, given back, with a payment method), and `tips`, `rentCharged`
  and `rentPaid` in the totals, the months and the summary. Schema step 4 rebuilds the ledger table
  with them; every row and every balance stays.
- `ledger.bySource(sourceType, sourceId)`.
- `staff.list` takes several `status` values, `anySkill`, `sort` and `direction`.
- The entry `/react`: `StaffProvider`, Ayarlar › Personel (`StaffSettings`, `StaffDialog`), the
  account list and tab (`StaffAccountsPage`, `useStaffAccount`, `StaffAccountTab`,
  `StaffSalariesCard`) and the dialogs of a new person, a payment, an expense, a correction, a
  rent and a salary.
- The refusals `staffInUse`, `commissionEntry` and `postedEntry` (`BLOCKED`).

### Changed

- The ledger's words for expenses: `own_expense` is "Kendi cebinden masraf", `business_expense`
  "İşletme masrafı".
- Peers: `@handijitcom/engine-kit` `^2.1.0` is new, `@handijitcom/data` is `^2.6.1` and
  `@handijitcom/app-kit` `^7.0.0`, which `engine-kit` 2 stands on. `react` and `@handijitcom/ui`
  are optional, for `/react`.

## [1.4.3] - 2026-12-19

### Changed

- Works with `@handijitcom/app-kit` 7 (peer `|| ^7.0.0`): the license-key model (D43) changes only
  a program's start, frame and settings, nothing this package uses.
- Doc comments name the license (not the trial or the subscription) as what makes the program read-only.

## [1.4.2] - 2026-12-18

### Changed

- Works with `@handijitcom/app-kit` 6 (peer `|| ^6.0.0`): Back is now the shell's (owner, 18 Dec 2026, S1).

## [1.4.1] - 2026-12-16

### Changed

- Accepts `@handijitcom/app-kit` 5 (peer `^1.0.0 || ^2.0.0 || ^3.0.0 || ^4.0.0 || ^5.0.0`): 5 changes only the program frame
  (D41: Eklentiler in the menu, the sign-in gate), nothing this package uses.

## [1.4.0] - 2026-12-15

### Added

- The ledger kind `adjustment` (Düzeltme): a manual signed correction (a prorated month, an
  opening balance), its amount above or below 0 but never 0, its description required. Its
  signed amount is part of the entitlement and shows on its own as `adjustments` in
  `ledger.balance`, `ledger.months` and `ledger.summary`.
- An entry's `expenseType` (`EXPENSE_TYPES`: `meal`, `travel`, `social_security`, `job`,
  `other`), required for `own_expense` and `business_expense`, and `paymentMethod`
  (`PAYMENT_METHODS`: `cash`, `transfer`), required for `advance`, `salary_payment` and
  `business_expense`; a kind that does not take one drops it (`EXPENSE_TYPE_KINDS`,
  `PAYMENT_METHOD_KINDS`). `ledger.update` checks the merged entry for its kind
  (`checkLedgerEntryShape`). Entries recorded with 1.3.0 have neither until they are edited.
- Schema step 3 (`EMPLOYEE_LEDGER_ADJUSTMENT_SQL`): `employee_ledger_entry` rebuilt with its rows
  copied, the new kind and amount checks, and the `expense_type` and `payment_method` columns.
- Texts: the refusal sentences `invalidAdjustment`, `adjustmentNeedsDescription`,
  `expenseTypeRequired`, `paymentMethodRequired`; labels `ledgerKind.adjustment`, `expenseType`,
  `paymentMethod`, `ledgerTotals.adjustments`.

### Changed

- Accepts `@handijitcom/app-kit` 4 as a peer (`^1.0.0 || ^2.0.0 || ^3.0.0 || ^4.0.0`); tests run
  on app-kit 4.1, and the `@handijitcom` dev dependencies are raised to the versions locked.

## [1.3.0] - 2026-12-15

### Added

- The staff ledger (tek hesap), `ledger.*`: a monthly net salary from a month on
  (`setSalary`, `salaries`, `removeSalary`; accrued month by month between the days of joining
  and leaving, not stored), entries of five kinds (`commission`, `own_expense`,
  `business_expense`, `advance`, `salary_payment`: `record`, `get`, `update`, `remove`,
  `entries`) and the account (`balance`, `months`, `summary`): entitlement, paid and what is left
  (kalan alacak), with the business's staff costs beside it. An entry keeps the engine's source
  (one live entry per source, else `ledgerSourceTaken`) and its cash movement's id.
- Schema step 2: `employee_salary` and `employee_ledger_entry` (in `EMPLOYEE_TABLES` and
  `EMPLOYEE_MODULE`); `EMPLOYEE_LEDGER_SQL`.
- `LEDGER_KINDS`, `LEDGER_EFFECTS`, `validateSalaryInput`, `validateLedgerEntryInput`,
  `isMonth`, `monthOf`, `shiftMonth`, `salaryIn`, `accruedSalaries`, `ledgerEffect`; the refusals
  `salaryNotFound`, `salaryExists`, `ledgerEntryNotFound`, `ledgerSourceTaken`; the events
  `employee.salary.saved`, `employee.salary.removed`, `employee.ledger.saved` and
  `employee.ledger.removed`; `EMPLOYEE_RECORD_TYPES.salary` and `.ledgerEntry`.

## [1.2.0] - 2026-12-15

### Changed

- Accepts `@handijitcom/app-kit` 3 (peer `^1.0.0 || ^2.0.0 || ^3.0.0`); tests run
  against it. The smoke test installs the peers at the lockfile's versions
  (`@handijitcom/config`'s `handijit-smoke-install`).

## [1.1.0] - 2026-12-15

### Changed

- Accepts the new majors; tests and the smoke test run against ui 4 and app-kit 2. Peers:
  `@handijitcom/app-kit` `^1.0.0 || ^2.0.0`.

## [1.0.0] - 2026-12-12

First release under the `@handijitcom` scope: previously `@handijit/domain-employee` 0.1.0,
unpublished and used by no program, rebuilt against the service engine's `staff` module. The
three entries are the same (`@handijitcom/domain-employee`, `/sqlite`, `/testing`). An archive
build (with its archive peers) and this one were run side by side on 57,625 random calls of the
pure functions and 40 random worlds on SQLite (10,015 steps); they differ only where a
qualification's start moves (below).

### Changed

- **Renamed** to `@handijitcom/domain-employee` on `@handijitcom/data` 2.1, `app-kit` 1, `date` 1,
  `tr` 1.1, `domain-party` 1 and `domain-attachment` 1.
- Refusals use ORTAK §10's codes (`INVALID`, `NOT_FOUND`, `CONFLICT`, `BLOCKED`) with the refusal
  in `details.reason`; `EMPLOYEE_REFUSAL_CODES` maps each.
- One schema step (`EMPLOYEE_SCHEMA_SQL`); `name_sort` columns order the lists in SQL; a card's
  skills move its version through `parts_changes` and the store, not a hand-written update.
- `staff.list` reads the skills of its page only.

### Added

- `EMPLOYEE_MODULE` for `engine-kit`'s migration chain, after `party`.

### Fixed

- A qualification whose start moves (a renewal) without an end takes the skill's length from
  the new start; it kept the old end, and a new start after it was refused.

### Removed

- The timesheet ledger (`timesheet.*`, `employee_timesheet_line`, `EMPLOYEE_DATED_TABLES`,
  `MINUTES_PER_DAY`, `validateTimesheetLine`): puantaj is out of the service engine (Ek A).
- `CARI_CONTACT` (`domain-party`'s `PARTY_RECORD_TYPES.contact`).

[Unreleased]: https://github.com/handijit/domain-employee/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/handijit/domain-employee/releases/tag/v1.0.0
