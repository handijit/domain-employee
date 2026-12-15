import { fillText } from "@handijitcom/app-kit";
import { isCalendarDate, isId } from "@handijitcom/data";
import { slugify } from "@handijitcom/tr";

import type {
  DepartmentInput,
  EmploymentType,
  ExpenseType,
  LedgerEntryChange,
  LedgerEntryInput,
  LedgerKind,
  PaymentMethod,
  SalaryInput,
  SkillInput,
  SkillKind,
  SkillSeed,
  StaffInput,
  StaffSkillInput,
  StaffStatus,
  TeamMemberInput,
  UnitKind,
} from "../types/model";
import {
  COLOR_PATTERN,
  EMPLOYMENT_TYPES,
  EXPENSE_TYPE_KINDS,
  EXPENSE_TYPES,
  LEDGER_KINDS,
  LIMITS,
  MONTH_PATTERN,
  PAYMENT_METHOD_KINDS,
  PAYMENT_METHODS,
  SKILL_CODE_PATTERN,
  SKILL_KINDS,
  SKILL_LEVELS,
  STAFF_STATUSES,
  UNIT_KINDS,
} from "./constants";
import type { FieldErrors } from "./errors";
import type { EmployeeTexts } from "./texts";

// The checks of every input, as field errors in the user's words: a form shows them under its
// fields and the service refuses with them (`INVALID`). Pure: no database, no clock. A
// field left out is `undefined` in the result: a new record takes its default, a saved one
// keeps its value. An input that is not an object at all is a programmer's mistake
// (`TypeError`).

const isText = (value: unknown): value is string => typeof value === "string";
const blank = (value: unknown): boolean =>
  value === null || (isText(value) && value.trim() === "");

/** Throws `TypeError` unless the input is an object. */
const assertObject = (value: unknown, caller: string): void => {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new TypeError(`${caller}: expected an object`);
};

