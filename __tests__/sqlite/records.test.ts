import { describe, expect, test } from "vitest";

import { staffRecord } from "../../lib/sqlite";
import type { StaffRecordChange } from "../../lib/sqlite";
import { missingId, refusal, TODAY } from "../support/db";
import { openRecords } from "../support/record";

const STAFF = "staff.employee";
const SKILL = "staff.skill";

describe("the staff record", () => {
  test("a new person: a contact of their own, the card and a place in the plan", () => {
    const world = openRecords();
    const brakes = world.save(SKILL, { name: "Fren" });
    const row = world.save(STAFF, {
      name: "Ali Yılmaz",
      title: "Usta",
      phone: "0532 111 22 33",
      hired_on: "2026-11-01",
      skills: [brakes.id],
      color: "#aabbcc",
      note: "Sabah",
      is_planned: true,
    });
    expect(row).toMatchObject({
      version: 1,
      name: "Ali Yılmaz",
      title: "Usta",
      phone: "+905321112233",
      hired_on: "2026-11-01",
      left_on: null,
      skills: [brakes.id],
      color: "#aabbcc",
      note: "Sabah",
      active: true,
      is_planned: true,
    });
    expect(world.planning.places).toMatchObject([
      {
        personId: row.id,
        name: "Ali Yılmaz",
        skills: ["fren"],
        attributes: { phone: "+905321112233" },
      },
    ]);
    const contactId = world.service.staff.get(row.id)?.contactId as never;
    expect(world.party.contacts.get(contactId)).toMatchObject({
      kind: "employee",
      entity: "person",
    });
  });

  test("a save keeps what the form does not have", () => {
    const world = openRecords();
    const brakes = world.save(SKILL, { name: "Fren" });
    const { id } = world.save(STAFF, {
      name: "Ali",
      title: "Usta",
      phone: "0532 111 22 33",
      hired_on: "2026-11-01",
      skills: [brakes.id],
      color: "#aabbcc",
      note: "Sabah",
    });
    // What the record never shows: the number, the unit's place, the skill's own details.
    const card = world.service.staff.get(id);
    const full = world.service.staff.save({
      id,
      version: card?.version as number,
      code: "P-1",
      employmentType: "freelancer",
      skills: [{ code: "fren", level: 4, validFrom: "2026-11-02" }],
    });
    const user = world.users.add();
    const linked = world.service.staff.linkUser(id, full.version, user);
    const row = world.save(STAFF, {
      id,
      version: linked.version,
      name: "Veli",
    });
    expect(row).toMatchObject({
      name: "Veli",
      title: "Usta",
      phone: "+905321112233",
      hired_on: "2026-11-01",
      skills: [brakes.id],
      color: "#aabbcc",
      note: "Sabah",
      active: true,
    });
    expect(world.service.staff.get(id)).toMatchObject({
      code: "P-1",
      employmentType: "freelancer",
      userId: user,
      skills: [{ level: 4, validFrom: "2026-11-02" }],
    });
    expect(
      world.save(STAFF, { id, version: row.version, phone: null, note: null })
    ).toMatchObject({ name: "Veli", phone: null, note: null });
  });

  test("a suspended card stays suspended until the field changes", () => {
    const world = openRecords();
    const { id, version } = world.save(STAFF, { name: "Ali" });
    const card = world.service.staff.save({ id, version, status: "suspended" });
    const read = world.save(STAFF, {
      id,
      version: card.version,
      title: "Kalfa",
      active: false,
    });
    expect(read.active).toBe(false);
    expect(world.service.staff.get(id)).toMatchObject({
      status: "suspended",
      leftOn: null,
    });
    world.save(STAFF, { id, version: read.version, active: true });
    expect(world.service.staff.get(id)?.status).toBe("active");
  });

  test("leaving and coming back", () => {
    const world = openRecords();
    const gone = world.save(STAFF, { name: "Ali", active: false });
    expect(gone).toMatchObject({ active: false, left_on: TODAY });
    const given = world.save(STAFF, {
      name: "Veli",
      hired_on: "2026-01-01",
      active: false,
      left_on: "2026-10-31",
    });
    expect(given.left_on).toBe("2026-10-31");
    // A later save of the card keeps the day.
    const kept = world.save(STAFF, {
      id: given.id,
      version: given.version,
      active: false,
      title: "Usta",
    });
    expect(kept).toMatchObject({ active: false, left_on: "2026-10-31" });
    // Back at work, the old day the form still carries goes; a new one is a planned leaving.
    const back = world.save(STAFF, {
      id: kept.id,
      version: kept.version,
      active: true,
      left_on: "2026-10-31",
    });
    expect(back).toMatchObject({ active: true, left_on: null });
    const planned = world.save(STAFF, {
      id: back.id,
      version: back.version,
      left_on: "2026-12-31",
    });
    expect(planned).toMatchObject({ active: true, left_on: "2026-12-31" });
    expect(
      world.save(STAFF, {
        id: planned.id,
        version: planned.version,
        active: false,
      }).left_on
    ).toBe("2026-12-31");
  });

  test("the list sorts by each column and filters by any of the skills", () => {
    const world = openRecords();
    const [brakes, engine] = ["Fren", "Motor"].map((name) =>
      world.save(SKILL, { name })
    ) as unknown as [{ id: string }, { id: string }];
    world.save(STAFF, {
      name: "Çiğdem",
      title: "Usta",
      hired_on: "2026-03-01",
      skills: [brakes.id],
    });
    world.save(STAFF, {
      name: "Ali",
      hired_on: "2026-05-01",
      skills: [engine.id],
    });
    const gone = world.save(STAFF, {
      name: "Şule",
      title: "Çırak",
      active: false,
    });
    const names = (input: object): unknown[] =>
      world.list(STAFF, input).rows.map((row) => row.name);
    const sorted = (field: string, direction = "asc"): unknown[] =>
      names({ sort: { field, direction } });
    expect(names({})).toEqual(["Ali", "Çiğdem", "Şule"]);
    expect(sorted("name", "desc")).toEqual(["Şule", "Çiğdem", "Ali"]);
    // Without a value last, either way.
    expect(sorted("title")).toEqual(["Şule", "Çiğdem", "Ali"]);
    expect(sorted("title", "desc")).toEqual(["Çiğdem", "Şule", "Ali"]);
    expect(sorted("hired_on")).toEqual(["Çiğdem", "Ali", "Şule"]);
    expect(sorted("left_on")).toEqual(["Şule", "Ali", "Çiğdem"]);
    expect(sorted("active")[0]).toBe("Şule");
    expect(sorted("active", "desc")[2]).toBe("Şule");
    expect(names({ filters: { skills: [brakes.id, engine.id] } })).toEqual([
      "Ali",
      "Çiğdem",
    ]);
    expect(names({ filters: { active: false } })).toEqual(["Şule"]);
    expect(names({ filters: { active: true }, search: "çiğ" })).toEqual([
      "Çiğdem",
    ]);
    expect(world.list(STAFF, { limit: 1 })).toMatchObject({ total: 3 });
    world.call(`${STAFF}:remove`, { id: gone.id, version: gone.version });
    expect(world.list(STAFF).total).toBe(2);
    expect(world.staff.get(gone.id)).toBeNull();
    expect(
      world.staff.restore({ id: gone.id, version: gone.version + 1 })
    ).toMatchObject({ name: "Şule", active: false });
  });

  test("the plan follows a new name; a person in it is not taken out here", () => {
    const world = openRecords();
    const row = world.save(STAFF, { name: "Ali", is_planned: false });
    expect(row.is_planned).toBe(false);
    const planned = world.save(STAFF, {
      id: row.id,
      version: row.version,
      is_planned: true,
    });
    expect(world.planning.places).toMatchObject([
      { name: "Ali", attributes: {} },
    ]);
    const renamed = world.save(STAFF, {
      id: row.id,
      version: planned.version,
      name: "Ali Usta",
      is_planned: false,
    });
    expect(renamed.is_planned).toBe(true);
    expect(world.planning.places[0]).toMatchObject({
      name: "Ali Usta",
      version: 2,
    });
  });

  test("an emptied leaving day is taken off", () => {
    const world = openRecords();
    const { id } = world.save(STAFF, { name: "Ali", left_on: "2026-12-31" });
    expect(
      world.save(STAFF, { id, version: 1, name: "Ali", left_on: null }).left_on
    ).toBeNull();
  });

  test("a refusal names the record's field", () => {
    const world = openRecords();
    const { id, version } = world.save(STAFF, {
      name: "Ali",
      hired_on: "2026-11-01",
    });
    expect(
      world.refused(`${STAFF}:save`, {
        id,
        version,
        active: false,
        left_on: "2026-10-01",
      })
    ).toEqual({ code: "INVALID", reason: "invalid", fields: ["left_on"] });
    expect(
      world.refused(`${STAFF}:save`, { id, version, color: "mavi" }).fields
    ).toEqual(["color"]);
    expect(
      world.refused(`${STAFF}:save`, { name: "Veli", skills: [missingId()] })
    ).toMatchObject({ reason: "skillNotFound", fields: ["skills"] });
    // Two ids of one skill reach the service as one code twice.
    const { id: skill } = world.save(SKILL, { name: "Fren" });
    expect(
      refusal(() =>
        world.staff.save(
          {
            id: null,
            version: null,
            values: { name: "Veli", skills: [skill, skill] },
          },
          null
        )
      ).fields
    ).toEqual(["skills"]);
    expect(world.party.contacts.list({ query: "Veli" }).total).toBe(0);
    expect(
      refusal(() => {
        world.staff.save(
          { id: missingId(), version: 1, values: {} },
          {
            id: missingId(),
            version: 1,
          }
        );
      }).reason
    ).toBe("staffNotFound");
  });

  test("a card whose contact was removed on its own is still read", () => {
    const world = openRecords();
    const { id, version } = world.save(STAFF, { name: "Ali" });
    const contactId = world.service.staff.get(id)?.contactId as never;
    world.party.contacts.remove(contactId, 1);
    expect(world.staff.get(id)).toMatchObject({ name: "Ali", phone: null });
    expect(
      world.refused(`${STAFF}:save`, { id, version, name: "Veli" }).fields
    ).toEqual(["name"]);
    world.staff.undoInsert({ id, version });
    expect(world.staff.get(id)).toBeNull();
  });

  test("an added card is taken back with its contact, unless its account is in use", () => {
    const taken: string[] = [];
    const world = openRecords({
      extra: { undoInsert: (staffId) => taken.push(staffId) },
    });
    const { id, version } = world.save(STAFF, { name: "Ali" });
    const contactId = world.service.staff.get(id)?.contactId as never;
    const salary = world.service.ledger.setSalary({
      staffId: id,
      validFrom: "2026-11",
      amount: 100,
    });
    const undo = () => {
      world.staff.undoInsert({ id, version });
    };
    expect(refusal(undo)).toMatchObject({
      code: "BLOCKED",
      reason: "staffInUse",
    });
    world.service.ledger.removeSalary(salary.id, salary.version);
    const entry = world.service.ledger.record({
      staffId: id,
      kind: "tip",
      date: TODAY,
      amount: 100,
    });
    expect(refusal(undo).reason).toBe("staffInUse");
    world.service.ledger.remove(entry.id, entry.version);
    expect(taken).toEqual([]);
    undo();
    expect(taken).toEqual([id]);
    expect(world.party.contacts.get(contactId)).toBeNull();
  });

  test("an engine's own fields beside the package's, and no plan", () => {
    const sides = new Map<string, unknown>();
    const changes: StaffRecordChange[] = [];
    const world = openRecords();
    const record = staffRecord(world.data, world.service, {
      contacts: world.party.contacts,
      extra: {
        read: (card) => ({ role: sides.get(card.id) ?? null }),
        save: (staffId, change) => {
          changes.push(change);
          sides.set(staffId, change.value("role"));
        },
      },
    });
    const id = record.save(
      { id: null, version: null, values: { name: "Ali", role: "fönçü" } },
      null
    );
    const row = record.get(id);
    expect(row).toMatchObject({ role: "fönçü" });
    expect(row).not.toHaveProperty("is_planned");
    record.save({ id, version: 1, values: { title: "Usta" } }, row);
    expect(record.get(id)).toMatchObject({ role: "fönçü", title: "Usta" });
    expect(changes[0]?.value("title")).toBeNull();
    expect(changes[1]).toMatchObject({
      values: { title: "Usta" },
      card: { name: "Ali" },
    });
    // Without a hook of its own the engine's undo is the package's.
    record.undoInsert({ id, version: 2 });
    expect(record.get(id)).toBeNull();
  });
});

