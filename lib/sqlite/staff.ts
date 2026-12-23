import { fillText } from "@handijitcom/app-kit";
import { isCalendarDate, isId, uniqueKey } from "@handijitcom/data";
import { searchClause } from "@handijitcom/engine-kit/sqlite";
import type { ContactId } from "@handijitcom/domain-party";
import { compareTr, sortKeyTr } from "@handijitcom/tr";
import {
  addMonths,
  EMPLOYMENT_TYPES,
  isPlannable,
  LIMITS,
  staffLabel,
  STAFF_STATUSES,
  validateStaffInput,
} from "@handijitcom/domain-employee";
import type {
  CheckedStaffSkill,
  DepartmentId,
  EmploymentType,
  FieldErrors,
  Skill,
  SkillId,
  SkillKind,
  Staff,
  StaffApi,
  StaffId,
  StaffResolution,
  StaffRow,
  StaffSkill,
  StaffSkillId,
  StaffSort,
  StaffStatus,
} from "@handijitcom/domain-employee";

import { STAFF_SEARCH } from "./context";
import type { Context } from "./context";
import type { DepartmentsPart } from "./departments";
import type { QualificationsPart } from "./qualifications";
import type { SkillsPart } from "./skills";

/** A row of `employee_staff`. */
type Row = {
  id: string;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  contact_id: string;
  name: string;
  code: string | null;
  title: string;
  department_id: string | null;
  status: StaffStatus;
  employment_type: EmploymentType;
  hired_on: string | null;
  left_on: string | null;
  user_id: string | null;
  color: string | null;
  note: string;
  parts_changes: number;
};

/** A row of `employee_staff_skill` with its skill. */
type SkillRow = {
  id: string;
  version: number;
  created_at: string;
  updated_at: string;
  staff_id: string;
  skill_id: string;
  code: string;
  name: string;
  kind: SkillKind;
  level: number | null;
  valid_from: string | null;
  valid_until: string | null;
  document_id: string | null;
  note: string;
};

const toBase = (row: Row): Omit<Staff, "skills"> => ({
  id: row.id as StaffId,
  version: row.version,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  contactId: row.contact_id,
  name: row.name,
  code: row.code,
  title: row.title,
  departmentId: row.department_id as DepartmentId | null,
  status: row.status,
  employmentType: row.employment_type,
  hiredOn: row.hired_on,
  leftOn: row.left_on,
  userId: row.user_id,
  color: row.color,
  note: row.note,
});

const toStaffSkill = (row: SkillRow): StaffSkill => ({
  id: row.id as StaffSkillId,
  version: row.version,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  skillId: row.skill_id as SkillId,
  code: row.code,
  name: row.name,
  kind: row.kind,
  level: row.level,
  validFrom: row.valid_from,
  validUntil: row.valid_until,
  documentId: row.document_id,
  note: row.note,
});

const SKILLS_OF = `
  SELECT ss.id, ss.version, ss.created_at, ss.updated_at, ss.staff_id, ss.skill_id,
         k.code, k.name, k.kind, ss.level, ss.valid_from, ss.valid_until, ss.document_id, ss.note
    FROM employee_staff_skill ss
    JOIN employee_skill k ON k.id = ss.skill_id
   WHERE ss.deleted_at IS NULL`;

/** A card's skills in Turkish alphabetical order of their names. */
const BY_SKILL_NAME = "ORDER BY k.name_sort, k.code, ss.id";

/** What a card is sorted by; null has no value and goes last either way. */
const SORT_VALUE: Readonly<Record<StaffSort, (row: Row) => string | null>> = {
  name: (row) => row.name,
  title: (row) => (row.title === "" ? null : row.title),
  hiredOn: (row) => row.hired_on,
  leftOn: (row) => row.left_on,
  status: (row) => String(STAFF_STATUSES.indexOf(row.status)),
};

/** Rows read in the order of their names, in the order asked (the sort keeps ties as they are). */
const sortRows = (
  rows: Row[],
  sort: StaffSort,
  isDescending: boolean
): Row[] => {
  const valueOf = SORT_VALUE[sort];
  const sign = isDescending ? -1 : 1;
  return rows.sort((a, b) => {
    const [first, second] = [valueOf(a), valueOf(b)];
    if (first === null || second === null)
      return Number(first === null) - Number(second === null);
    return sign * compareTr(first, second);
  });
};

