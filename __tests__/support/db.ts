import { DatabaseSync } from "node:sqlite";

import { createDataContext, migrateDataTables } from "@handijitcom/data/sqlite";
import type { DataContext } from "@handijitcom/data/sqlite";
import {
  createPartyStore,
  migratePartySchema,
} from "@handijitcom/domain-party/sqlite";

import type { EmployeeEvent } from "../../lib/index";
import type { EmployeeServiceOptions } from "../../lib/sqlite";
import { createEmployeeService, migrateEmployeeSchema } from "../../lib/sqlite";
import { createMemoryDocuments, createMemoryUsers } from "../../lib/testing";

/** Thursday 12 November 2026, 10:00 in Istanbul. */
const NOW = Date.parse("2026-11-12T07:00:00.000Z");

/** Today in Istanbul at `NOW`. */
const TODAY = "2026-11-12";

/** A fresh in-memory database with data's, domain-party's and this module's tables. */
const openDb = (): DatabaseSync => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  migrateDataTables(db);
  migratePartySchema(db);
  migrateEmployeeSchema(db);
  return db;
};

/**
 * The service over a fresh database with domain-party's contacts, the in-memory documents and
 * users, and a clock at `start` that moves 1 ms a read (or to where a test sets it).
 */
const openService = (
  options: Partial<EmployeeServiceOptions> = {},
  { start = NOW, ports = true } = {}
) => {
  const db = openDb();
  let now = start;
  const data: DataContext = createDataContext(db, {
    now: () => (now += 1),
    actor: () => "u1",
  });
  const party = createPartyStore(data);
  const documents = createMemoryDocuments();
  const users = createMemoryUsers();
  const events: EmployeeEvent[] = [];
  const service = createEmployeeService(data, {
    contacts: party.contacts,
    ...(ports ? { documents, users } : {}),
    onEvent: (event) => events.push(event),
    ...options,
  });
  /** A new contact of kind `employee`; answers its id. */
  const contact = (name: string): string =>
    party.contacts.save({ kind: "employee", name, openAccount: false }).id;
  /** Moves the clock to an instant (UTC text). */
  const setNow = (instant: string): void => {
    now = Date.parse(instant);
  };
  return {
    db,
    data,
    party,
    service,
    documents,
    users,
    events,
    contact,
    setNow,
  };
};

/** A well-formed id no record has (UUIDv7 text, numbered). */
const missingId = (n = 1): string =>
  `0193a3c4-7e21-7a3b-9c4d-${String(n).padStart(12, "0")}`;

/** The refusal a call throws: its code, its `details.reason` and its field names. */
const refusal = (
  call: () => unknown
): { code: string; reason: unknown; fields: string[]; message: string } => {
  try {
    call();
  } catch (error) {
    const e = error as {
      code: string;
      details?: { reason?: unknown };
      fields?: readonly { field: string }[];
      message: string;
    };
    return {
      code: e.code,
      reason: e.details?.reason,
      fields: (e.fields ?? []).map((issue) => issue.field),
      message: e.message,
    };
  }
  throw new Error("expected a refusal");
};

export { missingId, NOW, openDb, openService, refusal, TODAY };
