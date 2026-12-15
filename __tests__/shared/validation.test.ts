import { describe, expect, test } from "vitest";

import {
  checkLedgerEntryShape,
  EMPLOYEE_TEXTS,
  skillCodeOf,
  validateDepartmentInput,
  validateLedgerEntryInput,
  validateSalaryInput,
  validateSkillInput,
  validateStaffInput,
  validateTeamMemberInput,
} from "../../lib/index";

const t = EMPLOYEE_TEXTS;
const ID = "0193a3c4-7e21-7a3b-9c4d-000000000001";

describe("validateStaffInput", () => {
  test("a clean new card: trimmed values, left-out fields undefined", () => {
    const { value, fields } = validateStaffInput(
      { contactId: ` ${ID} `, title: " Usta ", code: " ", color: "#ABCDEF" },
      t
    );
    expect(fields).toEqual({});
    expect(value).toEqual({
      id: null,
      version: null,
      contactId: ID,
      code: null,
      title: "Usta",
      departmentId: undefined,
      status: undefined,
      employmentType: undefined,
      hiredOn: undefined,
      leftOn: undefined,
      color: "#abcdef",
      note: undefined,
      skills: undefined,
    });
  });

  test("each field's error", () => {
    const { fields } = validateStaffInput(
      {
        contactId: "x",
        code: "x".repeat(41),
        title: 5 as never,
        departmentId: "bad",
        status: "gone" as never,
        employmentType: 1 as never,
        hiredOn: "2026-02-30",
        leftOn: 20260101 as never,
        color: "red",
        note: "n".repeat(1001),
        skills: "mekanik" as never,
      },
      t
    );
    expect(fields).toEqual({
      contactId: t.fields.invalidId,
      code: "En çok 40 karakter olabilir.",
      title: t.fields.required,
      departmentId: t.fields.invalidId,
      status: t.fields.invalidChoice,
      employmentType: t.fields.invalidChoice,
      hiredOn: t.fields.invalidDay,
      leftOn: t.fields.invalidDay,
      color: t.fields.invalidColor,
      note: "En çok 1000 karakter olabilir.",
      skills: t.fields.invalidChoice,
    });
    expect(validateStaffInput({ contactId: "" }, t).fields).toEqual({
      contactId: t.fields.required,
    });
    expect(validateStaffInput({} as never, t).fields).toEqual({
      contactId: t.fields.required,
    });
    expect(
      validateStaffInput(
        { contactId: ID, hiredOn: "2026-02-01", leftOn: "2026-01-31" },
        t
      ).fields
    ).toEqual({ leftOn: t.fields.leftBeforeHired });
    expect(
      validateStaffInput({ contactId: ID, hiredOn: null, leftOn: "" }, t).value
    ).toMatchObject({ hiredOn: null, leftOn: null });
    expect(
      validateStaffInput({ contactId: ID, color: "#1234567" }, t).fields
    ).toEqual({ color: "En çok 7 karakter olabilir." });
  });

  test("a change: id and version both, contact optional; a bad id is a field error", () => {
    expect(validateStaffInput({ id: ID, version: 3 }, t).value).toMatchObject({
      id: ID,
      version: 3,
      contactId: undefined,
    });
    expect(
      validateStaffInput({ id: ID, version: 3, contactId: "" }, t).fields
    ).toEqual({ contactId: t.fields.required });
    expect(
      validateStaffInput({ id: "nope", version: 1 } as never, t).fields
    ).toEqual({
      id: t.fields.invalidId,
      contactId: t.fields.required,
    });
    for (const version of [undefined, 0, 1.5, "1"])
      expect(() => validateStaffInput({ id: ID, version } as never, t)).toThrow(
        TypeError
      );
    for (const input of [null, [], "x"])
      expect(() => validateStaffInput(input as never, t)).toThrow(TypeError);
  });

  test("skills: codes, details, duplicates, too many", () => {
    const { value, fields } = validateStaffInput(
      {
        contactId: ID,
        skills: [
          " mekanik ",
          {
            code: "src",
            level: 5,
            validFrom: "2026-01-01",
            validUntil: "2025-12-31",
            documentId: ID,
            note: " n ",
          },
          { code: "x", level: 0, validFrom: "bad", documentId: "bad" },
          { code: "Bad" },
          { level: 1 } as never,
          7 as never,
          "mekanik",
          {
            code: "y",
            level: null,
            validFrom: null,
            validUntil: "",
            documentId: null,
          },
        ],
      },
      t
    );
    expect(value.skills?.[0]).toEqual({
      code: "mekanik",
      level: undefined,
      validFrom: undefined,
      validUntil: undefined,
      documentId: undefined,
      note: undefined,
    });
    expect(value.skills?.[1]).toEqual({
      code: "src",
      level: 5,
      validFrom: "2026-01-01",
      validUntil: "2025-12-31",
      documentId: ID,
      note: "n",
    });
    expect(value.skills?.at(-1)).toEqual({
      code: "y",
      level: null,
      validFrom: null,
      validUntil: null,
      documentId: null,
      note: undefined,
    });
    expect(fields).toEqual({
      "skills.1.validUntil": t.fields.untilBeforeFrom,
      "skills.2.level": t.fields.invalidLevel,
      "skills.2.validFrom": t.fields.invalidDay,
      "skills.2.documentId": t.fields.invalidId,
      "skills.3": t.fields.invalidSkillCode,
      skills: t.fields.invalidSkillCode,
      "skills.4": t.fields.invalidSkillCode,
      "skills.5": t.fields.invalidSkillCode,
    });
    expect(
      validateStaffInput({ contactId: ID, skills: ["a", "b", "a"] }, t).fields
    ).toEqual({
      skills: "Aynı uzmanlık iki kez seçilmiş: a.",
    });
    expect(
      validateStaffInput(
        {
          contactId: ID,
          skills: Array.from({ length: 51 }, (_, i) => `s${i}`),
        },
        t
      ).fields
    ).toEqual({ skills: "En çok 50 uzmanlık seçilebilir." });
  });
});

