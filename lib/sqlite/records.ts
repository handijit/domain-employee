import { mergeTexts, todayIso } from "@handijitcom/app-kit";
import type { DataContext } from "@handijitcom/data/sqlite";
import type { ContactId } from "@handijitcom/domain-party";
import type { ContactsApi } from "@handijitcom/domain-party/sqlite";
import {
  EMPLOYEE_TEXTS,
  EmployeeError,
  employeeError,
  isEmployeeError,
} from "@handijitcom/domain-employee";
import type {
  EmployeeTextOverrides,
  EmployeeTexts,
  Skill,
  SkillKind,
  Staff,
  StaffId,
  StaffSort,
} from "@handijitcom/domain-employee";

import type { EmployeeService } from "./service";

// The staff card and the skill as an engine's records: what `@handijitcom/engine-kit`'s
// `serviceRecordOps` needs (`RecordService`), over the service. `STAFF_FIELDS` and
// `SKILL_FIELDS` have the fields; a save that leaves a field out keeps the stored value.

/** A record's row (`RecordServiceRow`). */
type EmployeeRecordRow = Readonly<Record<string, unknown>> & {
  readonly id: string;
  readonly version: number;
};

/** A list request (`RecordServiceQuery`). */
type EmployeeRecordQuery = {
  readonly search: string;
  readonly filters: Readonly<Record<string, unknown>>;
  readonly sort: { readonly field: string; readonly direction: "asc" | "desc" };
  readonly offset: number;
  readonly limit: number;
};

/** A checked save (`RecordServiceSave`). */
type EmployeeRecordSave = {
  readonly id: string | null;
  readonly version: number | null;
  readonly values: Readonly<Record<string, unknown>>;
};

/** A record under the version it was read at. */
type EmployeeRecordVersion = { readonly id: string; readonly version: number };

/** A record of this package as engine-kit's `RecordService`. */
type EmployeeRecord = {
  readonly list: (query: EmployeeRecordQuery) => {
    readonly rows: readonly EmployeeRecordRow[];
    readonly total: number;
  };
  readonly get: (id: string) => EmployeeRecordRow | null;
  readonly save: (
    save: EmployeeRecordSave,
    previous: EmployeeRecordRow | null
  ) => string;
  readonly remove: (item: EmployeeRecordVersion) => void;
  readonly undoInsert: (item: EmployeeRecordVersion) => void;
};

/** The staff card's record also comes back from the bin. */
type StaffRecord = EmployeeRecord & {
  readonly restore: (item: EmployeeRecordVersion) => EmployeeRecordRow;
};

/** The contacts the cards stand on: domain-party's (`createPartyStore(...).contacts`). */
type StaffContactsPort = Pick<ContactsApi, "get" | "save" | "remove">;
type StaffContact = NonNullable<ReturnType<StaffContactsPort["get"]>>;

/** A person's place in the plan, as the account's person page shows it. */
type StaffPlace = {
  readonly id: string;
  readonly version: number;
  readonly name: string;
  readonly dailyCapacityMin: number | null;
  readonly status: string;
};

/** Who is in the plan: `domain-scheduling`'s `staffResources` fits it. */
type StaffPlanningPort = {
  /** The person's place in the plan, or null. */
  readonly find: (staffId: string) => StaffPlace | null;
  /** Puts the person in the plan, or changes what is given of their place. */
  readonly save: (input: {
    personId: string;
    name: string;
    skills?: string[];
    dailyCapacityMin?: null;
    status?: "in_service";
    attributes?: Readonly<Record<string, unknown>>;
  }) => unknown;
};

/** A save as the engine's own fields see it. */
type StaffRecordChange = {
  /** A field after the save: the value given, else the stored row's, else null. */
  readonly value: (field: string) => unknown;
  /** Only the fields the save gives. */
  readonly values: Readonly<Record<string, unknown>>;
  /** The card before the save; null for a new one. */
  readonly card: Staff | null;
};

/** The engine's own fields of the record, kept in a table of its own. */
type StaffRecordExtra = {
  /** The engine's fields of a row, over the package's. */
  readonly read?: (card: Staff) => Readonly<Record<string, unknown>>;
  /** Writes the engine's side row, in the save's transaction. */
  readonly save?: (staffId: StaffId, change: StaffRecordChange) => void;
  /** Takes back what `save` wrote beside a card an import added, before the card goes. */
  readonly undoInsert?: (staffId: StaffId) => void;
};

