import {
  COMMON_COLUMNS_SQL,
  liveUniqueIndexSql,
  migrateModule,
  moduleSchemaVersion,
  SEARCH_COLUMN_SQL,
} from "@handijitcom/data/sqlite";
import type {
  ModuleStep,
  SqlConnection,
  Transaction,
} from "@handijitcom/data/sqlite";

import { EMPLOYEE_TABLES } from "./tables";

const BOOLEAN = (column: string, fallback: 0 | 1): string =>
  `${column} INTEGER NOT NULL DEFAULT ${String(fallback)} CHECK (${column} IN (0, 1))`;

/**
 * The module's first tables (declared in `EMPLOYEE_TABLES`): step 1, never changed; the
 * ledger's tables are step 2 (`EMPLOYEE_LEDGER_SQL`).
 *
 * - Every table is a main table with the common columns: a UUIDv7 `id`, `version`, ISO 8601
 *   `created_at` and `updated_at`, and `deleted_at`. Codes are unique among live rows through
 *   their folded `code_key` (`@handijitcom/data`'s `uniqueKey`), never `COLLATE NOCASE`; a listed
 *   name has its Turkish sort key beside it (`name_sort`, `@handijitcom/tr`'s `sortKeyTr`).
 * - One live card per contact, one live card per `access` user, one live place per staff
 *   member in a team and one live skill row per staff member and skill are the service's
 *   rules, not unique indexes: two computers may each add one before they sync, and the merge
 *   must not refuse the package; the service shows the second one.
 * - `employee_staff.contact_id` points at `domain-party`'s `party_contact` (the dependency's
 *   direction, ORTAK §2): its tables are migrated before these. A card's skills are parts of
 *   it: `parts_changes` counts their writes, so a change of the skills alone moves the card's
 *   `version` and a second form that read the card before is refused.
 */
