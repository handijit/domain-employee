import { describe, expect, test } from "vitest";

import { seedSkillId } from "../../lib/sqlite";
import { missingId, openService, refusal } from "../support/db";

describe("skills", () => {
  test("save makes a code from the name; list in Turkish order; inactive ones with all", () => {
    const { service } = openService();
    const klima = service.skills.save({ name: "Klima montajı" });
    expect(klima).toMatchObject({
      code: "klima-montaji",
      kind: "skill",
      documentRequired: false,
      validityMonths: null,
      isActive: true,
      note: "",
    });
    service.skills.save({ name: "Çatı", code: "cati", isActive: false });
    service.skills.save({
      name: "Boya",
      kind: "qualification",
      validityMonths: 12,
      documentRequired: true,
      note: "n",
    });
    expect(service.skills.list().map((s) => s.name)).toEqual([
      "Boya",
      "Klima montajı",
    ]);
    expect(service.skills.list({ all: true }).map((s) => s.name)).toEqual([
      "Boya",
      "Çatı",
      "Klima montajı",
    ]);
    const renamed = service.skills.save({
      id: klima.id,
      version: 1,
      name: "Klima",
      code: "klima",
    });
    expect(renamed).toMatchObject({ name: "Klima", code: "klima", version: 2 });
    const kept = service.skills.save({
      id: klima.id,
      version: 2,
      validityMonths: 6,
    });
    expect(kept).toMatchObject({
      name: "Klima",
      code: "klima",
      validityMonths: 6,
    });
    expect(
      service.skills.save({ id: klima.id, version: 3, validityMonths: null })
        .validityMonths
    ).toBeNull();
    expect(service.skills.get(klima.id)?.code).toBe("klima");
    expect(service.skills.get(1 as never)).toBeNull();
    expect(service.skills.get(missingId())).toBeNull();
  });

  test("refusals: code taken, unknown skill, in use; removal", () => {
    const { service, contact } = openService();
    const a = service.skills.save({ name: "Mekanik" });
    expect(
      refusal(() => service.skills.save({ name: "Mekanik" }))
    ).toMatchObject({ code: "CONFLICT", reason: "skillCodeTaken" });
    expect(
      refusal(() =>
        service.skills.save({ id: missingId(), version: 1, name: "x" })
      )
    ).toMatchObject({ code: "NOT_FOUND", reason: "skillNotFound" });
    const card = service.staff.save({
      contactId: contact("Ali"),
      skills: ["mekanik"],
    });
    expect(refusal(() => service.skills.remove(a.id, 1))).toMatchObject({
      code: "BLOCKED",
      reason: "skillInUse",
    });
    service.staff.remove(card.id, card.version);
    service.skills.remove(a.id, 1);
    expect(service.skills.get(a.id)).toBeNull();
    expect(refusal(() => service.skills.remove(a.id, 2)).reason).toBe(
      "skillNotFound"
    );
  });

  test("ensure adds a list once with fixed ids; a removed ensured skill stays removed", () => {
    const { service } = openService();
    const user = service.skills.save({ name: "Elektrik" });
    const seeds = [
      { code: "elektrik", name: "Elektrik tesisatı" },
      {
        code: "mekanik",
        name: "Mekanik",
        kind: "qualification" as const,
        documentRequired: true,
        validityMonths: 24,
      },
    ];
    const first = service.skills.ensure(seeds);
    expect(first.map((s) => s.id)).toEqual([user.id, seedSkillId("mekanik")]);
    expect(first[1]).toMatchObject({
      kind: "qualification",
      documentRequired: true,
      validityMonths: 24,
    });
    expect(service.skills.ensure(seeds).map((s) => s.id)).toEqual(
      first.map((s) => s.id)
    );
    service.skills.remove(first[1]!.id, 1);
    const again = service.skills.ensure(seeds);
    expect(again[1]?.id).toBe(seedSkillId("mekanik"));
    expect(service.skills.get(seedSkillId("mekanik"))).toBeNull();
    const plain = service.skills.ensure([{ code: "boya", name: "Boya" }])[0]!;
    expect(plain).toMatchObject({
      kind: "skill",
      documentRequired: false,
      validityMonths: null,
    });
    // An ensured skill whose code the user changed keeps its id: a second ensure answers it.
    service.skills.save({ id: plain.id, version: 1, code: "boya-2" });
    expect(
      service.skills.ensure([{ code: "boya", name: "Boya" }])[0]?.code
    ).toBe("boya-2");
    expect(seedSkillId("mekanik")).toMatch(/^00000000-0000-7/);
    expect(
      refusal(() => service.skills.ensure([{ code: "Bad Code", name: "x" }]))
        .code
    ).toBe("INVALID");
    expect(() => service.skills.ensure("x" as never)).toThrow(TypeError);
  });
});