/** The field errors of one form and the readers that fill them. */
const createForm = (texts: EmployeeTexts) => {
  const t = texts.fields;
  const fields: FieldErrors = {};
  const set = (field: string, message: string | undefined): void => {
    if (message !== undefined && fields[field] === undefined)
      fields[field] = message;
  };
  const tooLong = (max: number): string => fillText(t.tooLong, { max });

  /** A text: trimmed; `required` refuses blank; `undefined` when left out. */
  const text = (
    field: string,
    value: unknown,
    max: number,
    required = false
  ): string | undefined => {
    if (value === undefined) {
      if (required) set(field, t.required);
      return undefined;
    }
    if (value !== null && !isText(value)) {
      set(field, t.required);
      return undefined;
    }
    const trimmed = (value ?? "").trim();
    if (required && trimmed === "") set(field, t.required);
    else if (trimmed.length > max) set(field, tooLong(max));
    return trimmed;
  };

  /** A text that may be null: blank is null. */
  const nullableText = (
    field: string,
    value: unknown,
    max: number
  ): string | null | undefined => {
    const read = text(field, value, max);
    return read === undefined ? undefined : read === "" ? null : read;
  };

  /** A calendar day `YYYY-MM-DD`, or null (blank). */
  const day = (field: string, value: unknown): string | null | undefined => {
    if (value === undefined) return undefined;
    if (blank(value)) return null;
    if (isText(value) && isCalendarDate(value.trim())) return value.trim();
    set(field, t.invalidDay);
    return undefined;
  };

  /** A record id (UUIDv7), or null (blank). */
  const id = (field: string, value: unknown): string | null | undefined => {
    if (value === undefined) return undefined;
    if (blank(value)) return null;
    if (isText(value) && isId(value.trim())) return value.trim();
    set(field, t.invalidId);
    return undefined;
  };

  /** A required record id. */
  const requiredId = (field: string, value: unknown): string | undefined => {
    if (value === undefined || blank(value)) {
      set(field, t.required);
      return undefined;
    }
    return id(field, value) ?? undefined;
  };

  /** One of `options`. */
  const choice = <T extends string>(
    field: string,
    value: unknown,
    options: readonly T[]
  ): T | undefined => {
    if (value === undefined) return undefined;
    if (isText(value) && (options as readonly string[]).includes(value))
      return value as T;
    set(field, t.invalidChoice);
    return undefined;
  };

  /** A boolean. */
  const bool = (field: string, value: unknown): boolean | undefined => {
    if (value === undefined) return undefined;
    if (typeof value === "boolean") return value;
    set(field, t.invalidChoice);
    return undefined;
  };

  /** A whole number between `min` and `max`, or null when `nullable`. */
  const int = (
    field: string,
    value: unknown,
    min: number,
    max: number,
    message: string,
    nullable = true
  ): number | null | undefined => {
    if (value === undefined) return undefined;
    if (value === null && nullable) return null;
    if (Number.isSafeInteger(value) && (value as number) >= min)
      if ((value as number) <= max) return value as number;
    set(field, message);
    return undefined;
  };

  /** A required calendar day. */
  const requiredDay = (field: string, value: unknown): string | undefined => {
    if (value === undefined || blank(value)) {
      set(field, t.required);
      return undefined;
    }
    return day(field, value) ?? undefined;
  };

  /** A month `YYYY-MM`; `required` refuses it left out or blank. */
  const month = (
    field: string,
    value: unknown,
    required = false
  ): string | undefined => {
    if (value === undefined || blank(value)) {
      if (required) set(field, t.required);
      return undefined;
    }
    if (isText(value) && MONTH_PATTERN.test(value.trim())) return value.trim();
    set(field, t.invalidMonth);
    return undefined;
  };

  /**
   * An amount in kuruş: a whole number from `min` to `LIMITS.amount`, or with `min` `"signed"`
   * one from `-LIMITS.amount` to `LIMITS.amount` other than 0 (an adjustment); `message` when
   * it is not.
   */
  const money = (
    field: string,
    value: unknown,
    min: 0 | 1 | "signed",
    message: string,
    required = false
  ): number | undefined => {
    if (value === undefined) {
      if (required) set(field, t.required);
      return undefined;
    }
    const lowest = min === "signed" ? -LIMITS.amount : min;
    if (
      Number.isSafeInteger(value) &&
      (value as number) >= lowest &&
      (value as number) <= LIMITS.amount &&
      (min !== "signed" || value !== 0)
    )
      return value as number;
    set(field, message);
    return undefined;
  };

  /** An id with the version the caller read: both, or neither (a new record). */
  const target = (
    input: { id?: unknown; version?: unknown },
    caller: string
  ): { id: string | null; version: number | null } => {
    // A bad id is a field error and the form stays a new record's, so nothing is written.
    const given = id("id", input.id);
    if (given === undefined || given === null)
      return { id: null, version: null };
    if (!Number.isSafeInteger(input.version) || (input.version as number) < 1)
      throw new TypeError(
        `${caller}: version must be the saved version (a whole number from 1) with id`
      );
    return { id: given, version: input.version as number };
  };

  return {
    fields,
    set,
    text,
    nullableText,
    day,
    requiredDay,
    month,
    money,
    id,
    requiredId,
    choice,
    bool,
    int,
    target,
  };
};

/** A skill's code from its name, `@handijitcom/tr`'s slug: `Klima montajı` → `klima-montaji`. */
const skillCodeOf = (name: string): string =>
  slugify(name).slice(0, LIMITS.code).replace(/-+$/g, "");

// ---------------------------------------------------------------------------------- results ---

/** A staff member's skill as checked; `undefined` is a detail left out (a bare code). */
type CheckedStaffSkill = {
  code: string;
  level: number | null | undefined;
  validFrom: string | null | undefined;
  /** Left out on a new row: the skill's default end applies. */
  validUntil: string | null | undefined;
  documentId: string | null | undefined;
  note: string | undefined;
};