describe("validateDepartmentInput", () => {
  test("defaults, errors and a change's optional name", () => {
    expect(
      validateDepartmentInput(
        { name: " Servis ", code: "", isActive: false, costCenter: " 100 " },
        t
      )
    ).toEqual({
      value: {
        id: null,
        version: null,
        parentId: undefined,
        kind: undefined,
        code: null,
        name: "Servis",
        costCenter: "100",
        isActive: false,
        note: undefined,
      },
      fields: {},
    });
    expect(
      validateDepartmentInput(
        {
          name: "",
          kind: "unit" as never,
          isActive: "yes" as never,
          parentId: "x",
        },
        t
      ).fields
    ).toEqual({
      name: t.fields.required,
      kind: t.fields.invalidChoice,
      isActive: t.fields.invalidChoice,
      parentId: t.fields.invalidId,
    });
    expect(validateDepartmentInput({} as never, t).fields).toEqual({
      name: t.fields.required,
    });
    expect(validateDepartmentInput({ id: ID, version: 1 }, t).fields).toEqual(
      {}
    );
    expect(
      validateDepartmentInput({ id: ID, version: 1, name: " " }, t).fields
    ).toEqual({ name: t.fields.required });
    expect(() => validateDepartmentInput(null as never, t)).toThrow(TypeError);
  });
});