/** The staff part, and the lookup the other parts share. */
type StaffPart = StaffApi & {
  /** A live card, or the refusal. */
  need: (id: string) => Staff;
};

const createStaff = (
  x: Context,
  skills: SkillsPart,
  departments: DepartmentsPart,
  qualifications: QualificationsPart
): StaffPart => {
  const { stores, texts } = x;
  const contacts = x.options.contacts;
  const documents = x.options.documents;

  const find = (id: string, deleted = false): Row | undefined =>
    stores.staff.get(id, { deleted }) as Row | undefined;
  const needRow = (id: string): Row => find(id) ?? x.fail("staffNotFound");

  const skillRows = (staffId: string): SkillRow[] =>
    x.all<SkillRow>(
      `${SKILLS_OF} AND ss.staff_id = ? ${BY_SKILL_NAME}`,
      staffId
    );

  const toStaff = (row: Row): Staff => ({
    ...toBase(row),
    skills: skillRows(row.id).map(toStaffSkill),
  });

  const liveBy = (
    column: "contact_id" | "user_id",
    value: string
  ): Row | undefined =>
    x.get<Row>(
      `SELECT * FROM employee_staff WHERE ${column} = ? AND deleted_at IS NULL ORDER BY created_at, id LIMIT 1`,
      value
    );

  const codeTaken = (code: string | null, id: string | null): void => {
    if (code === null) return;
    const taken = x.get<{ id: string }>(
      "SELECT id FROM employee_staff WHERE code_key = ? AND deleted_at IS NULL",
      uniqueKey(code)
    );
    if (taken !== undefined && taken.id !== id)
      x.fail("staffCodeTaken", { code });
  };

  const contactTaken = (
    contactId: string,
    id: string | null,
    name: string
  ): void => {
    const other = liveBy("contact_id", contactId);
    if (other !== undefined && other.id !== id)
      x.fail("contactHasStaff", { name });
  };

  const userTaken = (userId: string | null, id: string): void => {
    if (userId === null) return;
    const other = liveBy("user_id", userId);
    if (other !== undefined && other.id !== id)
      x.fail("userTaken", { name: other.name });
  };

  /** The skill rows a form's set makes: unknown codes and unknown documents are field errors. */
  const checkSkills = (
    entries: readonly CheckedStaffSkill[],
    fields: FieldErrors
  ): Map<string, Skill> => {
    const known = skills.byCodes(entries.map((entry) => entry.code));
    const unknown = entries
      .map((entry) => entry.code)
      .filter((code) => !known.has(code));
    if (unknown.length > 0)
      fields.skills = fillText(texts.fields.unknownSkills, {
        codes: unknown.join(", "),
      });
    if (documents !== undefined)
      entries.forEach((entry, index) => {
        if (typeof entry.documentId !== "string") return;
        const document = documents.getDocument(entry.documentId);
        if (document === null || document.deletedAt !== null)
          fields[`skills.${String(index)}.documentId`] =
            texts.fields.documentUnknown;
      });
    return known;
  };

  /**
   * Writes a card's skill set: the ones left out are removed, the others added or changed.
   * Answers whether any row changed.
   */
  const writeSkills = (
    staffId: string,
    entries: readonly CheckedStaffSkill[],
    known: Map<string, Skill>
  ): boolean => {
    let changed = false;
    const saved = new Map(
      x
        .all<SkillRow>(`${SKILLS_OF} AND ss.staff_id = ?`, staffId)
        .map((row) => [row.skill_id, row])
    );
    const kept = new Set<string>();
    entries.forEach((entry, index) => {
      const skill = known.get(entry.code) as Skill;
      kept.add(skill.id);
      const current = saved.get(skill.id);
      const validFrom =
        entry.validFrom === undefined
          ? (current?.valid_from ?? null)
          : entry.validFrom;
      // A new skill, or a renewal (its start moved), takes the skill's length from its start;
      // otherwise the saved end stays.
      const renewed =
        current === undefined ||
        (validFrom !== null && validFrom !== current.valid_from);
      const validUntil =
        entry.validUntil !== undefined
          ? entry.validUntil
          : !renewed || skill.validityMonths === null
            ? (current?.valid_until ?? null)
            : addMonths(validFrom ?? x.today(), skill.validityMonths);
      if (validFrom !== null && validUntil !== null && validUntil < validFrom)
        x.fail(
          "invalid",
          {},
          {
            [`skills.${String(index)}.validUntil`]:
              texts.fields.untilBeforeFrom,
          }
        );
      const values = {
        level:
          entry.level === undefined ? (current?.level ?? null) : entry.level,
        valid_from: validFrom,
        valid_until: validUntil,
        document_id:
          entry.documentId === undefined
            ? (current?.document_id ?? null)
            : entry.documentId,
        note: entry.note ?? current?.note ?? "",
      };
      if (current === undefined) {
        stores.staffSkill.insert({
          staff_id: staffId,
          skill_id: skill.id,
          ...values,
        });
        changed = true;
      } else if (
        stores.staffSkill.update(current.id, current.version, values)
          .version !== current.version
      )
        changed = true;
    });
    for (const [skillId, row] of saved)
      if (!kept.has(skillId)) {
        stores.staffSkill.remove(row.id, row.version);
        changed = true;
      }
    return changed;
  };

  /**
   * Moves a card's version when only its skills changed: the card is what a form locks
   * (ORTAK §3), so a second form that read the card before is refused, not merged over.
   */
  const touch = (row: Row): Row =>
    stores.staff.update(row.id, row.version, {
      parts_changes: row.parts_changes + 1,
    }) as Row;

  const save: StaffApi["save"] = (input) => {
    const { value, fields } = validateStaffInput(input, texts);
    const known =
      value.skills === undefined
        ? new Map<string, Skill>()
        : checkSkills(value.skills, fields);
    if (
      typeof value.departmentId === "string" &&
      departments.get(value.departmentId) === null
    )
      fields.departmentId = texts.fields.departmentUnknown;
    x.invalid(fields);
    return x.tx(() => {
      const current = value.id === null ? undefined : needRow(value.id);
      const contactId = value.contactId ?? (current as Row).contact_id;
      const contact = contacts.get(contactId as ContactId);
      if (contact === null)
        x.fail(
          "contactUnknown",
          {},
          { contactId: texts.errors.contactUnknown }
        );
      contactTaken(contactId, current?.id ?? null, contact.name);
      const code =
        value.code === undefined ? (current?.code ?? null) : value.code;
      codeTaken(code, current?.id ?? null);
      const merged = {
        status: value.status ?? current?.status ?? "active",
        hired_on:
          value.hiredOn === undefined
            ? (current?.hired_on ?? null)
            : value.hiredOn,
        left_on:
          value.leftOn === undefined
            ? (current?.left_on ?? null)
            : value.leftOn,
      };
      const dates: FieldErrors = {};
      if (merged.status === "left" && merged.left_on === null)
        dates.leftOn = texts.fields.leftNeedsDay;
      else if (
        merged.left_on !== null &&
        merged.hired_on !== null &&
        merged.left_on < merged.hired_on
      )
        dates.leftOn = texts.fields.leftBeforeHired;
      x.invalid(dates);
      const values = {
        contact_id: contactId,
        name: contact.name,
        name_sort: sortKeyTr(contact.name),
        code,
        code_key: code === null ? null : uniqueKey(code),
        title: value.title ?? current?.title ?? "",
        department_id:
          value.departmentId === undefined
            ? (current?.department_id ?? null)
            : value.departmentId,
        ...merged,
        employment_type:
          value.employmentType ?? current?.employment_type ?? "employee",
        color:
          value.color === undefined ? (current?.color ?? null) : value.color,
        note: value.note ?? current?.note ?? "",
      };
      let row = (
        current === undefined
          ? stores.staff.insert(values)
          : stores.staff.update(current.id, value.version as number, values)
      ) as Row;
      const skillsChanged =
        value.skills !== undefined && writeSkills(row.id, value.skills, known);
      if (
        skillsChanged &&
        current !== undefined &&
        row.version === current.version
      )
        row = touch(row);
      const staff = toStaff(row);
      x.emit({
        type: "employee.staff.saved",
        staff,
        created: current === undefined,
      });
      return staff;
    });
  };

  const get: StaffApi["get"] = (id, { deleted = false } = {}) => {
    if (typeof id !== "string" || !isId(id)) return null;
    const row = find(id, deleted);
    return row === undefined ? null : toStaff(row);
  };

  const list: StaffApi["list"] = (query = {}) => {
    const where = ["s.deleted_at IS NULL"];
    const params: (string | number)[] = [];
    const status = query.status ?? "active";
    if (status !== "all") {
      const wanted = typeof status === "string" ? [status] : status;
      if (
        !Array.isArray(wanted) ||
        wanted.some(
          (one) => !(STAFF_STATUSES as readonly string[]).includes(one)
        )
      )
        throw new TypeError(
          "staff.list: status must be a staff status, several or all"
        );
      where.push(`s.status IN (${wanted.map(() => "?").join(", ")})`);
      params.push(...(wanted as string[]));
    }
    if (query.employmentType !== undefined) {
      if (
        !(EMPLOYMENT_TYPES as readonly string[]).includes(query.employmentType)
      )
        throw new TypeError(
          "staff.list: employmentType must be an employment type"
        );
      where.push("s.employment_type = ?");
      params.push(query.employmentType);
    }
    if (query.departmentId !== undefined) {
      if (typeof query.departmentId !== "string" || !isId(query.departmentId))
        throw new TypeError("staff.list: departmentId must be a unit id");
      const units = departments.withDescendants(query.departmentId);
      where.push(`s.department_id IN (${units.map(() => "?").join(", ")})`);
      params.push(...units);
    }
    if (query.teamId !== undefined) {
      if (typeof query.teamId !== "string" || !isId(query.teamId))
        throw new TypeError("staff.list: teamId must be a team id");
      where.push(
        "EXISTS (SELECT 1 FROM employee_team_member m WHERE m.staff_id = s.id AND m.team_id = ? AND m.deleted_at IS NULL)"
      );
      params.push(query.teamId);
    }
    if (query.anySkill !== undefined) {
      if (
        !Array.isArray(query.anySkill) ||
        query.anySkill.some((skill) => typeof skill !== "string")
      )
        throw new TypeError(
          "staff.list: anySkill must be an array of skill ids"
        );
      where.push(
        `EXISTS (SELECT 1 FROM employee_staff_skill h WHERE h.staff_id = s.id
           AND h.skill_id IN (${query.anySkill.map(() => "?").join(", ")}) AND h.deleted_at IS NULL)`
      );
      params.push(...(query.anySkill as string[]));
    }
    const { sort = "name", direction = "asc" } = query;
    if (!Object.hasOwn(SORT_VALUE, sort))
      throw new TypeError("staff.list: sort must be one of the staff sorts");
    if (query.search !== undefined && typeof query.search !== "string")
      throw new TypeError("staff.list: search must be a string");
    const search = searchClause(STAFF_SEARCH, query.search ?? "");
    if (search.sql !== "") where.push(search.sql);
    params.push(...(search.params as string[]));
    let rows = x.all<Row>(
      `SELECT s.* FROM employee_staff s WHERE ${where.join(" AND ")} ORDER BY s.name_sort, s.id`,
      ...params
    );
    if (query.skills !== undefined) {
      if (
        !Array.isArray(query.skills) ||
        query.skills.some((code) => typeof code !== "string")
      )
        throw new TypeError(
          "staff.list: skills must be an array of skill codes"
        );
      if (
        query.validOn !== undefined &&
        (typeof query.validOn !== "string" || !isCalendarDate(query.validOn))
      )
        throw new TypeError(
          "staff.list: validOn must be a calendar day YYYY-MM-DD"
        );
      const holding = qualifications.holders(
        rows.map((row) => row.id),
        query.skills,
        query.validOn ?? x.today()
      );
      rows = rows.filter((row) => holding.has(row.id));
    }
    rows = sortRows(rows, sort, direction === "desc");
    const { offset, limit } = x.page(query);
    const pageRows = rows.slice(offset, offset + limit);
    const codes = new Map<string, string[]>();
    if (pageRows.length > 0)
      for (const row of x.all<SkillRow>(
        `${SKILLS_OF} AND ss.staff_id IN (${pageRows.map(() => "?").join(", ")}) ${BY_SKILL_NAME}`,
        ...pageRows.map((page) => page.id)
      ))
        codes.set(row.staff_id, [...(codes.get(row.staff_id) ?? []), row.code]);
    return {
      rows: pageRows.map((row): StaffRow => ({
        ...toBase(row),
        skills: codes.get(row.id) ?? [],
      })),
      total: rows.length,
    };
  };

  const byContact: StaffApi["byContact"] = (contactId) => {
    if (typeof contactId !== "string" || !isId(contactId)) return null;
    const row = liveBy("contact_id", contactId);
    return row === undefined ? null : toStaff(row);
  };

  const byUser: StaffApi["byUser"] = (userId) => {
    if (typeof userId !== "string" || userId === "") return null;
    const row = liveBy("user_id", userId);
    return row === undefined ? null : toStaff(row);
  };

  const linkUser: StaffApi["linkUser"] = (id, version, userId) => {
    if (userId !== null && (typeof userId !== "string" || !isId(userId)))
      x.fail("invalid", {}, { userId: texts.fields.invalidId });
    return x.tx(() => {
      const row = needRow(id);
      if (
        userId !== null &&
        x.options.users !== undefined &&
        x.options.users.get(userId) === null
      )
        x.fail("userUnknown", {}, { userId: texts.errors.userUnknown });
      userTaken(userId, row.id);
      const updated = stores.staff.update(row.id, version, {
        user_id: userId,
      }) as Row;
      x.emit({
        type: "employee.staff.user_linked",
        staffId: row.id as StaffId,
        userId,
        previousUserId: row.user_id,
      });
      return toStaff(updated);
    });
  };

  const refreshName: StaffApi["refreshName"] = (contactId) =>
    x.tx(() => {
      if (typeof contactId !== "string" || !isId(contactId)) return null;
      const row = liveBy("contact_id", contactId);
      if (row === undefined) return null;
      const contact = contacts.get(contactId as ContactId);
      if (contact === null || contact.name === row.name) return toStaff(row);
      const updated = stores.staff.update(row.id, row.version, {
        name: contact.name,
        name_sort: sortKeyTr(contact.name),
      }) as Row;
      const staff = toStaff(updated);
      x.emit({ type: "employee.staff.saved", staff, created: false });
      return staff;
    });

  const remove: StaffApi["remove"] = (id, version) => {
    x.tx(() => {
      const row = needRow(id);
      stores.staff.remove(row.id, version);
      x.emit({ type: "employee.staff.removed", staffId: row.id as StaffId });
    });
  };

  const restore: StaffApi["restore"] = (id, version) =>
    x.tx(() => {
      const row = find(id, true);
      if (row === undefined) x.fail("staffNotFound");
      // A card made since for the same contact, number or user keeps it.
      contactTaken(row.contact_id, row.id, row.name);
      codeTaken(row.code, row.id);
      userTaken(row.user_id, row.id);
      const restored = toStaff(stores.staff.restore(row.id, version) as Row);
      x.emit({ type: "employee.staff.restored", staff: restored });
      return restored;
    });

  const titles: StaffApi["titles"] = () =>
    x
      .all<{ title: string }>(
        "SELECT DISTINCT title FROM employee_staff WHERE deleted_at IS NULL AND title <> ''"
      )
      .map((row) => row.title)
      .sort(compareTr);

  const resolve: StaffApi["resolve"] = (ids) => {
    if (!Array.isArray(ids))
      throw new TypeError("staff.resolve: expected an array of ids");
    if (ids.length > LIMITS.resolve)
      throw new TypeError(
        `staff.resolve: at most ${String(LIMITS.resolve)} ids`
      );
    const seen = new Set<string>();
    const resolved: StaffResolution[] = [];
    for (const id of ids) {
      if (typeof id !== "string" || !isId(id) || seen.has(id)) continue;
      seen.add(id);
      const row = find(id, true);
      if (row === undefined) continue;
      resolved.push({
        type: "employee.staff",
        id: row.id as StaffId,
        label: staffLabel(row.name, row.title),
        name: row.name,
        title: row.title,
        active: isPlannable(row.status) && row.deleted_at === null,
        status: row.status,
        skills: skillRows(row.id).map((skill) => skill.code),
        userId: row.user_id,
        color: row.color,
        deleted: row.deleted_at !== null,
      });
    }
    return resolved;
  };

  return {
    save,
    get,
    list,
    byContact,
    byUser,
    linkUser,
    refreshName,
    remove,
    restore,
    titles,
    resolve,
    need: (id) => toStaff(needRow(id)),
  };
};

export { createStaff };
export type { StaffPart };