/** A staff card as checked; `undefined` is a field left out. */
type CheckedStaff = {
  id: string | null;
  version: number | null;
  contactId: string | undefined;
  code: string | null | undefined;
  title: string | undefined;
  departmentId: string | null | undefined;
  status: StaffStatus | undefined;
  employmentType: EmploymentType | undefined;
  hiredOn: string | null | undefined;
  leftOn: string | null | undefined;
  color: string | null | undefined;
  note: string | undefined;
  skills: CheckedStaffSkill[] | undefined;
};

/** A unit as checked. */
type CheckedDepartment = {
  id: string | null;
  version: number | null;
  parentId: string | null | undefined;
  kind: UnitKind | undefined;
  code: string | null | undefined;
  name: string | undefined;
  costCenter: string | null | undefined;
  isActive: boolean | undefined;
  note: string | undefined;
};

/** A skill as checked. */
type CheckedSkill = {
  id: string | null;
  version: number | null;
  code: string | undefined;
  name: string | undefined;
  kind: SkillKind | undefined;
  documentRequired: boolean | undefined;
  validityMonths: number | null | undefined;
  isActive: boolean | undefined;
  note: string | undefined;
};

type Checked<T> = { value: T; fields: FieldErrors };

// --------------------------------------------------------------------------------- checkers ---

const checkStaffSkills = (
  form: ReturnType<typeof createForm>,
  value: unknown,
  texts: EmployeeTexts
): CheckedStaffSkill[] | undefined => {
  if (value === undefined) return undefined;
  const t = texts.fields;
  if (!Array.isArray(value)) {
    form.set("skills", t.invalidChoice);
    return undefined;
  }
  if (value.length > LIMITS.skillsPerStaff) {
    form.set(
      "skills",
      fillText(t.tooManySkills, { max: LIMITS.skillsPerStaff })
    );
    return undefined;
  }
  const skills: CheckedStaffSkill[] = [];
  const seen = new Set<string>();
  const twice = new Set<string>();
  (value as readonly StaffSkillInput[]).forEach((entry, index) => {
    const at = `skills.${String(index)}`;
    const item: Exclude<StaffSkillInput, string> | null = isText(entry)
      ? { code: entry }
      : typeof entry === "object" && entry !== null && !Array.isArray(entry)
        ? entry
        : null;
    if (
      item === null ||
      !isText(item.code) ||
      !SKILL_CODE_PATTERN.test(item.code.trim())
    ) {
      form.set(at, t.invalidSkillCode);
      form.set("skills", t.invalidSkillCode);
      return;
    }
    const code = item.code.trim();
    if (seen.has(code)) twice.add(code);
    seen.add(code);
    const level = form.int(
      `${at}.level`,
      item.level,
      SKILL_LEVELS.min,
      SKILL_LEVELS.max,
      t.invalidLevel
    );
    const validFrom = form.day(`${at}.validFrom`, item.validFrom);
    const validUntil = form.day(`${at}.validUntil`, item.validUntil);
    if (
      typeof validFrom === "string" &&
      typeof validUntil === "string" &&
      validUntil < validFrom
    )
      form.set(`${at}.validUntil`, t.untilBeforeFrom);
    const documentId = form.id(`${at}.documentId`, item.documentId);
    const note = form.text(`${at}.note`, item.note, LIMITS.note);
    skills.push({ code, level, validFrom, validUntil, documentId, note });
  });
  if (twice.size > 0)
    form.set(
      "skills",
      fillText(t.duplicateSkills, { codes: [...twice].join(", ") })
    );
  return skills;
};

