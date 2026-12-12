import { isCalendarDate, isId } from "@handijitcom/data";
import { compareTr } from "@handijitcom/tr";
import { holdsSkill, LIMITS, validityOf } from "@handijitcom/domain-employee";
import type {
  QualificationApi,
  SkillId,
  SkillKind,
  StaffId,
  StaffSkillId,
  ValidityRow,
} from "@handijitcom/domain-employee";

import type { Context } from "./context";

/** A live staff skill with its skill and staff member, as the validity reads it. */
type SkillHolding = {
  id: string;
  staff_id: string;
  staff_name: string;
  skill_id: string;
  code: string;
  name: string;
  kind: SkillKind;
  document_required: number;
  valid_from: string | null;
  valid_until: string | null;
  document_id: string | null;
};

const HOLDINGS = `
  SELECT ss.id, ss.staff_id, s.name AS staff_name, ss.skill_id, k.code, k.name, k.kind,
         k.document_required, ss.valid_from, ss.valid_until, ss.document_id
    FROM employee_staff_skill ss
    JOIN employee_staff s ON s.id = ss.staff_id
    JOIN employee_skill k ON k.id = ss.skill_id
   WHERE ss.deleted_at IS NULL AND s.deleted_at IS NULL AND k.deleted_at IS NULL`;

/** The qualifications part, and the check the staff list filters with. */
type QualificationsPart = QualificationApi & {
  /** The staff members (of `staffIds`) who hold every one of `codes` on `on`. */
  holders: (
    staffIds: readonly string[],
    codes: readonly string[],
    on: string
  ) => Set<string>;
};

const createQualifications = (x: Context): QualificationsPart => {
  const documents = x.options.documents;

  /** A holding's validity on `on`, its document read through the port when one is bound. */
  const rowOf = (
    holding: SkillHolding,
    on: string,
    within: number
  ): ValidityRow => {
    let document: { expiresOn: string | null; removed: boolean } | undefined;
    if (documents !== undefined && holding.document_id !== null) {
      const found = documents.getDocument(holding.document_id);
      document =
        found === null || found.deletedAt !== null
          ? { expiresOn: null, removed: true }
          : { expiresOn: found.expiresOn, removed: false };
    }
    const result = validityOf(
      {
        validFrom: holding.valid_from,
        validUntil: holding.valid_until,
        documentRequired: holding.document_required === 1,
        documentId: holding.document_id,
        document,
      },
      on,
      within
    );
    return {
      staffId: holding.staff_id as StaffId,
      staffName: holding.staff_name,
      staffSkillId: holding.id as StaffSkillId,
      skillId: holding.skill_id as SkillId,
      code: holding.code,
      name: holding.name,
      kind: holding.kind,
      status: result.status,
      validFrom: holding.valid_from,
      validUntil: result.validUntil,
      daysLeft: result.daysLeft,
      documentId: holding.document_id,
    };
  };

  const dayOf = (on: unknown, caller: string): string => {
    if (on === undefined) return x.today();
    if (typeof on !== "string" || !isCalendarDate(on))
      throw new TypeError(`${caller}: on must be a calendar day YYYY-MM-DD`);
    return on;
  };

  const validity: QualificationApi["validity"] = (query = {}) => {
    const on = dayOf(query.on, "qualifications.validity");
    const within = query.withinDays ?? 30;
    if (
      !Number.isSafeInteger(within) ||
      within < 0 ||
      within > LIMITS.withinDays
    )
      throw new TypeError(
        `qualifications.validity: withinDays must be a whole number from 0 to ${String(LIMITS.withinDays)}`
      );
    if (
      query.staffId !== undefined &&
      (typeof query.staffId !== "string" || !isId(query.staffId))
    )
      throw new TypeError(
        "qualifications.validity: staffId must be a staff id"
      );
    const holdings =
      query.staffId === undefined
        ? x.all<SkillHolding>(
            `${HOLDINGS} AND s.status <> 'left'
               AND (k.kind = 'qualification' OR k.document_required = 1 OR ss.valid_until IS NOT NULL)`
          )
        : x.all<SkillHolding>(
            `${HOLDINGS} AND s.id = ?
               AND (k.kind = 'qualification' OR k.document_required = 1 OR ss.valid_until IS NOT NULL)`,
            query.staffId
          );
    return holdings
      .map((holding) => rowOf(holding, on, within))
      .filter((row) => query.problemsOnly !== true || row.status !== "valid")
      .sort(
        (a, b) =>
          (a.validUntil ?? "9999").localeCompare(b.validUntil ?? "9999") ||
          compareTr(a.staffName, b.staffName) ||
          compareTr(a.name, b.name) ||
          compareTr(a.staffSkillId, b.staffSkillId)
      );
  };

  const holders: QualificationsPart["holders"] = (staffIds, codes, on) => {
    const wanted = new Set(codes);
    const held = new Map<string, Set<string>>();
    if (staffIds.length === 0 || wanted.size === 0) return new Set(staffIds);
    const asked = new Set(staffIds);
    for (const holding of x.all<SkillHolding>(HOLDINGS)) {
      if (!asked.has(holding.staff_id) || !wanted.has(holding.code)) continue;
      if (!holdsSkill(rowOf(holding, on, 0).status)) continue;
      const set = held.get(holding.staff_id) ?? new Set<string>();
      set.add(holding.code);
      held.set(holding.staff_id, set);
    }
    return new Set(
      staffIds.filter((id) => (held.get(id)?.size ?? 0) === wanted.size)
    );
  };

  const holds: QualificationApi["holds"] = (staffId, codes, on) => {
    if (typeof staffId !== "string" || !isId(staffId))
      throw new TypeError("qualifications.holds: staffId must be a staff id");
    if (!Array.isArray(codes) || codes.some((code) => typeof code !== "string"))
      throw new TypeError(
        "qualifications.holds: codes must be an array of skill codes"
      );
    return holders([staffId], codes, dayOf(on, "qualifications.holds")).has(
      staffId
    );
  };

  return { validity, holds, holders };
};

export { createQualifications };
export type { QualificationsPart };