const EMPLOYEE_SCHEMA_SQL = `
CREATE TABLE employee_department (
  ${COMMON_COLUMNS_SQL},
  parent_id TEXT REFERENCES employee_department (id),
  kind TEXT NOT NULL CHECK (kind IN ('department', 'team')),
  code TEXT,
  code_key TEXT,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  name_sort TEXT NOT NULL DEFAULT '',
  cost_center TEXT,
  ${BOOLEAN("is_active", 1)},
  note TEXT NOT NULL DEFAULT '',
  ${SEARCH_COLUMN_SQL},
  CHECK ((code IS NULL) = (code_key IS NULL)),
  CHECK (parent_id IS NULL OR parent_id <> id)
);
${liveUniqueIndexSql("employee_department_code_idx", "employee_department", ["code_key"])};
CREATE INDEX employee_department_parent_idx ON employee_department (parent_id)
  WHERE deleted_at IS NULL;

CREATE TABLE employee_skill (
  ${COMMON_COLUMNS_SQL},
  code TEXT NOT NULL CHECK (length(code) BETWEEN 1 AND 40),
  code_key TEXT NOT NULL,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  name_sort TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL CHECK (kind IN ('skill', 'qualification')),
  ${BOOLEAN("document_required", 0)},
  validity_months INTEGER CHECK (validity_months IS NULL OR validity_months BETWEEN 1 AND 600),
  ${BOOLEAN("is_active", 1)},
  note TEXT NOT NULL DEFAULT '',
  ${SEARCH_COLUMN_SQL}
);
${liveUniqueIndexSql("employee_skill_code_idx", "employee_skill", ["code_key"])};

CREATE TABLE employee_staff (
  ${COMMON_COLUMNS_SQL},
  contact_id TEXT NOT NULL REFERENCES party_contact (id),
  name TEXT NOT NULL,
  name_sort TEXT NOT NULL DEFAULT '',
  code TEXT,
  code_key TEXT,
  title TEXT NOT NULL DEFAULT '',
  department_id TEXT REFERENCES employee_department (id),
  status TEXT NOT NULL CHECK (status IN ('active', 'suspended', 'left')),
  employment_type TEXT NOT NULL
    CHECK (employment_type IN ('employee', 'freelancer', 'subcontractor', 'intern', 'volunteer')),
  hired_on TEXT,
  left_on TEXT,
  user_id TEXT,
  color TEXT,
  note TEXT NOT NULL DEFAULT '',
  parts_changes INTEGER NOT NULL DEFAULT 0,
  ${SEARCH_COLUMN_SQL},
  CHECK ((code IS NULL) = (code_key IS NULL)),
  CHECK (left_on IS NULL OR hired_on IS NULL OR left_on >= hired_on)
);
${liveUniqueIndexSql("employee_staff_code_idx", "employee_staff", ["code_key"])};
CREATE INDEX employee_staff_contact_idx ON employee_staff (contact_id) WHERE deleted_at IS NULL;
CREATE INDEX employee_staff_user_idx ON employee_staff (user_id)
  WHERE deleted_at IS NULL AND user_id IS NOT NULL;
CREATE INDEX employee_staff_department_idx ON employee_staff (department_id)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_staff_order_idx ON employee_staff (name_sort, id) WHERE deleted_at IS NULL;

CREATE TABLE employee_staff_skill (
  ${COMMON_COLUMNS_SQL},
  staff_id TEXT NOT NULL REFERENCES employee_staff (id),
  skill_id TEXT NOT NULL REFERENCES employee_skill (id),
  level INTEGER CHECK (level IS NULL OR level BETWEEN 1 AND 5),
  valid_from TEXT,
  valid_until TEXT,
  document_id TEXT,
  note TEXT NOT NULL DEFAULT '',
  CHECK (valid_from IS NULL OR valid_until IS NULL OR valid_until >= valid_from)
);
CREATE INDEX employee_staff_skill_staff_idx ON employee_staff_skill (staff_id)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_staff_skill_skill_idx ON employee_staff_skill (skill_id)
  WHERE deleted_at IS NULL;

CREATE TABLE employee_team_member (
  ${COMMON_COLUMNS_SQL},
  team_id TEXT NOT NULL REFERENCES employee_department (id),
  staff_id TEXT NOT NULL REFERENCES employee_staff (id),
  ${BOOLEAN("is_lead", 0)}
);
CREATE INDEX employee_team_member_team_idx ON employee_team_member (team_id)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_team_member_staff_idx ON employee_team_member (staff_id)
  WHERE deleted_at IS NULL;
`;

/**
 * Step 2: a staff member's ledger (tek hesap).
 *
 * - `employee_salary`: the monthly net salary from a month (`valid_from`, `YYYY-MM`) on, in
 *   kuruş. One live salary per staff member and month is the service's rule, not a unique
 *   index (two computers may each set one before they sync); of two, the later made counts.
 * - `employee_ledger_entry`: a commission, an own or a business expense, an advance or a salary
 *   payment, in kuruş (more than 0), on a day and counted in a month. `source_type` and
 *   `source_id` name the engine's record that posted it (both or neither; one live entry per
 *   source is the service's rule), `cash_movement_id` the cash movement the engine posted.
 */
const EMPLOYEE_LEDGER_SQL = `
CREATE TABLE employee_salary (
  ${COMMON_COLUMNS_SQL},
  staff_id TEXT NOT NULL REFERENCES employee_staff (id),
  valid_from TEXT NOT NULL CHECK (length(valid_from) = 7),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX employee_salary_staff_idx ON employee_salary (staff_id, valid_from)
  WHERE deleted_at IS NULL;

CREATE TABLE employee_ledger_entry (
  ${COMMON_COLUMNS_SQL},
  staff_id TEXT NOT NULL REFERENCES employee_staff (id),
  kind TEXT NOT NULL
    CHECK (kind IN ('commission', 'own_expense', 'business_expense', 'advance', 'salary_payment')),
  date TEXT NOT NULL CHECK (length(date) = 10),
  month TEXT NOT NULL CHECK (length(month) = 7),
  amount INTEGER NOT NULL CHECK (amount > 0),
  description TEXT NOT NULL DEFAULT '',
  source_type TEXT,
  source_id TEXT,
  cash_movement_id TEXT,
  ${SEARCH_COLUMN_SQL},
  CHECK ((source_type IS NULL) = (source_id IS NULL))
);
CREATE INDEX employee_ledger_entry_staff_idx ON employee_ledger_entry (staff_id, month)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_ledger_entry_date_idx ON employee_ledger_entry (date, created_at)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_ledger_entry_source_idx ON employee_ledger_entry (source_type, source_id)
  WHERE deleted_at IS NULL AND source_type IS NOT NULL;
`;