/** Options of `staffRecord`. */
type StaffRecordOptions = {
  readonly contacts: StaffContactsPort;
  /** The plan behind `is_planned`; without it the field is not read or written. */
  readonly planning?: StaffPlanningPort;
  readonly extra?: StaffRecordExtra;
  /** The company's time zone, where the day a card leaves is taken. Default `Europe/Istanbul`. */
  readonly timeZone?: string;
  /** The program's words over `EMPLOYEE_TEXTS`, as `createEmployeeService` takes them. */
  readonly texts?: EmployeeTextOverrides;
};

/** Options of `skillRecord`. */
type SkillRecordOptions = {
  /** Lists the skills out of use too; default only when the `active` filter asks for them. */
  readonly all?: boolean;
};

/** The record's field of each card field a refusal names. */
const FIELD_OF: ReadonlyMap<string, string> = new Map([
  ["contactId", "name"],
  ["hiredOn", "hired_on"],
  ["leftOn", "left_on"],
  ["documentRequired", "document_required"],
  ["validityMonths", "validity_months"],
]);

/** A refusal with the record's field names. */
const asRecordRefusal = (error: unknown): unknown =>
  !isEmployeeError(error) || error.fields.length === 0
    ? error
    : new EmployeeError(error.message, error.code, {
        fields: error.fields.map((issue) => ({
          field: FIELD_OF.get(issue.field) ?? issue.field,
          message: issue.message,
        })),
        details: error.details,
        cause: error,
      });

const guarded = <T>(work: () => T): T => {
  try {
    return work();
  } catch (error) {
    throw asRecordRefusal(error);
  }
};

const textOf = (value: unknown): string =>
  typeof value === "string" ? value : "";
const orNull = (value: string): string | null => (value === "" ? null : value);
const listOf = (value: unknown): readonly string[] =>
  Array.isArray(value) ? (value as string[]) : [];

const STAFF_SORTS: ReadonlyMap<string, StaffSort> = new Map([
  ["title", "title"],
  ["hired_on", "hiredOn"],
  ["left_on", "leftOn"],
  ["active", "status"],
]);

/** A skill list by id as the codes the service takes; an unknown one is refused on the field. */
const skillCodesOf = (
  service: EmployeeService,
  texts: EmployeeTexts,
  ids: readonly string[]
): string[] =>
  ids.map((id) => {
    const skill = service.skills.get(id);
    if (skill === null)
      throw employeeError(
        texts,
        "skillNotFound",
        {},
        { skills: texts.errors.skillNotFound }
      );
    return skill.code;
  });

/** What a new place in the plan starts with: the person's name, skills and phone. */
const planningPlace = (
  personId: string,
  name: string,
  skills: string[],
  phone: string
): Parameters<StaffPlanningPort["save"]>[0] => ({
  personId,
  name,
  skills,
  dailyCapacityMin: null,
  status: "in_service" as const,
  attributes: phone === "" ? {} : { phone },
});

/**
 * The staff card as a record of an engine (`staff.employee`): a card over a contact of its own,
 * made with it, whose name and phone the record shows.
 *
 * `active` off is a person who left (today, unless `left_on` is given). A suspended card reads
 * as not active and stays suspended until the field changes. `is_planned` on puts the person in
 * the plan; off does nothing to a person who is already there, whose place is the plan's to
 * close. The sign-in user, the department and the employment type are not the record's and stay.
 */