/** The checks of a staff card (`staff.save`). */
const validateStaffInput = (
  input: StaffInput,
  texts: EmployeeTexts
): Checked<CheckedStaff> => {
  assertObject(input, "validateStaffInput");
  const form = createForm(texts);
  const t = texts.fields;
  const { id, version } = form.target(input, "staff.save");
  const contactId =
    id === null || input.contactId !== undefined
      ? form.requiredId("contactId", input.contactId)
      : undefined;
  const status = form.choice("status", input.status, STAFF_STATUSES);
  const hiredOn = form.day("hiredOn", input.hiredOn);
  const leftOn = form.day("leftOn", input.leftOn);
  if (
    typeof hiredOn === "string" &&
    typeof leftOn === "string" &&
    leftOn < hiredOn
  )
    form.set("leftOn", t.leftBeforeHired);
  const given = form.nullableText("color", input.color, LIMITS.color);
  const color = typeof given === "string" ? given.toLowerCase() : given;
  if (typeof color === "string" && !COLOR_PATTERN.test(color))
    form.set("color", t.invalidColor);
  const value: CheckedStaff = {
    id,
    version,
    contactId,
    code: form.nullableText("code", input.code, LIMITS.code),
    title: form.text("title", input.title, LIMITS.title),
    departmentId: form.id("departmentId", input.departmentId),
    status,
    employmentType: form.choice(
      "employmentType",
      input.employmentType,
      EMPLOYMENT_TYPES
    ),
    hiredOn,
    leftOn,
    color,
    note: form.text("note", input.note, LIMITS.note),
    skills: checkStaffSkills(form, input.skills, texts),
  };
  return { value, fields: form.fields };
};

/** The checks of a unit (`departments.save`). */
const validateDepartmentInput = (
  input: DepartmentInput,
  texts: EmployeeTexts
): Checked<CheckedDepartment> => {
  assertObject(input, "validateDepartmentInput");
  const form = createForm(texts);
  const { id, version } = form.target(input, "departments.save");
  const value: CheckedDepartment = {
    id,
    version,
    parentId: form.id("parentId", input.parentId),
    kind: form.choice("kind", input.kind, UNIT_KINDS),
    code: form.nullableText("code", input.code, LIMITS.code),
    name: form.text(
      "name",
      input.name,
      LIMITS.name,
      id === null || input.name !== undefined
    ),
    costCenter: form.nullableText(
      "costCenter",
      input.costCenter,
      LIMITS.costCenter
    ),
    isActive: form.bool("isActive", input.isActive),
    note: form.text("note", input.note, LIMITS.note),
  };
  return { value, fields: form.fields };
};

/** The checks of a skill (`skills.save`); a new skill without a code gets one from its name. */
const validateSkillInput = (
  input: SkillInput | SkillSeed,
  texts: EmployeeTexts
): Checked<CheckedSkill> => {
  assertObject(input, "validateSkillInput");
  const form = createForm(texts);
  const t = texts.fields;
  const { id, version } = form.target(input as SkillInput, "skills.save");
  const name = form.text(
    "name",
    input.name,
    LIMITS.name,
    id === null || input.name !== undefined
  );
  let code = form.nullableText("code", input.code, LIMITS.code);
  if (
    (code === undefined || code === null) &&
    id === null &&
    name !== undefined &&
    name !== ""
  )
    code = skillCodeOf(name);
  if (code === null || code === "") form.set("code", t.required);
  else if (typeof code === "string" && !SKILL_CODE_PATTERN.test(code))
    form.set("code", t.invalidSkillCode);
  const value: CheckedSkill = {
    id,
    version,
    code: code ?? undefined,
    name,
    kind: form.choice("kind", input.kind, SKILL_KINDS),
    documentRequired: form.bool("documentRequired", input.documentRequired),
    validityMonths: form.int(
      "validityMonths",
      input.validityMonths,
      1,
      LIMITS.validityMonths,
      t.invalidMonths
    ),
    isActive: form.bool("isActive", (input as SkillInput).isActive),
    note: form.text("note", (input as SkillInput).note, LIMITS.note),
  };
  return { value, fields: form.fields };
};