const LEDGER_ENTRY_INDEXES = `
CREATE INDEX employee_ledger_entry_staff_idx ON employee_ledger_entry (staff_id, month)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_ledger_entry_date_idx ON employee_ledger_entry (date, created_at)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_ledger_entry_source_idx ON employee_ledger_entry (source_type, source_id)
  WHERE deleted_at IS NULL AND source_type IS NOT NULL;
`;

/**
 * Step 3: `employee_ledger_entry` rebuilt (SQLite cannot change a CHECK in place) with its rows
 * copied as they are.
 *
 * - The `adjustment` kind: a manual signed correction. `amount` is never 0 and is above 0 for
 *   every other kind; an adjustment's description is not empty.
 * - `expense_type` (`meal`, `travel`, `social_security`, `job`, `other`; `''` for none): only
 *   an own or a business expense has one. `payment_method` (`cash`, `transfer`, or NULL): only
 *   an advance, a salary payment or a business expense has one. That those kinds must name
 *   them is the service's rule: the rows copied from step 2 have none.
 */
const EMPLOYEE_LEDGER_ADJUSTMENT_SQL = `
CREATE TABLE employee_ledger_entry_next (
  ${COMMON_COLUMNS_SQL},
  staff_id TEXT NOT NULL REFERENCES employee_staff (id),
  kind TEXT NOT NULL CHECK (kind IN
    ('commission', 'own_expense', 'business_expense', 'advance', 'salary_payment', 'adjustment')),
  date TEXT NOT NULL CHECK (length(date) = 10),
  month TEXT NOT NULL CHECK (length(month) = 7),
  amount INTEGER NOT NULL CHECK (amount <> 0 AND (amount > 0 OR kind = 'adjustment')),
  description TEXT NOT NULL DEFAULT '',
  expense_type TEXT NOT NULL DEFAULT ''
    CHECK (expense_type IN ('', 'meal', 'travel', 'social_security', 'job', 'other')),
  payment_method TEXT CHECK (payment_method IN ('cash', 'transfer')),
  source_type TEXT,
  source_id TEXT,
  cash_movement_id TEXT,
  ${SEARCH_COLUMN_SQL},
  CHECK ((source_type IS NULL) = (source_id IS NULL)),
  CHECK (kind <> 'adjustment' OR description <> ''),
  CHECK (expense_type = '' OR kind IN ('own_expense', 'business_expense')),
  CHECK (payment_method IS NULL OR kind IN ('advance', 'salary_payment', 'business_expense'))
);
INSERT INTO employee_ledger_entry_next
  (id, version, created_at, updated_at, deleted_at, staff_id, kind, date, month, amount,
   description, source_type, source_id, cash_movement_id, search)
SELECT id, version, created_at, updated_at, deleted_at, staff_id, kind, date, month, amount,
       description, source_type, source_id, cash_movement_id, search
  FROM employee_ledger_entry;
DROP TABLE employee_ledger_entry;
ALTER TABLE employee_ledger_entry_next RENAME TO employee_ledger_entry;
${LEDGER_ENTRY_INDEXES}`;

/**
 * Step 4: `employee_ledger_entry` rebuilt with its rows copied as they are, for three more
 * kinds: `tip` (a tip the business took in for the person), `rent_charge` (the rent of their
 * place for a period) and `rent_payment` (rent they paid in, which has a payment method).
 */
