import { describe, expect, test } from "vitest";

import { missingId, openService, refusal, TODAY } from "../support/db";

describe("staff.save", () => {
  test("a card over a contact takes its defaults, name and sort key", () => {
    const { service, contact, events, db } = openService();
    const ali = contact("Ali Yılmaz");
    const card = service.staff.save({ contactId: ali, title: " Usta " });
    expect(card).toMatchObject({
      contactId: ali,
      name: "Ali Yılmaz",
      code: null,
      title: "Usta",
      departmentId: null,
      status: "active",
      employmentType: "employee",
      hiredOn: null,
      leftOn: null,
      userId: null,
      color: null,
      note: "",
      skills: [],
      version: 1,
    });
    expect(events).toEqual([
      { type: "employee.staff.saved", staff: card, created: true },
    ]);
    const row = db
      .prepare("SELECT name_sort, search FROM employee_staff")
      .get() as { name_sort: string; search: string };
    expect(row.name_sort).not.toBe("");
    expect(row.search).toContain("usta");
  });

  test("a change keeps what it leaves out; a no-op keeps the version", () => {
    const { service, contact } = openService();
    const card = service.staff.save({
      contactId: contact("Ayşe Kara"),
      code: "S-1",
      color: "#AABBCC",
      hiredOn: "2026-01-05",
      note: "not",
    });
    expect(card.color).toBe("#aabbcc");
    const same = service.staff.save({ id: card.id, version: card.version });
    expect(same.version).toBe(card.version);
    const changed = service.staff.save({
      id: card.id,
      version: card.version,
      status: "left",
      leftOn: "2026-10-01",
      code: null,
    });
    expect(changed).toMatchObject({
      status: "left",
      leftOn: "2026-10-01",
      hiredOn: "2026-01-05",
      code: null,
      note: "not",
      version: 2,
    });
  });

  test("a list finds a person by the phone of their card, beside a name too", () => {
    const { party, service } = openService();
    const add = (name: string, phone: string) =>
      service.staff.save({
        contactId: party.contacts.save({ kind: "other", name, phone }).id,
      });
    add("Ali Kaya", "0532 555 12 34");
    add("Ali Demir", "0533 444 56 78");
    const names = (search: string) =>
      service.staff.list({ search }).rows.map((row) => row.name);
    for (const search of [
      "0532 555 12 34",
      "+90 532 555 12 34",
      "1234",
      "Ali 0532 555 12 34",
      "ali 0532",
    ])
      expect(names(search)).toEqual(["Ali Kaya"]);
    expect(names("ali")).toHaveLength(2);
    expect(names("Demir 1234")).toEqual([]);
    expect(
      service.ledger.summary({ search: "5678" }).map((row) => row.name)
    ).toEqual(["Ali Demir"]);
  });

  test("refusals: unknown contact, second card, code taken, stale version, bad dates", () => {
    const { service, contact } = openService();
    expect(
      refusal(() => service.staff.save({ contactId: missingId() }))
    ).toMatchObject({
      code: "NOT_FOUND",
      reason: "contactUnknown",
      fields: ["contactId"],
    });
    const ali = contact("Ali");
    const first = service.staff.save({ contactId: ali, code: "A1" });
    expect(refusal(() => service.staff.save({ contactId: ali }))).toMatchObject(
      { code: "CONFLICT", reason: "contactHasStaff" }
    );
    expect(
      refusal(() =>
        service.staff.save({ contactId: contact("Veli"), code: " a1 " })
      )
    ).toMatchObject({ code: "CONFLICT", reason: "staffCodeTaken" });
    service.staff.save({ id: first.id, version: 1, title: "Usta" });
    expect(() =>
      service.staff.save({ id: first.id, version: 1, title: "Kalfa" })
    ).toThrow(expect.objectContaining({ code: "VERSION_CONFLICT" }));
    expect(
      refusal(() =>
        service.staff.save({ id: first.id, version: 2, status: "left" })
      )
    ).toMatchObject({ code: "INVALID", reason: "invalid", fields: ["leftOn"] });
    expect(
      refusal(() =>
        service.staff.save({
          id: first.id,
          version: 2,
          hiredOn: "2026-05-01",
          leftOn: "2026-04-01",
        })
      ).fields
    ).toEqual(["leftOn"]);
    service.staff.save({ id: first.id, version: 2, hiredOn: "2026-05-01" });
    // The saved day is merged in: a leaving day before it is refused in the transaction.
    expect(
      refusal(() =>
        service.staff.save({ id: first.id, version: 3, leftOn: "2026-04-01" })
      ).fields
    ).toEqual(["leftOn"]);
    expect(
      refusal(() =>
        service.staff.save({ id: missingId(), version: 1, title: "x" })
      )
    ).toMatchObject({ code: "NOT_FOUND", reason: "staffNotFound" });
    expect(
      refusal(() =>
        service.staff.save({
          contactId: contact("Can"),
          departmentId: missingId(),
        })
      ).fields
    ).toEqual(["departmentId"]);
  });

  test("skills: codes and details, defaults from the skill, a skills-only change moves the version", () => {
    const { service, contact, documents } = openService();
    service.skills.save({ name: "Mekanik" });
    service.skills.save({
      name: "Gaz yetki belgesi",
      code: "gaz",
      kind: "qualification",
      validityMonths: 24,
      documentRequired: true,
    });
    const doc = documents.add("2027-01-01");
    const card = service.staff.save({
      contactId: contact("Ali"),
      skills: [
        "mekanik",
        { code: "gaz", validFrom: "2026-01-31", documentId: doc, level: 3 },
      ],
    });
    expect(card.skills.map((skill) => [skill.code, skill.validUntil])).toEqual([
      ["gaz", "2028-01-31"],
      ["mekanik", null],
    ]);
    const kept = service.staff.save({
      id: card.id,
      version: card.version,
      skills: ["gaz", "mekanik"],
    });
    expect(kept.version).toBe(card.version);
    expect(kept.skills[0]).toMatchObject({
      level: 3,
      documentId: doc,
      validFrom: "2026-01-31",
    });
    const dropped = service.staff.save({
      id: card.id,
      version: card.version,
      skills: ["gaz"],
    });
    expect(dropped.version).toBe(card.version + 1);
    expect(dropped.skills.map((skill) => skill.code)).toEqual(["gaz"]);
    expect(() =>
      service.staff.save({ id: card.id, version: card.version, skills: [] })
    ).toThrow(expect.objectContaining({ code: "VERSION_CONFLICT" }));
    const noted = service.staff.save({
      id: card.id,
      version: dropped.version,
      skills: [{ code: "gaz", note: "yenilenecek", level: null }],
    });
    expect(noted.skills[0]).toMatchObject({ note: "yenilenecek", level: null });
    expect(noted.version).toBe(dropped.version + 1);
  });

  test("a qualification's end follows a new start (renewal); an end given or an open skill stays", () => {
    const { service, contact } = openService();
    service.skills.save({ name: "SRC", code: "src", validityMonths: 60 });
    service.skills.save({ name: "Kaynak", code: "kaynak" });
    const card = service.staff.save({
      contactId: contact("Ali"),
      skills: [{ code: "src", validFrom: "2021-03-01" }, "kaynak"],
    });
    expect(card.skills.find((s) => s.code === "src")?.validUntil).toBe(
      "2026-03-01"
    );
    // Regression: the archive kept the old end, so a new start after it was refused.
    const renewed = service.staff.save({
      id: card.id,
      version: card.version,
      skills: [
        { code: "src", validFrom: "2026-03-02" },
        { code: "kaynak", validFrom: "2026-01-01" },
      ],
    });
    expect(
      renewed.skills.map((s) => [s.code, s.validFrom, s.validUntil])
    ).toEqual([
      ["kaynak", "2026-01-01", null],
      ["src", "2026-03-02", "2031-03-02"],
    ]);
    const given = service.staff.save({
      id: card.id,
      version: renewed.version,
      skills: [
        { code: "src", validFrom: "2026-04-01", validUntil: "2027-01-01" },
      ],
    });
    expect(given.skills[0]?.validUntil).toBe("2027-01-01");
    const cleared = service.staff.save({
      id: card.id,
      version: given.version,
      skills: [{ code: "src", validFrom: null }],
    });
    expect(cleared.skills[0]).toMatchObject({
      validFrom: null,
      validUntil: "2027-01-01",
    });
    const later = service.staff.save({
      id: card.id,
      version: cleared.version,
      skills: [{ code: "src", validFrom: "2027-06-01" }],
    });
    expect(later.skills[0]?.validUntil).toBe("2032-06-01");
    const today = service.staff.save({
      contactId: contact("Veli"),
      skills: ["src"],
    });
    expect(today.skills[0]?.validUntil).toBe("2031-11-12");
    expect(TODAY).toBe("2026-11-12");
  });

  test("skill refusals: unknown codes, an unknown document, an end before the saved start", () => {
    const { service, contact, documents } = openService();
    service.skills.save({ name: "Mekanik" });
    const removed = documents.add();
    documents.remove(removed);
    expect(
      refusal(() =>
        service.staff.save({
          contactId: contact("Ali"),
          skills: [
            "mekanik",
            "yok",
            { code: "mekanik", documentId: missingId() },
            { code: "mekanik", documentId: removed },
          ],
        })
      )
    ).toMatchObject({
      code: "INVALID",
      fields: ["skills", "skills.2.documentId", "skills.3.documentId"],
    });
    const card = service.staff.save({
      contactId: contact("Veli"),
      skills: [{ code: "mekanik", validFrom: "2026-05-01" }],
    });
    expect(
      refusal(() =>
        service.staff.save({
          id: card.id,
          version: card.version,
          skills: [{ code: "mekanik", validUntil: "2026-04-01" }],
        })
      )
    ).toMatchObject({ code: "INVALID", fields: ["skills.0.validUntil"] });
  });

  test("without a documents port a linked id is taken on trust", () => {
    const { service, contact } = openService({}, { ports: false });
    service.skills.save({ name: "Mekanik" });
    const card = service.staff.save({
      contactId: contact("Ali"),
      skills: [{ code: "mekanik", documentId: missingId() }],
    });
    expect(card.skills[0]?.documentId).toBe(missingId());
  });

  test("requires the contacts port", () => {
    expect(() => openService({ contacts: undefined as never })).toThrow(
      TypeError
    );
  });
});

