import { describe, expect, test } from "vitest";

import { missingId, openService, refusal } from "../support/db";

describe("departments", () => {
  test("save, get, list and tree in Turkish order with staff counts", () => {
    const { service, contact } = openService();
    const top = service.departments.save({
      name: "Servis",
      code: "SRV",
      costCenter: "100",
    });
    expect(top).toMatchObject({
      parentId: null,
      kind: "department",
      code: "SRV",
      costCenter: "100",
      isActive: true,
      note: "",
      version: 1,
    });
    const b = service.departments.save({ name: "Şasi", parentId: top.id });
    const a = service.departments.save({
      name: "Çamurluk",
      parentId: top.id,
      isActive: false,
    });
    const other = service.departments.save({ name: "Muhasebe" });
    service.staff.save({ contactId: contact("Ali"), departmentId: a.id });
    service.staff.save({ contactId: contact("Veli"), departmentId: a.id });
    expect(service.departments.list().map((unit) => unit.name)).toEqual([
      "Muhasebe",
      "Servis",
      "Çamurluk",
      "Şasi",
    ]);
    const tree = service.departments.tree();
    expect(
      tree.map((node) => [node.name, node.depth, node.staffCount])
    ).toEqual([
      ["Muhasebe", 0, 0],
      ["Servis", 0, 0],
    ]);
    expect(
      tree[1]?.children.map((node) => [
        node.name,
        node.depth,
        node.staffCount,
        node.isActive,
      ])
    ).toEqual([
      ["Çamurluk", 1, 2, false],
      ["Şasi", 1, 0, true],
    ]);
    expect(service.departments.get(b.id)?.name).toBe("Şasi");
    expect(service.departments.get(5 as never)).toBeNull();
    expect(service.departments.get(missingId())).toBeNull();
    const moved = service.departments.save({
      id: other.id,
      version: 1,
      parentId: top.id,
      note: "n",
    });
    expect(moved).toMatchObject({
      parentId: top.id,
      note: "n",
      code: null,
      version: 2,
    });
    const kept = service.departments.save({ id: top.id, version: 1 });
    expect(kept).toMatchObject({
      code: "SRV",
      costCenter: "100",
      name: "Servis",
      version: 1,
    });
    const cleared = service.departments.save({
      id: top.id,
      version: 1,
      code: null,
      costCenter: null,
      isActive: false,
    });
    expect(cleared).toMatchObject({
      code: null,
      costCenter: null,
      isActive: false,
    });
  });

  test("refusals: code, unknown parent, cycle, department under a team, kind locks, removal", () => {
    const { service, contact } = openService();
    const top = service.departments.save({ name: "Servis", code: "srv" });
    expect(
      refusal(() => service.departments.save({ name: "X", code: "SRV" }))
    ).toMatchObject({ code: "CONFLICT", reason: "departmentCodeTaken" });
    expect(
      refusal(() =>
        service.departments.save({ name: "X", parentId: missingId() })
      )
    ).toMatchObject({ code: "INVALID", fields: ["parentId"] });
    expect(
      refusal(() => service.departments.save({ id: missingId(), version: 1 }))
    ).toMatchObject({ code: "NOT_FOUND", reason: "departmentNotFound" });
    const child = service.departments.save({ name: "Alt", parentId: top.id });
    expect(
      refusal(() =>
        service.departments.save({ id: top.id, version: 1, parentId: child.id })
      )
    ).toMatchObject({ code: "INVALID", reason: "departmentCycle" });
    expect(
      refusal(() =>
        service.departments.save({ id: top.id, version: 1, parentId: top.id })
      ).reason
    ).toBe("departmentCycle");
    const team = service.departments.save({
      name: "Ekip",
      kind: "team",
      parentId: top.id,
    });
    expect(
      refusal(() => service.departments.save({ name: "D", parentId: team.id }))
    ).toMatchObject({ code: "INVALID", reason: "departmentUnderTeam" });
    const subTeam = service.departments.save({
      name: "Alt ekip",
      kind: "team",
      parentId: team.id,
    });
    expect(
      refusal(() =>
        service.departments.save({
          id: subTeam.id,
          version: 1,
          kind: "department",
        })
      ).reason
    ).toBe("departmentUnderTeam");
    expect(
      refusal(() =>
        service.departments.save({ id: top.id, version: 1, kind: "team" })
      )
    ).toMatchObject({ code: "BLOCKED", reason: "departmentKindLocked" });
    const staff = service.staff.save({ contactId: contact("Ali") });
    service.teams.add({ teamId: subTeam.id, staffId: staff.id });
    const locked = refusal(() =>
      service.departments.save({
        id: subTeam.id,
        version: 1,
        kind: "department",
        parentId: top.id,
      })
    );
    expect(locked).toMatchObject({
      code: "BLOCKED",
      reason: "departmentKindLocked",
    });
    expect(locked.message).toContain("ekipte kişiler var");
    const leaf = service.departments.save({
      name: "Yaprak",
      parentId: child.id,
    });
    const asTeam = service.departments.save({
      id: leaf.id,
      version: 1,
      kind: "team",
    });
    expect(asTeam.kind).toBe("team");
    const back = service.departments.save({
      id: leaf.id,
      version: 2,
      kind: "department",
    });
    expect(back.kind).toBe("department");
    expect(refusal(() => service.departments.remove(top.id, 1))).toMatchObject({
      code: "BLOCKED",
      reason: "departmentHasChildren",
    });
    const withStaff = service.departments.save({ name: "Dolu" });
    service.staff.save({
      contactId: contact("Veli"),
      departmentId: withStaff.id,
    });
    expect(
      refusal(() => service.departments.remove(withStaff.id, 1))
    ).toMatchObject({ code: "BLOCKED", reason: "departmentHasStaff" });
    expect(
      refusal(() => service.departments.remove(subTeam.id, 1))
    ).toMatchObject({ code: "BLOCKED", reason: "departmentHasMembers" });
    expect(
      refusal(() => service.departments.remove(missingId(), 1)).reason
    ).toBe("departmentNotFound");
    service.departments.remove(leaf.id, back.version);
    expect(service.departments.get(leaf.id)).toBeNull();
  });
});