const EMPLOYEE_LEDGER_RENT_SQL = `
CREATE TABLE employee_ledger_entry_next (
  ${COMMON_COLUMNS_SQL},
  staff_id TEXT NOT NULL REFERENCES employee_staff (id),
  kind TEXT NOT NULL CHECK (kind IN
    ('commission', 'own_expense', 'business_expense', 'advance', 'salary_payment', 'adjustment',
     'tip', 'rent_charge', 'rent_payment')),
  date TEXT NOT NULL CHECK (length(date) = 10),
  month TEXT NOT NULL CHECK (length(month) = 7),
  amount INTEGER NOT NULL CHECK (amount <> 0 AND (amount > 0 OR kind = 'adjustment')),
  description TEXT NOT NULL DEFAULT '',
  expense_type TEXT NOT NULL DEFAULT ''
    CHECK (expense_type IN ('', 'meal', 'travel', 'social_security', 'job', 'other')),
  payment_method TEXT CHECK (payment_method IN ('cash', 'transfer')),
  source_type TEXT,
  source_id TEXT,
  cash_movement_id TEXT,
  ${SEARCH_COLUMN_SQL},
  CHECK ((source_type IS NULL) = (source_id IS NULL)),
  CHECK (kind <> 'adjustment' OR description <> ''),
  CHECK (expense_type = '' OR kind IN ('own_expense', 'business_expense')),
  CHECK (payment_method IS NULL
    OR kind IN ('advance', 'salary_payment', 'business_expense', 'rent_payment'))
);
INSERT INTO employee_ledger_entry_next
  (id, version, created_at, updated_at, deleted_at, staff_id, kind, date, month, amount,
   description, expense_type, payment_method, source_type, source_id, cash_movement_id, search)
SELECT id, version, created_at, updated_at, deleted_at, staff_id, kind, date, month, amount,
       description, expense_type, payment_method, source_type, source_id, cash_movement_id, search
  FROM employee_ledger_entry;
DROP TABLE employee_ledger_entry;
ALTER TABLE employee_ledger_entry_next RENAME TO employee_ledger_entry;
${LEDGER_ENTRY_INDEXES}`;

/**
 * Step 5: `employee_ledger_entry` rebuilt with its rows copied as they are, for an entry taken
 * back on a later day: it stays, and a row of the same kind with the opposite `amount` is added on
 * that day. `reversal_of` names the entry the row takes back, `reversed_by` that row on the entry.
 */
const EMPLOYEE_LEDGER_REVERSAL_SQL = `
CREATE TABLE employee_ledger_entry_next (
  ${COMMON_COLUMNS_SQL},
  staff_id TEXT NOT NULL REFERENCES employee_staff (id),
  kind TEXT NOT NULL CHECK (kind IN
    ('commission', 'own_expense', 'business_expense', 'advance', 'salary_payment', 'adjustment',
     'tip', 'rent_charge', 'rent_payment')),
  date TEXT NOT NULL CHECK (length(date) = 10),
  month TEXT NOT NULL CHECK (length(month) = 7),
  amount INTEGER NOT NULL
    CHECK (amount <> 0 AND (amount > 0 OR kind = 'adjustment' OR reversal_of IS NOT NULL)),
  description TEXT NOT NULL DEFAULT '',
  expense_type TEXT NOT NULL DEFAULT ''
    CHECK (expense_type IN ('', 'meal', 'travel', 'social_security', 'job', 'other')),
  payment_method TEXT CHECK (payment_method IN ('cash', 'transfer')),
  source_type TEXT,
  source_id TEXT,
  cash_movement_id TEXT,
  reversal_of TEXT REFERENCES employee_ledger_entry (id),
  reversed_by TEXT REFERENCES employee_ledger_entry (id),
  ${SEARCH_COLUMN_SQL},
  CHECK (reversal_of IS NULL OR reversed_by IS NULL),
  CHECK ((source_type IS NULL) = (source_id IS NULL)),
  CHECK (kind <> 'adjustment' OR description <> ''),
  CHECK (expense_type = '' OR kind IN ('own_expense', 'business_expense')),
  CHECK (payment_method IS NULL
    OR kind IN ('advance', 'salary_payment', 'business_expense', 'rent_payment'))
);
INSERT INTO employee_ledger_entry_next
  (id, version, created_at, updated_at, deleted_at, staff_id, kind, date, month, amount,
   description, expense_type, payment_method, source_type, source_id, cash_movement_id, search)
SELECT id, version, created_at, updated_at, deleted_at, staff_id, kind, date, month, amount,
       description, expense_type, payment_method, source_type, source_id, cash_movement_id, search
  FROM employee_ledger_entry;
DROP TABLE employee_ledger_entry;
ALTER TABLE employee_ledger_entry_next RENAME TO employee_ledger_entry;
${LEDGER_ENTRY_INDEXES}`;