/** The checks of a team place (`teams.add`). */
const validateTeamMemberInput = (
  input: TeamMemberInput,
  texts: EmployeeTexts
): Checked<{ teamId: string; staffId: string; isLead: boolean }> => {
  assertObject(input, "validateTeamMemberInput");
  const form = createForm(texts);
  const value = {
    teamId: form.requiredId("teamId", input.teamId) ?? "",
    staffId: form.requiredId("staffId", input.staffId) ?? "",
    isLead: form.bool("isLead", input.isLead) ?? false,
  };
  return { value, fields: form.fields };
};

// ----------------------------------------------------------------------------------- ledger ---

/** A salary as checked (`ledger.setSalary`). */
type CheckedSalary = {
  staffId: string | undefined;
  validFrom: string | undefined;
  amount: number | undefined;
  note: string | undefined;
  /** The version of the salary already set from that month, or null. */
  version: number | null;
};

/** The checks of a salary (`ledger.setSalary`). */
const validateSalaryInput = (
  input: SalaryInput,
  texts: EmployeeTexts
): Checked<CheckedSalary> => {
  assertObject(input, "validateSalaryInput");
  const form = createForm(texts);
  if (
    input.version !== undefined &&
    (!Number.isSafeInteger(input.version) || input.version < 1)
  )
    throw new TypeError(
      "ledger.setSalary: version must be the saved version (a whole number from 1)"
    );
  const value: CheckedSalary = {
    staffId: form.requiredId("staffId", input.staffId),
    validFrom: form.month("validFrom", input.validFrom, true),
    amount: form.money(
      "amount",
      input.amount,
      0,
      texts.fields.invalidSalary,
      true
    ),
    note: form.text("note", input.note, LIMITS.note),
    version: input.version ?? null,
  };
  return { value, fields: form.fields };
};

/** A ledger entry as checked; `undefined` is a field left out (a change keeps it). */
type CheckedLedgerEntry = {
  id: string | null;
  version: number | null;
  staffId: string | undefined;
  kind: LedgerKind | undefined;
  date: string | undefined;
  month: string | undefined;
  amount: number | undefined;
  description: string | undefined;
  /** `""` given blank (none). */
  expenseType: ExpenseType | "" | undefined;
  paymentMethod: PaymentMethod | null | undefined;
  sourceType: string | null | undefined;
  sourceId: string | null | undefined;
  cashMovementId: string | null | undefined;
};

/** The fields of a ledger entry that depend on its kind, as stored. */
type LedgerEntryShape = {
  kind: LedgerKind;
  amount: number;
  description: string;
  expenseType: ExpenseType | "";
  paymentMethod: PaymentMethod | null;
};

/**
 * The checks of a whole ledger entry for its kind (a new one, or a change merged over the saved
 * one): only an adjustment's amount may be below 0 and it needs a description; an expense
 * needs its type, a payment or a business expense its method. A field the kind does not take
 * is dropped (`""`, null), so a form that kept a hidden value is not refused for it.
 */
const checkLedgerEntryShape = (
  entry: LedgerEntryShape,
  texts: EmployeeTexts
): Checked<LedgerEntryShape> => {
  const t = texts.fields;
  const fields: FieldErrors = {};
  const takesType = (EXPENSE_TYPE_KINDS as readonly string[]).includes(
    entry.kind
  );
  const takesMethod = (PAYMENT_METHOD_KINDS as readonly string[]).includes(
    entry.kind
  );
  if (entry.kind === "adjustment") {
    if (entry.description === "")
      fields.description = t.adjustmentNeedsDescription;
  } else if (entry.amount < 0) fields.amount = t.invalidAmount;
  if (takesType && entry.expenseType === "")
    fields.expenseType = t.expenseTypeRequired;
  if (takesMethod && entry.paymentMethod === null)
    fields.paymentMethod = t.paymentMethodRequired;
  return {
    value: {
      ...entry,
      expenseType: takesType ? entry.expenseType : "",
      paymentMethod: takesMethod ? entry.paymentMethod : null,
    },
    fields,
  };
};