describe("the skill record", () => {
  test("adds, changes only what is given, lists and removes", () => {
    const world = openRecords();
    const src = world.save(SKILL, {
      name: "SRC belgesi",
      kind: "qualification",
      document_required: true,
      validity_months: 60,
      note: "Karayolu",
    });
    expect(src).toMatchObject({
      code: "src-belgesi",
      kind: "qualification",
      document_required: true,
      validity_months: 60,
      active: true,
      note: "Karayolu",
    });
    const renamed = world.save(SKILL, {
      id: src.id,
      version: src.version,
      name: "SRC",
      code: null,
    });
    expect(renamed).toMatchObject({
      code: "src-belgesi",
      name: "SRC",
      document_required: true,
      validity_months: 60,
      note: "Karayolu",
    });
    expect(
      world.save(SKILL, {
        id: src.id,
        version: renamed.version,
        code: "src",
        validity_months: null,
      })
    ).toMatchObject({ code: "src", name: "SRC", validity_months: null });
    world.save(SKILL, { name: "Fren", code: "zfren" });
    const codes = (input: object): unknown[] =>
      world.list(SKILL, input).rows.map((row) => row.code);
    expect(codes({})).toEqual(["zfren", "src"]);
    expect(codes({ sort: { field: "code", direction: "asc" } })).toEqual([
      "src",
      "zfren",
    ]);
    expect(codes({ sort: { field: "code", direction: "desc" } })).toEqual([
      "zfren",
      "src",
    ]);
    world.save(SKILL, { name: "Akü", code: "aku" });
    expect(codes({ sort: { field: "code", direction: "asc" } })).toEqual([
      "aku",
      "src",
      "zfren",
    ]);
    expect(codes({ search: "FREN" })).toEqual(["zfren"]);
    expect(codes({ filters: { kind: ["qualification"] } })).toEqual(["src"]);
    expect(
      world.refused(`${SKILL}:save`, { name: "X", validity_months: 601 }).fields
    ).toEqual(["validity_months"]);
    world.call(`${SKILL}:remove`, { id: src.id, version: 3 });
    expect(world.list(SKILL).total).toBe(2);
    expect(world.call(`${SKILL}:get`, src.id)).toMatchObject({ ok: false });
  });

  test("one out of use is kept, and listed when asked for", () => {
    const world = openRecords();
    const { id, version } = world.save(SKILL, { name: "Fren" });
    world.save(SKILL, { id, version, active: false });
    expect(world.list(SKILL).total).toBe(0);
    expect(world.list(SKILL, { filters: { active: false } }).total).toBe(1);
    expect(world.list(SKILL, { filters: { active: true } }).total).toBe(0);
    const all = openRecords({}, { all: true }, world);
    expect(all.list(SKILL).rows).toMatchObject([{ active: false }]);
    // Held by a card, it stays through the card's saves.
    const row = world.save(STAFF, { name: "Ali", skills: [id] });
    expect(
      world.save(STAFF, { id: row.id, version: row.version, title: "Usta" })
        .skills
    ).toEqual([id]);
    expect(
      world.refused(`${SKILL}:remove`, { id, version: version + 1 }).reason
    ).toBe("skillInUse");
  });
});