describe("validateSkillInput and skillCodeOf", () => {
  test("a code from the name, errors, a change keeps its code", () => {
    expect(skillCodeOf("Klima montajı")).toBe("klima-montaji");
    expect(skillCodeOf(`${"a".repeat(39)} b`)).toBe("a".repeat(39));
    expect(validateSkillInput({ name: "Çatı İşleri" }, t).value.code).toBe(
      "cati-isleri"
    );
    expect(validateSkillInput({ name: "!!!" }, t).fields).toEqual({
      code: t.fields.required,
    });
    expect(validateSkillInput({ name: "x", code: "Bad" }, t).fields).toEqual({
      code: t.fields.invalidSkillCode,
    });
    expect(validateSkillInput({ name: "" }, t).fields).toEqual({
      name: t.fields.required,
    });
    expect(validateSkillInput({ id: ID, version: 1 }, t)).toMatchObject({
      value: { code: undefined, name: undefined },
      fields: {},
    });
    expect(
      validateSkillInput({ id: ID, version: 1, code: null }, t).fields
    ).toEqual({ code: t.fields.required });
    expect(
      validateSkillInput(
        {
          name: "x",
          kind: "tool" as never,
          documentRequired: 1 as never,
          validityMonths: 601,
          isActive: null as never,
          note: 5 as never,
        },
        t
      ).fields
    ).toEqual({
      kind: t.fields.invalidChoice,
      documentRequired: t.fields.invalidChoice,
      validityMonths: t.fields.invalidMonths,
      isActive: t.fields.invalidChoice,
      note: t.fields.required,
    });
    expect(
      validateSkillInput({ name: "x", validityMonths: null }, t).value
        .validityMonths
    ).toBeNull();
    expect(
      validateSkillInput({ name: "x", validityMonths: 0 }, t).fields
    ).toEqual({ validityMonths: t.fields.invalidMonths });
    expect(() => validateSkillInput(undefined as never, t)).toThrow(TypeError);
  });
});

describe("validateTeamMemberInput", () => {
  test("required ids, a lead flag", () => {
    expect(validateTeamMemberInput({ teamId: ID, staffId: ID }, t)).toEqual({
      value: { teamId: ID, staffId: ID, isLead: false },
      fields: {},
    });
    expect(
      validateTeamMemberInput(
        { teamId: null as never, staffId: "x", isLead: 1 as never },
        t
      )
    ).toEqual({
      value: { teamId: "", staffId: "", isLead: false },
      fields: {
        teamId: t.fields.required,
        staffId: t.fields.invalidId,
        isLead: t.fields.invalidChoice,
      },
    });
    expect(() => validateTeamMemberInput([] as never, t)).toThrow(TypeError);
  });
});

describe("validateSalaryInput", () => {
  test("a clean salary and its errors", () => {
    expect(
      validateSalaryInput(
        { staffId: ID, validFrom: " 2026-10 ", amount: 0, version: 2 },
        t
      )
    ).toEqual({
      value: {
        staffId: ID,
        validFrom: "2026-10",
        amount: 0,
        note: undefined,
        version: 2,
      },
      fields: {},
    });
    expect(
      validateSalaryInput(
        { staffId: ID, validFrom: 202610 as never, amount: 100_000_000_001 },
        t
      ).fields
    ).toEqual({
      validFrom: t.fields.invalidMonth,
      amount: t.fields.invalidSalary,
    });
    expect(() =>
      validateSalaryInput(
        { staffId: ID, validFrom: "2026-10", amount: 1, version: 1.5 },
        t
      )
    ).toThrow(TypeError);
  });
});