const staffRecord = (
  context: DataContext,
  service: EmployeeService,
  {
    contacts,
    planning,
    extra = {},
    timeZone = "Europe/Istanbul",
    texts: overrides,
  }: StaffRecordOptions
): StaffRecord => {
  const { staff, ledger } = service;
  const texts = mergeTexts(EMPLOYEE_TEXTS, overrides);

  /** The card's contact; null when it was removed on its own. */
  const contactOf = (card: Staff) => contacts.get(card.contactId as ContactId);

  const rowOf = (card: Staff): EmployeeRecordRow => ({
    id: card.id,
    version: card.version,
    created_at: card.createdAt,
    updated_at: card.updatedAt,
    deleted_at: null,
    name: card.name,
    title: orNull(card.title),
    phone: orNull(contactOf(card)?.phoneE164 ?? ""),
    hired_on: card.hiredOn,
    left_on: card.leftOn,
    skills: card.skills.map((skill) => skill.skillId),
    color: card.color,
    note: orNull(card.note),
    active: card.status === "active",
    ...(planning === undefined
      ? {}
      : { is_planned: planning.find(card.id) !== null }),
    ...extra.read?.(card),
  });

  const need = (id: string): Staff => {
    const card = staff.get(id);
    if (card === null) throw employeeError(texts, "staffNotFound");
    return card;
  };

  const list: StaffRecord["list"] = ({
    search,
    filters,
    sort,
    offset,
    limit,
  }) => {
    const skills = listOf(filters.skills);
    const field = STAFF_SORTS.get(sort.field) ?? "name";
    // The statuses begin with the active one, a boolean column with the ones that are off.
    const isDescending = (sort.direction === "desc") !== (field === "status");
    const page = staff.list({
      status:
        typeof filters.active !== "boolean"
          ? "all"
          : filters.active
            ? "active"
            : ["suspended", "left"],
      ...(search === "" ? {} : { search }),
      ...(skills.length === 0 ? {} : { anySkill: skills }),
      sort: field,
      direction: isDescending ? "desc" : "asc",
      offset,
      limit,
    });
    return {
      rows: page.rows.map((row) => rowOf(need(row.id))),
      total: page.total,
    };
  };

  /** The card's status and leaving day after a save; nothing when the save leaves them out. */
  const leavingOf = (
    values: EmployeeRecordSave["values"],
    card: Staff | null
  ): { status?: "active" | "left"; leftOn?: string | null } => {
    const given = Object.hasOwn(values, "left_on")
      ? { leftOn: (values.left_on ?? null) as string | null }
      : {};
    const isActive = values.active !== false;
    if (
      !Object.hasOwn(values, "active") ||
      (card !== null && isActive === (card.status === "active"))
    )
      return given;
    if (isActive) {
      // Someone who is back has no leaving day: the one the form still carries is the old one.
      const kept = given.leftOn === card?.leftOn ? null : given.leftOn;
      return { status: "active", leftOn: kept ?? null };
    }
    return {
      status: "left",
      leftOn: given.leftOn ?? card?.leftOn ?? todayIso(context.now(), timeZone),
    };
  };

  const save: StaffRecord["save"] = ({ values, version }, previous) =>
    context.transaction(() =>
      guarded(() => {
        const card = previous === null ? null : need(previous.id);
        const has = (field: string): boolean => Object.hasOwn(values, field);
        const fields = {
          ...(has("title") ? { title: textOf(values.title) } : {}),
          ...(has("hired_on")
            ? { hiredOn: (values.hired_on ?? null) as string | null }
            : {}),
          ...(has("color") ? { color: orNull(textOf(values.color)) } : {}),
          ...(has("note") ? { note: textOf(values.note) } : {}),
          ...(has("skills")
            ? { skills: skillCodesOf(service, texts, listOf(values.skills)) }
            : {}),
          ...leavingOf(values, card),
        };
        const contactFields = {
          ...(has("name") ? { name: textOf(values.name) } : {}),
          ...(has("phone") ? { phone: textOf(values.phone) } : {}),
        };
        let id: StaffId;
        if (card === null) {
          const contact = contacts.save({
            kind: "employee",
            entity: "person",
            openAccount: false,
            ...contactFields,
          });
          ({ id } = staff.save({ contactId: contact.id, ...fields }));
        } else {
          // The card under the version read first; then its contact, whose name moves it.
          ({ id } = staff.save({
            id: card.id,
            version: version as number,
            ...fields,
          }));
          if (has("name") || has("phone")) {
            // The service saved the card, so its contact is there.
            const contact = contactOf(card) as StaffContact;
            contacts.save({
              id: contact.id,
              version: contact.version,
              kind: contact.kind,
              ...contactFields,
            });
            staff.refreshName(contact.id);
          }
        }
        if (planning !== undefined) {
          const saved = need(id);
          const isIn = planning.find(id) !== null;
          if (!isIn && values.is_planned === true)
            planning.save(
              planningPlace(
                id,
                saved.name,
                saved.skills.map((skill) => skill.code),
                (contactOf(saved) as StaffContact).phoneE164
              )
            );
          else if (isIn && card !== null && card.name !== saved.name)
            planning.save({ personId: id, name: saved.name });
        }
        extra.save?.(id, {
          value: (field) =>
            has(field) ? values[field] : (previous?.[field] ?? null),
          values,
          card,
        });
        return id;
      })
    );

  return Object.freeze({
    list,
    get: (id) => {
      const card = staff.get(id);
      return card === null ? null : rowOf(card);
    },
    save,
    remove: ({ id, version }) => {
      staff.remove(id, version);
    },
    undoInsert: ({ id, version }) => {
      context.transaction(() => {
        const card = need(id);
        if (
          ledger.salaries(id).length > 0 ||
          ledger.entries({ staffId: id, limit: 1 }).total > 0
        )
          throw employeeError(texts, "staffInUse", { name: card.name });
        extra.undoInsert?.(card.id);
        staff.remove(id, version);
        // The contact the import made with the card goes with it; one used since refuses.
        const contact = contactOf(card);
        if (contact !== null) contacts.remove(contact.id, contact.version);
      });
    },
    restore: ({ id, version }) => rowOf(staff.restore(id, version)),
  } satisfies StaffRecord);
};

