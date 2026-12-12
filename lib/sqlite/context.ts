import { mergeTexts, todayIso } from "@handijitcom/app-kit";
import { searchWords } from "@handijitcom/data";
import type { Row } from "@handijitcom/data";
import { createStore } from "@handijitcom/data/sqlite";
import type {
  DataContext,
  SqlStatement,
  SqlValue,
  Store,
  Transaction,
} from "@handijitcom/data/sqlite";
import type { AttachmentDocument } from "@handijitcom/domain-attachment";
import type { Contact, ContactId } from "@handijitcom/domain-party";
import {
  DEFAULT_PAGE,
  EMPLOYEE_TEXTS,
  employeeError,
  hasErrors,
  LIMITS,
} from "@handijitcom/domain-employee";
import type {
  EmployeeEvent,
  EmployeeRefusal,
  EmployeeTextOverrides,
  EmployeeTexts,
  FieldErrors,
} from "@handijitcom/domain-employee";

import { EMPLOYEE_TABLES } from "./tables";

/** The contacts of `@handijitcom/domain-party` (`createPartyStore(...).contacts`). */
type EmployeeContactPort = {
  /** The live contact, or null. */
  get: (id: ContactId) => Pick<Contact, "name"> | null;
};

/**
 * The documents of `@handijitcom/domain-attachment` (`createAttachmentStore(...)`): a staff
 * member's skill names the document that proves it, and its validity follows the document's
 * expiry.
 */
type EmployeeDocumentPort = {
  getDocument: (
    documentId: string
  ) => Pick<AttachmentDocument, "expiresOn" | "deletedAt"> | null;
};

/** The users of `@handijitcom/access`: whether a user id names a user of this file. */
type EmployeeUserPort = {
  get: (id: string) => { id: string } | null;
};

/** Options of `createEmployeeService`. */
type EmployeeServiceOptions = {
  /**
   * The contacts of `@handijitcom/domain-party` (required): a card is made over a contact, and
   * its name is the contact's.
   */
  contacts: EmployeeContactPort;
  /**
   * The documents of `@handijitcom/domain-attachment`: a linked document is checked when it is
   * linked, and `qualifications.validity` follows its expiry and its removal. Without it a
   * linked id is kept as given and taken on trust.
   */
  documents?: EmployeeDocumentPort;
  /** The users of `@handijitcom/access`: `staff.linkUser` refuses an id it does not know. */
  users?: EmployeeUserPort;
  /** The company's time zone, where "today" is taken. Default `Europe/Istanbul`. */
  timeZone?: string;
  /** The program's words over `EMPLOYEE_TEXTS` (app-kit's `mergeTexts`). */
  texts?: EmployeeTextOverrides;
  /** Told of every saved, removed and restored card and user link, inside its transaction. */
  onEvent?: (event: EmployeeEvent) => void;
};

/** The record stores of the module's tables (`@handijitcom/data`'s `createStore`). */
type EmployeeStores = {
  [Key in Exclude<keyof typeof EMPLOYEE_TABLES, "schema">]: Store;
};

/** What the parts of the service share. */
type Context = {
  data: DataContext;
  options: EmployeeServiceOptions;
  get: <T>(sql: string, ...params: SqlValue[]) => T | undefined;
  all: <T>(sql: string, ...params: SqlValue[]) => T[];
  tx: Transaction;
  stores: EmployeeStores;
  texts: EmployeeTexts;
  /** Today in the company's time zone. */
  today: () => string;
  emit: (event: EmployeeEvent) => void;
  fail: (
    reason: EmployeeRefusal,
    values?: Readonly<Record<string, string | number>>,
    fields?: FieldErrors
  ) => never;
  /** Refuses with `INVALID` when the form has errors. */
  invalid: (fields: FieldErrors) => void;
  /** SQL conditions and parameters for a search text over a `search` column (word starts). */
  searchWhere: (
    column: string,
    text: string | undefined
  ) => { where: string[]; params: SqlValue[] };
  /** A list's offset and limit: default 0 and 50, at most 500. */
  page: (input: { offset?: number; limit?: number }) => {
    offset: number;
    limit: number;
  };
};

const createContext = (
  data: DataContext,
  options: EmployeeServiceOptions
): Context => {
  if (typeof options?.contacts?.get !== "function")
    throw new TypeError(
      "createEmployeeService: the contacts option (domain-party's contacts) is required"
    );
  const timeZone = options.timeZone ?? "Europe/Istanbul";
  const texts = mergeTexts(EMPLOYEE_TEXTS, options.texts);
  // Prepared once per SQL text: the service's statements are a fixed set.
  const statements = new Map<string, SqlStatement>();
  const prepare = (sql: string): SqlStatement => {
    let statement = statements.get(sql);
    if (statement === undefined) {
      statement = data.db.prepare(sql);
      statements.set(sql, statement);
    }
    return statement;
  };
  const stores = Object.fromEntries(
    Object.entries(EMPLOYEE_TABLES)
      .filter(([key]) => key !== "schema")
      .map(([key, table]) => [key, createStore<Row>(data, table)])
  ) as EmployeeStores;

  const fail: Context["fail"] = (reason, values = {}, fields = {}) => {
    throw employeeError(texts, reason, values, fields);
  };

  // Each word matches the start of a word; folded words hold only letters and digits, so none
  // of them reads as a LIKE pattern.
  const searchWhere: Context["searchWhere"] = (column, text) => {
    const words = searchWords(text ?? "", 8);
    return {
      where: words.map(() => `(' ' || ${column}) LIKE ?`),
      params: words.map((word) => `% ${word}%`),
    };
  };

  const page: Context["page"] = ({ offset, limit }) => ({
    offset:
      Number.isSafeInteger(offset) && (offset as number) > 0
        ? (offset as number)
        : 0,
    limit:
      Number.isSafeInteger(limit) && (limit as number) > 0
        ? Math.min(limit as number, LIMITS.page)
        : DEFAULT_PAGE,
  });

  return {
    data,
    options,
    get: <T>(sql: string, ...params: SqlValue[]) =>
      prepare(sql).get(...params) as T | undefined,
    all: <T>(sql: string, ...params: SqlValue[]) =>
      prepare(sql).all(...params) as T[],
    tx: data.transaction,
    stores,
    texts,
    today: () => todayIso(data.now(), timeZone),
    emit: (event) => options.onEvent?.(event),
    fail,
    invalid: (fields) => {
      if (hasErrors(fields)) fail("invalid", {}, fields);
    },
    searchWhere,
    page,
  };
};

export { createContext };
export type {
  Context,
  EmployeeContactPort,
  EmployeeDocumentPort,
  EmployeeServiceOptions,
  EmployeeUserPort,
};