describe("staff reads", () => {
  test("get, byContact, byUser, titles and the list's filters and pages", () => {
    const { service, contact } = openService();
    service.skills.save({ name: "Mekanik" });
    service.skills.save({
      name: "Elektrik",
      code: "elektrik",
      kind: "qualification",
    });
    const unit = service.departments.save({ name: "Atölye" });
    const sub = service.departments.save({ name: "Boya", parentId: unit.id });
    const team = service.departments.save({
      name: "Ekip 1",
      kind: "team",
      parentId: unit.id,
    });
    const names = ["Zeynep", "Çağrı", "Cem", "İlker", "Ömer"];
    const cards = names.map((name, index) =>
      service.staff.save({
        contactId: contact(name),
        title: index % 2 === 0 ? "Usta" : "kalfa",
        departmentId: index < 2 ? unit.id : sub.id,
        employmentType: index === 4 ? "intern" : "employee",
        skills:
          index < 3
            ? [
                "mekanik",
                {
                  code: "elektrik",
                  validUntil: index === 0 ? "2026-01-01" : null,
                },
              ]
            : [],
      })
    );
    service.staff.save({ id: cards[4]!.id, version: 1, status: "suspended" });
    service.teams.add({ teamId: team.id, staffId: cards[1]!.id });
    const names_ = (query = {}) =>
      service.staff.list(query).rows.map((row) => row.name);
    expect(names_()).toEqual(["Cem", "Çağrı", "İlker", "Zeynep"]);
    expect(names_({ status: "all" })).toEqual([
      "Cem",
      "Çağrı",
      "İlker",
      "Ömer",
      "Zeynep",
    ]);
    expect(names_({ status: "suspended" })).toEqual(["Ömer"]);
    expect(names_({ departmentId: sub.id })).toEqual(["Cem", "İlker"]);
    expect(names_({ departmentId: unit.id }).length).toBe(4);
    expect(names_({ teamId: team.id })).toEqual(["Çağrı"]);
    expect(names_({ search: "usta" })).toEqual(["Cem", "Zeynep"]);
    expect(names_({ search: "ilk" })).toEqual(["İlker"]);
    expect(names_({ skills: ["mekanik", "elektrik"] })).toEqual([
      "Cem",
      "Çağrı",
    ]);
    expect(names_({ skills: ["elektrik"], validOn: "2025-12-01" })).toEqual([
      "Cem",
      "Çağrı",
      "Zeynep",
    ]);
    expect(names_({ skills: [] })).toEqual(["Cem", "Çağrı", "İlker", "Zeynep"]);
    expect(names_({ employmentType: "intern", status: "all" })).toEqual([
      "Ömer",
    ]);
    const page = service.staff.list({ offset: 1, limit: 2 });
    expect(page).toMatchObject({ total: 4 });
    expect(page.rows.map((row) => [row.name, row.skills])).toEqual([
      ["Çağrı", ["elektrik", "mekanik"]],
      ["İlker", []],
    ]);
    expect(service.staff.list({ offset: -1, limit: 0 }).rows.length).toBe(4);
    expect(service.staff.list({ search: "yok" })).toEqual({
      rows: [],
      total: 0,
    });
    expect(service.staff.get(cards[0]!.id)?.name).toBe("Zeynep");
    expect(service.staff.get("x")).toBeNull();
    expect(service.staff.get(missingId())).toBeNull();
    expect(service.staff.byContact(cards[0]!.contactId)?.id).toBe(cards[0]!.id);
    expect(service.staff.byContact("x")).toBeNull();
    expect(service.staff.byContact(missingId())).toBeNull();
    expect(service.staff.byUser("")).toBeNull();
    expect(service.staff.byUser("nobody")).toBeNull();
    expect(service.staff.titles()).toEqual(["kalfa", "Usta"]);
  });

  test("the list refuses a wrong query as a programmer's mistake", () => {
    const { service } = openService();
    const bad = [
      { status: "gone" },
      { employmentType: "boss" },
      { departmentId: "x" },
      { teamId: 1 },
      { search: 5 },
      { skills: "mekanik" },
      { skills: [1] },
      { skills: [], validOn: "2026-13-01" },
    ];
    for (const query of bad)
      expect(() => service.staff.list(query as never)).toThrow(TypeError);
  });
});