/**
 * The company's skills as a record of an engine (`staff.skill`). A skill out of use stays on the
 * cards that hold it and is listed only when asked for.
 */
const skillRecord = (
  { skills }: Pick<EmployeeService, "skills">,
  { all = false }: SkillRecordOptions = {}
): EmployeeRecord => {
  const rowOf = (skill: Skill): EmployeeRecordRow => ({
    id: skill.id,
    version: skill.version,
    created_at: skill.createdAt,
    updated_at: skill.updatedAt,
    deleted_at: null,
    code: skill.code,
    name: skill.name,
    kind: skill.kind,
    document_required: skill.documentRequired,
    validity_months: skill.validityMonths,
    active: skill.isActive,
    note: orNull(skill.note),
  });
  const remove = ({ id, version }: EmployeeRecordVersion): void => {
    skills.remove(id, version);
  };

  return Object.freeze({
    list: ({ search, filters, sort, offset, limit }) => {
      const needle = search.toLocaleLowerCase("tr");
      const kinds = listOf(filters.kind);
      // The service lists them by name; a sort on another field keeps that order in a tie.
      const rows = skills
        .list({ all: all || filters.active !== undefined })
        .filter(
          (skill) =>
            (typeof filters.active !== "boolean" ||
              skill.isActive === filters.active) &&
            (kinds.length === 0 || kinds.includes(skill.kind)) &&
            `${skill.code} ${skill.name}`
              .toLocaleLowerCase("tr")
              .includes(needle)
        );
      if (sort.field === "code")
        rows.sort((a, b) => (a.code < b.code ? -1 : 1));
      if (sort.direction === "desc") rows.reverse();
      return {
        rows: rows.slice(offset, offset + limit).map(rowOf),
        total: rows.length,
      };
    },
    get: (id) => {
      const skill = skills.get(id);
      return skill === null ? null : rowOf(skill);
    },
    save: ({ values, version }, previous) =>
      guarded(() => {
        const has = (field: string): boolean => Object.hasOwn(values, field);
        const code = textOf(values.code).trim();
        const fields = {
          // An empty code is made from a new skill's name, and leaves a saved one's as it is.
          ...(code === "" ? {} : { code }),
          ...(has("kind") ? { kind: values.kind as SkillKind } : {}),
          ...(has("document_required")
            ? { documentRequired: values.document_required === true }
            : {}),
          ...(has("validity_months")
            ? {
                validityMonths: (values.validity_months ?? null) as
                  number | null,
              }
            : {}),
          ...(has("active") ? { isActive: values.active !== false } : {}),
          ...(has("note") ? { note: textOf(values.note) } : {}),
        };
        return skills.save(
          previous === null
            ? { name: textOf(values.name), ...fields }
            : {
                id: previous.id,
                version: version as number,
                ...(has("name") ? { name: textOf(values.name) } : {}),
                ...fields,
              }
        ).id;
      }),
    remove,
    undoInsert: remove,
  } satisfies EmployeeRecord);
};

export { planningPlace, skillCodesOf, skillRecord, staffRecord };
export type {
  EmployeeRecord,
  EmployeeRecordQuery,
  EmployeeRecordRow,
  EmployeeRecordSave,
  EmployeeRecordVersion,
  SkillRecordOptions,
  StaffContactsPort,
  StaffPlace,
  StaffPlanningPort,
  StaffRecord,
  StaffRecordChange,
  StaffRecordExtra,
  StaffRecordOptions,
};