describe("teams", () => {
  test("add, lead, members in order, ofStaff, a binned card's place hidden, remove", () => {
    const { service, contact } = openService();
    const team = service.departments.save({ name: "Ekip A", kind: "team" });
    const team2 = service.departments.save({ name: "Ekip B", kind: "team" });
    const ali = service.staff.save({ contactId: contact("Ali") });
    const cem = service.staff.save({ contactId: contact("Cem") });
    const zey = service.staff.save({ contactId: contact("Zeynep") });
    const a = service.teams.add({ teamId: team.id, staffId: zey.id });
    service.teams.add({ teamId: team.id, staffId: cem.id });
    const lead = service.teams.add({
      teamId: team.id,
      staffId: ali.id,
      isLead: true,
    });
    expect(lead).toMatchObject({
      teamId: team.id,
      staffId: ali.id,
      name: "Ali",
      isLead: true,
      version: 1,
    });
    expect(service.teams.members(team.id).map((m) => m.name)).toEqual([
      "Ali",
      "Cem",
      "Zeynep",
    ]);
    const zLead = service.teams.setLead(a.id, a.version, true);
    expect(zLead).toMatchObject({ isLead: true, version: 2 });
    expect(service.teams.members(team.id).map((m) => m.name)).toEqual([
      "Ali",
      "Zeynep",
      "Cem",
    ]);
    service.teams.add({ teamId: team2.id, staffId: zey.id });
    expect(service.teams.ofStaff(zey.id).map((m) => m.teamId)).toEqual([
      team.id,
      team2.id,
    ]);
    service.staff.remove(cem.id, cem.version);
    expect(service.teams.members(team.id).map((m) => m.name)).toEqual([
      "Ali",
      "Zeynep",
    ]);
    const team2Row = service.departments.get(team2.id)!;
    const zPlaces = service.teams.ofStaff(zey.id);
    service.teams.remove(zPlaces[1]!.id, zPlaces[1]!.version);
    service.departments.remove(team2.id, team2Row.version);
    expect(service.teams.ofStaff(zey.id).length).toBe(1);
    expect(service.teams.members("x")).toEqual([]);
    expect(service.teams.ofStaff("x")).toEqual([]);
  });

  test("refusals: not a team, a second place, unknown records, a wrong lead flag", () => {
    const { service, contact } = openService();
    const unit = service.departments.save({ name: "Birim" });
    const team = service.departments.save({ name: "Ekip", kind: "team" });
    const ali = service.staff.save({ contactId: contact("Ali") });
    expect(
      refusal(() => service.teams.add({ teamId: unit.id, staffId: ali.id }))
    ).toMatchObject({ code: "INVALID", reason: "teamNotTeam" });
    service.teams.add({ teamId: team.id, staffId: ali.id });
    expect(
      refusal(() => service.teams.add({ teamId: team.id, staffId: ali.id }))
    ).toMatchObject({ code: "CONFLICT", reason: "teamMemberExists" });
    expect(
      refusal(() =>
        service.teams.add({ teamId: team.id, staffId: missingId() })
      ).reason
    ).toBe("staffNotFound");
    expect(
      refusal(() => service.teams.add({ teamId: missingId(), staffId: ali.id }))
        .reason
    ).toBe("departmentNotFound");
    expect(
      refusal(() => service.teams.add({ teamId: "x", staffId: "" }))
    ).toMatchObject({ code: "INVALID", fields: ["teamId", "staffId"] });
    expect(
      refusal(() => service.teams.setLead(missingId(), 1, true))
    ).toMatchObject({ code: "NOT_FOUND", reason: "teamMemberNotFound" });
    expect(refusal(() => service.teams.remove(missingId(), 1)).reason).toBe(
      "teamMemberNotFound"
    );
    expect(() => service.teams.setLead(missingId(), 1, "yes" as never)).toThrow(
      TypeError
    );
  });
});