/**
 * The checks of a ledger entry: a new one (`ledger.record`: `staffId`, `kind`, `date` and
 * `amount` required, then `checkLedgerEntryShape`) or a change (`ledger.update`: `id` and
 * `version`; the staff member and the source are not read; the service checks the shape of the
 * merged entry).
 */
const validateLedgerEntryInput = (
  input: LedgerEntryInput | LedgerEntryChange,
  texts: EmployeeTexts
): Checked<CheckedLedgerEntry> => {
  assertObject(input, "validateLedgerEntryInput");
  const form = createForm(texts);
  const t = texts.fields;
  const { id, version } = form.target(
    input as { id?: unknown; version?: unknown },
    "ledger.update"
  );
  // A bad id is a field error, not a new entry: only an input without `id` records one.
  const created =
    id === null && ((input as { id?: unknown }).id ?? null) === null;
  const entry = input as Partial<LedgerEntryInput>;
  const staffId = created
    ? form.requiredId("staffId", entry.staffId)
    : undefined;
  if (created && entry.kind === undefined) form.set("kind", t.required);
  const value: CheckedLedgerEntry = {
    id,
    version,
    staffId,
    kind: form.choice("kind", entry.kind, LEDGER_KINDS),
    date:
      created || entry.date !== undefined
        ? form.requiredDay("date", entry.date)
        : undefined,
    month: form.month("month", entry.month),
    amount: form.money(
      "amount",
      entry.amount,
      "signed",
      entry.kind === "adjustment" ? t.invalidAdjustment : t.invalidAmount,
      created
    ),
    description: form.text(
      "description",
      entry.description,
      LIMITS.description
    ),
    expenseType:
      entry.expenseType === null || entry.expenseType === ""
        ? ""
        : form.choice("expenseType", entry.expenseType, EXPENSE_TYPES),
    paymentMethod:
      entry.paymentMethod === null
        ? null
        : form.choice("paymentMethod", entry.paymentMethod, PAYMENT_METHODS),
    sourceType: created
      ? form.nullableText("sourceType", entry.sourceType, LIMITS.source)
      : undefined,
    sourceId: created
      ? form.nullableText("sourceId", entry.sourceId, LIMITS.source)
      : undefined,
    cashMovementId: form.id("cashMovementId", entry.cashMovementId),
  };
  // A source is named by both its type and its id, or not at all.
  const hasType = (value.sourceType ?? null) !== null;
  const hasId = (value.sourceId ?? null) !== null;
  if (hasType !== hasId)
    form.set(hasType ? "sourceId" : "sourceType", t.sourceIncomplete);
  if (created && value.kind !== undefined) {
    const shape = checkLedgerEntryShape(
      {
        kind: value.kind,
        amount: value.amount ?? 1,
        description: value.description ?? "",
        expenseType: value.expenseType ?? "",
        paymentMethod: value.paymentMethod ?? null,
      },
      texts
    );
    for (const [field, message] of Object.entries(shape.fields))
      form.set(field, message);
    value.expenseType = shape.value.expenseType;
    value.paymentMethod = shape.value.paymentMethod;
  }
  return { value, fields: form.fields };
};

export {
  checkLedgerEntryShape,
  skillCodeOf,
  validateDepartmentInput,
  validateLedgerEntryInput,
  validateSalaryInput,
  validateSkillInput,
  validateStaffInput,
  validateTeamMemberInput,
};
export type {
  CheckedDepartment,
  CheckedLedgerEntry,
  CheckedSalary,
  CheckedSkill,
  CheckedStaff,
  CheckedStaffSkill,
  LedgerEntryShape,
};