/** The steps, in order: step `n` takes the tables from version `n - 1` to `n`. */
const EMPLOYEE_SCHEMA_STEPS: readonly ModuleStep[] = Object.freeze([
  EMPLOYEE_SCHEMA_SQL,
  EMPLOYEE_LEDGER_SQL,
  EMPLOYEE_LEDGER_ADJUSTMENT_SQL,
  EMPLOYEE_LEDGER_RENT_SQL,
  EMPLOYEE_LEDGER_REVERSAL_SQL,
]);

/** The version this package's service expects. */
const EMPLOYEE_SCHEMA_VERSION = EMPLOYEE_SCHEMA_STEPS.length;

/** Options of `migrateEmployeeSchema`. */
type MigrateEmployeeOptions = {
  /** The host's transaction helper; default savepoints, which nest in the host's transaction. */
  transaction?: Transaction;
};

/**
 * Brings the module's tables to `EMPLOYEE_SCHEMA_VERSION` with `@handijitcom/data`'s module
 * migration (`migrateModule`, version in `employee_schema`), inside one transaction.
 * Idempotent. Call it from a step of the host's migration chain after `migrateDataTables` and
 * `@handijitcom/domain-party`'s `migratePartySchema` (a staff card points at a contact), never
 * on its own at start-up. A database newer than this package throws data's
 * `SchemaTooNewError` instead of being changed.
 */
const migrateEmployeeSchema = (
  db: SqlConnection,
  { transaction }: MigrateEmployeeOptions = {}
): { from: number; to: number } =>
  migrateModule(db, {
    name: "employee",
    steps: EMPLOYEE_SCHEMA_STEPS,
    ...(transaction === undefined ? {} : { transaction }),
  });

/**
 * The module as an engine's migration chain takes it (`@handijitcom/engine-kit`'s
 * `defineEngineModule`): its name, layer, tables and steps, after `party` (a staff card points
 * at a contact). `employee_schema`, the version table, is among the tables.
 */
const EMPLOYEE_MODULE = Object.freeze({
  name: "employee",
  layer: "domain",
  tables: Object.freeze(Object.values(EMPLOYEE_TABLES)),
  steps: EMPLOYEE_SCHEMA_STEPS,
  after: Object.freeze(["party"]),
} as const);

/** The version of the module's tables in `db` (0: none). Reads only. */
const employeeSchemaVersion = (db: SqlConnection): number =>
  moduleSchemaVersion(db, "employee");

export {
  EMPLOYEE_LEDGER_ADJUSTMENT_SQL,
  EMPLOYEE_LEDGER_RENT_SQL,
  EMPLOYEE_LEDGER_REVERSAL_SQL,
  EMPLOYEE_LEDGER_SQL,
  EMPLOYEE_MODULE,
  EMPLOYEE_SCHEMA_SQL,
  EMPLOYEE_SCHEMA_STEPS,
  EMPLOYEE_SCHEMA_VERSION,
  employeeSchemaVersion,
  migrateEmployeeSchema,
};
export type { MigrateEmployeeOptions };