describe("validateLedgerEntryInput", () => {
  test("a new entry: defaults left out, source both or neither", () => {
    const { value, fields } = validateLedgerEntryInput(
      {
        staffId: ID,
        kind: "commission",
        date: "2026-11-30",
        month: "",
        amount: 1,
        sourceType: " period ",
        sourceId: " p1 ",
        expenseType: "meal",
        paymentMethod: "cash",
      },
      t
    );
    expect(fields).toEqual({});
    // A commission takes no expense type and no payment method: they are dropped.
    expect(value).toEqual({
      id: null,
      version: null,
      staffId: ID,
      kind: "commission",
      date: "2026-11-30",
      month: undefined,
      amount: 1,
      description: undefined,
      expenseType: "",
      paymentMethod: null,
      sourceType: "period",
      sourceId: "p1",
      cashMovementId: undefined,
    });
    expect(
      validateLedgerEntryInput(
        {
          staffId: ID,
          kind: "advance",
          date: "2026-11-30",
          amount: 1,
          paymentMethod: "transfer",
          sourceType: "x",
          sourceId: " ",
        },
        t
      ).fields
    ).toEqual({ sourceId: t.fields.sourceIncomplete });
    expect(
      validateLedgerEntryInput(
        {
          staffId: ID,
          kind: "advance",
          date: null as never,
          amount: "1" as never,
          paymentMethod: "card" as never,
        },
        t
      ).fields
    ).toEqual({
      date: t.fields.required,
      amount: t.fields.invalidAmount,
      paymentMethod: t.fields.invalidChoice,
    });
  });

  test("each kind's own fields", () => {
    const fieldsOf = (input: Record<string, unknown>) =>
      validateLedgerEntryInput(
        { staffId: ID, date: "2026-11-30", amount: 5, ...input } as never,
        t
      ).fields;
    expect(fieldsOf({ kind: "own_expense" })).toEqual({
      expenseType: t.fields.expenseTypeRequired,
    });
    expect(fieldsOf({ kind: "own_expense", expenseType: "" })).toEqual({
      expenseType: t.fields.expenseTypeRequired,
    });
    expect(fieldsOf({ kind: "own_expense", expenseType: "fuel" })).toEqual({
      expenseType: t.fields.invalidChoice,
    });
    expect(fieldsOf({ kind: "business_expense", expenseType: null })).toEqual({
      expenseType: t.fields.expenseTypeRequired,
      paymentMethod: t.fields.paymentMethodRequired,
    });
    expect(
      fieldsOf({ kind: "salary_payment", paymentMethod: null, amount: -5 })
    ).toEqual({
      amount: t.fields.invalidAmount,
      paymentMethod: t.fields.paymentMethodRequired,
    });
    expect(
      fieldsOf({
        kind: "business_expense",
        expenseType: "social_security",
        paymentMethod: "transfer",
      })
    ).toEqual({});
  });

  test("an adjustment: signed, never 0, with its reason", () => {
    const adjust = (amount: unknown, description?: string) =>
      validateLedgerEntryInput(
        {
          staffId: ID,
          kind: "adjustment",
          date: "2026-11-30",
          amount: amount as number,
          ...(description === undefined ? {} : { description }),
        },
        t
      );
    expect(adjust(-12_345, "Devir").value).toMatchObject({
      amount: -12_345,
      description: "Devir",
      expenseType: "",
      paymentMethod: null,
    });
    expect(adjust(-12_345, "Devir").fields).toEqual({});
    expect(adjust(5).fields).toEqual({
      description: t.fields.adjustmentNeedsDescription,
    });
    expect(adjust(0, "x").fields).toEqual({
      amount: t.fields.invalidAdjustment,
    });
    expect(adjust(-100_000_000_001, "x").fields).toEqual({
      amount: t.fields.invalidAdjustment,
    });
  });

  test("checkLedgerEntryShape drops what the kind does not take", () => {
    expect(
      checkLedgerEntryShape(
        {
          kind: "advance",
          amount: 5,
          description: "",
          expenseType: "meal",
          paymentMethod: "cash",
        },
        t
      )
    ).toEqual({
      value: {
        kind: "advance",
        amount: 5,
        description: "",
        expenseType: "",
        paymentMethod: "cash",
      },
      fields: {},
    });
  });

  test("a change reads only what it changes, never the staff or the source", () => {
    const { value, fields } = validateLedgerEntryInput(
      {
        id: ID,
        version: 3,
        staffId: "x",
        sourceType: "s",
        amount: -4,
      } as never,
      t
    );
    expect(fields).toEqual({});
    expect(value).toMatchObject({
      id: ID,
      version: 3,
      staffId: undefined,
      kind: undefined,
      date: undefined,
      amount: -4,
      expenseType: undefined,
      paymentMethod: undefined,
      sourceType: undefined,
      sourceId: undefined,
    });
    expect(() => validateLedgerEntryInput(5 as never, t)).toThrow(TypeError);
  });
});