describe("staff links, names, bin and resolution", () => {
  test("linkUser: one card per user, a known user, unlinking", () => {
    const { service, contact, users, events } = openService();
    const user = users.add();
    const ali = service.staff.save({ contactId: contact("Ali") });
    const veli = service.staff.save({ contactId: contact("Veli") });
    const linked = service.staff.linkUser(ali.id, ali.version, user);
    expect(linked.userId).toBe(user);
    expect(events.at(-1)).toEqual({
      type: "employee.staff.user_linked",
      staffId: ali.id,
      userId: user,
      previousUserId: null,
    });
    expect(service.staff.byUser(user)?.id).toBe(ali.id);
    expect(
      refusal(() => service.staff.linkUser(veli.id, veli.version, user))
    ).toMatchObject({ code: "CONFLICT", reason: "userTaken" });
    expect(
      refusal(() => service.staff.linkUser(veli.id, veli.version, missingId()))
    ).toMatchObject({
      code: "NOT_FOUND",
      reason: "userUnknown",
      fields: ["userId"],
    });
    expect(
      refusal(() => service.staff.linkUser(veli.id, veli.version, "u-1"))
    ).toMatchObject({ code: "INVALID", fields: ["userId"] });
    const unlinked = service.staff.linkUser(ali.id, linked.version, null);
    expect(unlinked.userId).toBeNull();
  });

  test("linkUser without a users port takes any id", () => {
    const { service, contact } = openService({}, { ports: false });
    const ali = service.staff.save({ contactId: contact("Ali") });
    expect(service.staff.linkUser(ali.id, 1, missingId()).userId).toBe(
      missingId()
    );
  });

  test("refreshName copies the contact's new name and sort key", () => {
    const { service, contact, party, events } = openService();
    const id = contact("Ali");
    const card = service.staff.save({ contactId: id });
    expect(service.staff.refreshName(id)?.version).toBe(card.version);
    const saved = party.contacts.get(id as never)!;
    party.contacts.save({
      id: saved.id,
      version: saved.version,
      kind: "employee",
      name: "Zafer",
    } as never);
    const renamed = service.staff.refreshName(id);
    expect(renamed).toMatchObject({ name: "Zafer", version: card.version + 1 });
    expect(events.at(-1)).toMatchObject({
      type: "employee.staff.saved",
      created: false,
    });
    expect(service.staff.refreshName("x")).toBeNull();
    expect(service.staff.refreshName(missingId())).toBeNull();
  });

  test("remove and restore; a card made since for the same contact, code or user keeps it", () => {
    const { service, contact, users, events } = openService();
    const user = users.add();
    const id = contact("Ali");
    const card = service.staff.save({ contactId: id, code: "S1" });
    const linked = service.staff.linkUser(card.id, card.version, user);
    service.staff.remove(card.id, linked.version);
    expect(events.at(-1)).toEqual({
      type: "employee.staff.removed",
      staffId: card.id,
    });
    expect(service.staff.get(card.id)).toBeNull();
    expect(service.staff.get(card.id, { deleted: true })?.id).toBe(card.id);
    expect(refusal(() => service.staff.remove(card.id, 9)).reason).toBe(
      "staffNotFound"
    );
    const other = service.staff.save({ contactId: id, code: "S1" });
    const binned = service.staff.get(card.id, { deleted: true })!;
    expect(
      refusal(() => service.staff.restore(card.id, binned.version)).reason
    ).toBe("contactHasStaff");
    service.staff.remove(other.id, other.version);
    const third = service.staff.save({
      contactId: contact("Veli"),
      code: "s1",
    });
    expect(
      refusal(() => service.staff.restore(card.id, binned.version)).reason
    ).toBe("staffCodeTaken");
    const third2 = service.staff.save({
      id: third.id,
      version: third.version,
      code: null,
    });
    service.staff.linkUser(third.id, third2.version, user);
    expect(
      refusal(() => service.staff.restore(card.id, binned.version)).reason
    ).toBe("userTaken");
    const third3 = service.staff.get(third.id)!;
    service.staff.linkUser(third.id, third3.version, null);
    const restored = service.staff.restore(card.id, binned.version);
    expect(restored.userId).toBe(user);
    expect(events.at(-1)).toEqual({
      type: "employee.staff.restored",
      staff: restored,
    });
    expect(refusal(() => service.staff.restore(missingId(), 1)).reason).toBe(
      "staffNotFound"
    );
  });

  test("resolve answers in the order asked, deleted cards marked, unknown ids left out", () => {
    const { service, contact } = openService();
    service.skills.save({ name: "Mekanik" });
    const ali = service.staff.save({
      contactId: contact("Ali"),
      title: "Usta",
      skills: ["mekanik"],
      color: "#112233",
    });
    const veli = service.staff.save({
      contactId: contact("Veli"),
      status: "suspended",
    });
    service.staff.remove(veli.id, veli.version);
    const resolved = service.staff.resolve([
      veli.id,
      "x",
      missingId(),
      ali.id,
      ali.id,
      5 as never,
    ]);
    expect(resolved).toEqual([
      {
        type: "employee.staff",
        id: veli.id,
        label: "Veli",
        name: "Veli",
        title: "",
        active: false,
        status: "suspended",
        skills: [],
        userId: null,
        color: null,
        deleted: true,
      },
      {
        type: "employee.staff",
        id: ali.id,
        label: "Ali — Usta",
        name: "Ali",
        title: "Usta",
        active: true,
        status: "active",
        skills: ["mekanik"],
        userId: null,
        color: "#112233",
        deleted: false,
      },
    ]);
    expect(() => service.staff.resolve("x" as never)).toThrow(TypeError);
    expect(() =>
      service.staff.resolve(Array.from({ length: 501 }, () => "x"))
    ).toThrow(TypeError);
  });

  test("the list takes several statuses, any of the skills and a sort", () => {
    const { service, contact } = openService();
    const brakes = service.skills.save({ name: "Fren" });
    const engine = service.skills.save({ name: "Motor" });
    const add = (name: string, fields: object) =>
      service.staff.save({ contactId: contact(name), ...fields });
    add("Ali", { hiredOn: "2026-03-01", skills: ["fren"] });
    add("Banu", { status: "suspended", skills: ["motor"] });
    add("Cem", { status: "left", leftOn: "2026-10-01", title: "Usta" });
    const names = (query: object): string[] =>
      service.staff.list(query).rows.map((row) => row.name);
    expect(names({ status: ["suspended", "left"] })).toEqual(["Banu", "Cem"]);
    expect(names({ status: [] })).toEqual([]);
    expect(names({ status: "all", anySkill: [brakes.id, engine.id] })).toEqual([
      "Ali",
      "Banu",
    ]);
    expect(names({ status: "all", sort: "status", direction: "desc" })).toEqual(
      ["Cem", "Banu", "Ali"]
    );
    expect(names({ status: "all", sort: "title" })[0]).toBe("Cem");
    expect(names({ status: "all", sort: "hiredOn" })[0]).toBe("Ali");
    expect(names({ status: "all", sort: "leftOn" })[0]).toBe("Cem");
    for (const bad of [
      { status: ["gone"] },
      { status: 5 },
      { anySkill: "fren" },
      { anySkill: [5] },
      { sort: "salary" },
    ])
      expect(() => service.staff.list(bad as never)).toThrow(TypeError);
  });

  test("an event handler's throw undoes the write", () => {
    const { service, contact } = openService({
      onEvent: () => {
        throw new Error("no");
      },
    });
    const id = contact("Ali");
    expect(() => service.staff.save({ contactId: id })).toThrow("no");
    expect(service.staff.byContact(id)).toBeNull();
  });
});
