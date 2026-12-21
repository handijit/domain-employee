import {
  createImportBatchStore,
  importBatchTableSql,
} from "@handijitcom/data/node";
import type { SqlValue } from "@handijitcom/data/sqlite";
import { defineRecord, serviceRecordOps } from "@handijitcom/engine-kit";
import type {
  RecordDefinition,
  RecordServiceImportStep,
} from "@handijitcom/engine-kit";

import { SKILL_FIELDS, STAFF_FIELDS } from "../../lib/index";
import { skillRecord, staffRecord } from "../../lib/sqlite";
import type { SkillRecordOptions, StaffRecordOptions } from "../../lib/sqlite";
import { createPlanning } from "./account";
import { openService } from "./db";

type Row = Record<string, unknown> & { id: string; version: number };

const permissions = { read: "staff.read", write: "staff.write" };

/** Personel as an engine defines it over every field of the package. */
const EMPLOYEE = defineRecord({
  id: "employee",
  module: "staff",
  class: "main",
  channel: "staff.employee",
  terms: { one: "employee", many: "employee.plural" },
  fields: STAFF_FIELDS,
  title: "name",
  list: {
    columns: [
      { field: "name" },
      { field: "title" },
      { field: "hired_on" },
      { field: "left_on" },
      { field: "active" },
    ],
    defaultSort: { field: "name", direction: "asc" },
    filters: [
      { id: "skills", label: "Uzmanlık", field: "skills", kind: "ref" },
      { id: "active", label: "Çalışıyor", field: "active", kind: "boolean" },
    ],
  },
  import: { key: "name" },
  export: false,
  print: false,
  permissions,
});

const SKILL = defineRecord({
  id: "skill",
  module: "staff",
  class: "main",
  channel: "staff.skill",
  terms: { one: "skill", many: "skill.plural" },
  fields: SKILL_FIELDS,
  title: "name",
  list: {
    columns: [{ field: "code" }, { field: "name" }],
    defaultSort: { field: "name", direction: "asc" },
    filters: [
      { id: "kind", label: "Tür", field: "kind", kind: "choice" },
      { id: "active", label: "Kullanımda", field: "active", kind: "boolean" },
    ],
  },
  import: false,
  export: false,
  print: false,
  permissions,
});

/** The staff and the skill record's channels over a fresh file, as an engine serves them. */
const openRecords = (
  staffOptions: Partial<StaffRecordOptions> = {},
  skillOptions?: SkillRecordOptions,
  opened = openService()
) => {
  const { data, db, party, service } = opened;
  const planning = createPlanning();
  db.exec(
    importBatchTableSql().replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS")
  );
  // The three calls the batch store makes of data's own connection.
  const batchDb = {
    all: (sql: string, ...params: SqlValue[]) => db.prepare(sql).all(...params),
    get: (sql: string, ...params: SqlValue[]) => db.prepare(sql).get(...params),
    run: (sql: string, ...params: SqlValue[]) => {
      const { changes, lastInsertRowid } = db.prepare(sql).run(...params);
      return { changes: Number(changes), lastId: Number(lastInsertRowid) };
    },
  };
  const options = {
    track: <T>(_label: string, work: () => T): T => data.transaction(work),
    transaction: <T>(work: () => T): T => data.transaction(work),
    batches: createImportBatchStore<RecordServiceImportStep>(batchDb as never),
  };
  const staff = staffRecord(data, service, {
    contacts: party.contacts,
    planning,
    ...staffOptions,
  });
  const ops: Record<string, ((input?: unknown) => unknown) | undefined> = {
    ...serviceRecordOps(EMPLOYEE as RecordDefinition, staff, options),
    ...serviceRecordOps(
      SKILL as RecordDefinition,
      skillRecord(service, skillOptions),
      options
    ),
  };
  const call = <T>(channel: string, input?: unknown): T =>
    ops[channel]?.(input) as T;
  type Answer = {
    ok: boolean;
    row: Row;
    code: string;
    message: string;
    details: { reason?: unknown };
    fields: { field: string }[];
  };
  return {
    ...opened,
    planning,
    staff,
    call,
    list: (channel: string, input: object = {}) =>
      call<{ rows: Row[]; total: number }>(`${channel}:list`, input),
    save: (channel: string, input: object): Row => {
      const answer = call<Answer>(`${channel}:save`, input);
      if (!answer.ok) throw new Error(answer.message);
      return answer.row;
    },
    refused: (channel: string, input: unknown) => {
      const answer = call<Answer>(channel, input);
      if (answer.ok) throw new Error(`${channel} went through`);
      return {
        code: answer.code,
        reason: answer.details.reason,
        fields: answer.fields.map((issue) => issue.field),
      };
    },
  };
};

export { openRecords };
