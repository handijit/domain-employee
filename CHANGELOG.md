# Changelog

All notable changes to this package are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
