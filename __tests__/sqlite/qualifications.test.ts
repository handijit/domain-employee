import { describe, expect, test } from "vitest";

import { missingId, openService } from "../support/db";

const setup = () => {
  const opened = openService();
  const { service, contact, documents } = opened;
  service.skills.save({ name: "Mekanik" });
  service.skills.save({
    name: "SRC",
    code: "src",
    kind: "qualification",
    validityMonths: 60,
  });
  service.skills.save({ name: "Gaz", code: "gaz", documentRequired: true });
  const doc = documents.add("2026-11-20");
  const gone = documents.add(null);
  const ali = service.staff.save({
    contactId: contact("Ali"),
    skills: [
      "mekanik",
      { code: "src", validFrom: "2021-11-01" },
      { code: "gaz", documentId: doc },
    ],
  });
  const veli = service.staff.save({
    contactId: contact("Veli"),
    skills: [
      { code: "src", validFrom: "2027-01-01" },
      "gaz",
      { code: "mekanik", validUntil: "2026-12-31" },
    ],
  });
  const can = service.staff.save({
    contactId: contact("Can"),
    status: "left",
    leftOn: "2026-01-01",
    skills: [{ code: "gaz", documentId: gone }],
  });
  documents.remove(gone);
  return { ...opened, ali, veli, can, doc };
};

describe("qualifications", () => {
  test("validity: statuses, the document's earlier expiry, order, filters", () => {
    const { service, ali, veli, can, documents, doc } = setup();
    const rows = service.qualifications.validity({ on: "2026-11-12" });
    expect(
      rows.map((r) => [r.staffName, r.code, r.status, r.validUntil, r.daysLeft])
    ).toEqual([
      ["Ali", "src", "expired", "2026-11-01", -11],
      ["Ali", "gaz", "expiring", "2026-11-20", 8],
      ["Veli", "mekanik", "valid", "2026-12-31", 49],
      ["Veli", "src", "not_started", "2032-01-01", 1876],
      ["Veli", "gaz", "missing_document", null, null],
    ]);
    expect(
      service.qualifications
        .validity({ on: "2026-11-12", withinDays: 60, problemsOnly: true })
        .map((r) => r.status)
    ).toEqual([
      "expired",
      "expiring",
      "expiring",
      "not_started",
      "missing_document",
    ]);
    expect(
      service.qualifications
        .validity({ staffId: can.id, on: "2026-11-12" })
        .map((r) => r.status)
    ).toEqual(["document_removed"]);
    expect(service.qualifications.validity({ staffId: veli.id }).length).toBe(
      3
    );
    documents.expire(doc, null);
    expect(
      service.qualifications.validity({ staffId: ali.id, on: "2026-11-12" })[1]
    ).toMatchObject({
      code: "gaz",
      status: "valid",
      validUntil: null,
      daysLeft: null,
    });
  });

  test("holds and the staff list follow the validity", () => {
    const { service, ali, veli } = setup();
    expect(
      service.qualifications.holds(ali.id, ["mekanik", "gaz"], "2026-11-12")
    ).toBe(true);
    expect(service.qualifications.holds(ali.id, ["src"], "2026-10-01")).toBe(
      true
    );
    expect(service.qualifications.holds(ali.id, ["src"], "2026-11-12")).toBe(
      false
    );
    expect(service.qualifications.holds(veli.id, ["gaz"])).toBe(false);
    expect(service.qualifications.holds(veli.id, [])).toBe(true);
    expect(service.qualifications.holds(missingId(), ["gaz"])).toBe(false);
    expect(
      service.staff
        .list({ skills: ["mekanik"], validOn: "2027-01-01" })
        .rows.map((r) => r.name)
    ).toEqual(["Ali"]);
  });

  test("rows of the same end go by staff name, skill name, then row", () => {
    const { service, contact } = openService();
    service.skills.save({ name: "Belge", code: "b1", kind: "qualification" });
    service.skills.save({ name: "Belge", code: "b2", kind: "qualification" });
    service.skills.save({ name: "Avans", code: "a1", kind: "qualification" });
    const end = { validUntil: "2027-01-01" };
    service.staff.save({
      contactId: contact("Zeki"),
      skills: [{ code: "b1", ...end }],
    });
    const ali = service.staff.save({
      contactId: contact("Ali"),
      skills: [
        { code: "b2", ...end },
        { code: "b1", ...end },
        { code: "a1", ...end },
      ],
    });
    const rows = service.qualifications.validity({ on: "2026-11-12" });
    expect(rows.map((r) => [r.staffName, r.code])).toEqual([
      ["Ali", "a1"],
      ...ali.skills
        .filter((skill) => skill.name === "Belge")
        .map((skill) => skill.id)
        .sort()
        .map((id) => [
          "Ali",
          ali.skills.find((skill) => skill.id === id)?.code,
        ]),
      ["Zeki", "b1"],
    ]);
  });

  test("a wrong query is a programmer's mistake", () => {
    const { service, ali } = setup();
    for (const query of [
      { on: "2026-02-30" },
      { withinDays: -1 },
      { withinDays: 367 },
      { withinDays: 1.5 },
      { staffId: "x" },
    ])
      expect(() => service.qualifications.validity(query)).toThrow(TypeError);
    expect(() => service.qualifications.holds("x", [])).toThrow(TypeError);
    expect(() => service.qualifications.holds(ali.id, "gaz" as never)).toThrow(
      TypeError
    );
    expect(() => service.qualifications.holds(ali.id, [1 as never])).toThrow(
      TypeError
    );
    expect(() => service.qualifications.holds(ali.id, [], 5 as never)).toThrow(
      TypeError
    );
  });
});
