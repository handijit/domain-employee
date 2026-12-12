import { uniqueKey, uuidV7From } from "@handijitcom/data";
import { sha256Hex } from "@handijitcom/data/sqlite";
import { sortKeyTr } from "@handijitcom/tr";
import { validateSkillInput } from "@handijitcom/domain-employee";
import type {
  Skill,
  SkillApi,
  SkillId,
  SkillKind,
  SkillSeed,
} from "@handijitcom/domain-employee";

import type { Context } from "./context";

/** A row of `employee_skill`. */
type SkillRow = {
  id: string;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  code: string;
  name: string;
  kind: SkillKind;
  document_required: number;
  validity_months: number | null;
  is_active: number;
  note: string;
};

const toSkill = (row: SkillRow): Skill => ({
  id: row.id as SkillId,
  version: row.version,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  code: row.code,
  name: row.name,
  kind: row.kind,
  documentRequired: row.document_required === 1,
  validityMonths: row.validity_months,
  isActive: row.is_active === 1,
  note: row.note,
});

const bytesOf = (hex: string): Uint8Array =>
  Uint8Array.from(hex.match(/../g) as string[], (pair) =>
    Number.parseInt(pair, 16)
  );

/**
 * The fixed id of a skill a list ensures (`skills.ensure`), by its code: the same in every file,
 * so two computers that each ensure `mekanik` hold one skill after they sync, not two the merge
 * renames apart. `uuidV7From(0, SHA-256("employee.skill|<code>"))`: the time field is 0, so an
 * ensured skill sorts before every skill a user made.
 */
const seedSkillId = (code: string): SkillId =>
  uuidV7From(0, bytesOf(sha256Hex(`employee.skill|${code}`))) as SkillId;

/** The skills part, and the lookups the other parts share. */
type SkillsPart = SkillApi & {
  /** Live skills by code. */
  byCodes: (codes: readonly string[]) => Map<string, Skill>;
};

const createSkills = (x: Context): SkillsPart => {
  const { stores } = x;

  const find = (id: string): SkillRow | undefined =>
    stores.skill.get(id) as SkillRow | undefined;

  const need = (id: string): SkillRow => find(id) ?? x.fail("skillNotFound");

  const byCode = (code: string): SkillRow | undefined =>
    x.get<SkillRow>(
      "SELECT * FROM employee_skill WHERE code_key = ? AND deleted_at IS NULL",
      uniqueKey(code)
    );

  const holders = (id: string): number =>
    (
      x.get<{ count: number }>(
        `SELECT COUNT(DISTINCT ss.staff_id) AS count FROM employee_staff_skill ss
          JOIN employee_staff s ON s.id = ss.staff_id
         WHERE ss.skill_id = ? AND ss.deleted_at IS NULL AND s.deleted_at IS NULL`,
        id
      ) as { count: number }
    ).count;

  const save: SkillApi["save"] = (input) => {
    const { value, fields } = validateSkillInput(input, x.texts);
    x.invalid(fields);
    return x.tx(() => {
      const current = value.id === null ? undefined : need(value.id);
      const code = value.code ?? (current as SkillRow).code;
      const taken = byCode(code);
      if (taken !== undefined && taken.id !== current?.id)
        x.fail("skillCodeTaken", { code });
      const name = (value.name ?? current?.name) as string;
      const values = {
        code,
        code_key: uniqueKey(code),
        name,
        name_sort: sortKeyTr(name),
        kind: value.kind ?? current?.kind ?? "skill",
        document_required:
          value.documentRequired ?? (current?.document_required ?? 0) === 1,
        validity_months:
          value.validityMonths === undefined
            ? (current?.validity_months ?? null)
            : value.validityMonths,
        is_active: value.isActive ?? (current?.is_active ?? 1) === 1,
        note: value.note ?? current?.note ?? "",
      };
      const row =
        current === undefined
          ? stores.skill.insert(values)
          : stores.skill.update(current.id, value.version as number, values);
      return toSkill(row as SkillRow);
    });
  };

  const get: SkillApi["get"] = (id) => {
    const row = typeof id === "string" ? find(id) : undefined;
    return row === undefined ? null : toSkill(row);
  };

  const list: SkillApi["list"] = ({ all = false } = {}) =>
    x
      .all<SkillRow>(
        `SELECT * FROM employee_skill WHERE deleted_at IS NULL ${all ? "" : "AND is_active = 1"}
          ORDER BY name_sort, code, id`
      )
      .map(toSkill);

  const ensure: SkillApi["ensure"] = (seeds) => {
    if (!Array.isArray(seeds))
      throw new TypeError("skills.ensure: expected an array of skills");
    return x.tx(() =>
      (seeds as readonly SkillSeed[]).map((seed) => {
        const { value, fields } = validateSkillInput(
          { ...seed, id: null },
          x.texts
        );
        x.invalid(fields);
        const code = value.code as string;
        const live = byCode(code);
        if (live !== undefined) return toSkill(live);
        // A removed ensured skill stays removed: the user took it out of the list.
        const id = seedSkillId(code);
        const removed = stores.skill.get(id, { deleted: true }) as
          SkillRow | undefined;
        if (removed !== undefined) return toSkill(removed);
        const name = value.name as string;
        return toSkill(
          stores.skill.insert({
            id,
            code,
            code_key: uniqueKey(code),
            name,
            name_sort: sortKeyTr(name),
            kind: value.kind ?? "skill",
            document_required: value.documentRequired ?? false,
            validity_months: value.validityMonths ?? null,
            is_active: true,
            note: "",
          }) as SkillRow
        );
      })
    );
  };

  const remove: SkillApi["remove"] = (id, version) => {
    x.tx(() => {
      const row = need(id);
      const count = holders(row.id);
      if (count > 0) x.fail("skillInUse", { name: row.name, count });
      stores.skill.remove(row.id, version);
    });
  };

  const byCodes: SkillsPart["byCodes"] = (codes) => {
    const found = new Map<string, Skill>();
    for (const code of codes) {
      const row = byCode(code);
      if (row !== undefined) found.set(code, toSkill(row));
    }
    return found;
  };

  return { save, get, list, ensure, remove, byCodes };
};

export { createSkills, seedSkillId };
export type { SkillsPart };
