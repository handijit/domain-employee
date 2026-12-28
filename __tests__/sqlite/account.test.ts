import { renderDocument } from "@handijitcom/doc-template";
import { describe, expect, test } from "vitest";

import {
  staffAccountChannels,
  staffAccountOperations,
  staffStatementTemplate,
} from "../../lib/index";
import type { StaffAccountView, StaffPerson } from "../../lib/index";
import { openAccount, tl } from "../support/account";
import { missingId, refusal } from "../support/db";

const DECEMBER = Date.parse("2026-12-15T09:00:00.000Z");

const hire = (
  world: ReturnType<typeof openAccount>,
  input: object = {}
): string =>
  world.call<{ id: string }>("personnel.staff.create", {
    name: "Cemal Usta",
    title: "Usta",
    phone: "0532 111 22 33",
    hiredOn: "2026-12-01",
    salary: tl(30_000),
    isPlanned: true,
    ...input,
  }).id;

describe("the account of a month", () => {
  test("salary, advance, own and business expense, salary payment and a removal", () => {
    const world = openAccount({ start: DECEMBER });
    const usta = hire(world);
    const person = world.call<StaffPerson>("personnel.person", { staff: usta });
    expect(person).toMatchObject({
      card: { name: "Cemal Usta", title: "Usta", phone: "+905321112233" },
      monthlySalary: tl(30_000),
      resource: { name: "Cemal Usta", dailyCapacityMin: null },
      figures: {
        entitlement: tl(30_000),
        paid: 0,
        remaining: tl(30_000),
        carried: 0,
      },
    });
    expect(world.planning.places[0]).toMatchObject({
      personId: usta,
      attributes: { phone: "+905321112233" },
    });

    const advance = world.call<{ id: string; movement: string }>(
      "personnel.payment.record",
      {
        staff: usta,
        kind: "advance",
        amount: tl(5_000),
        date: "2026-12-10",
        method: "cash",
      }
    );
    expect(advance.movement).toBe(world.money.posted[0]?.id);
    expect(
      world.call("personnel.expense.record", {
        staff: usta,
        paidBy: "staff",
        expenseType: "job",
        amount: tl(400),
        date: "2026-12-12",
        method: "cash",
        description: " Hırdavat ",
      })
    ).toMatchObject({ movement: null });
    world.call("personnel.expense.record", {
      staff: usta,
      paidBy: "business",
      expenseType: "meal",
      amount: tl(1_200),
      date: "2026-12-15",
      method: "cash",
    });
    world.call("personnel.payment.record", {
      staff: usta,
      kind: "salary_payment",
      amount: tl(25_400),
      date: "2026-12-15",
      method: "transfer",
      description: "Aralık",
    });
    const ledger = world.call<StaffAccountView>("personnel.ledger", {
      staff: usta,
      month: "2026-12",
    });
    expect(ledger.opening).toBe(0);
    expect(world.movesOf(ledger)).toEqual([
      ["salary", tl(30_000), tl(30_000)],
      ["advance", -tl(5_000), tl(25_000)],
      ["own_expense", tl(400), tl(25_400)],
      ["business_expense", 0, tl(25_400)],
      ["salary_payment", -tl(25_400), 0],
    ]);
    expect(ledger.rows[0]).toMatchObject({
      id: null,
      kindLabel: "Maaş",
      isRemovable: false,
    });
    expect(ledger.rows[2]).toMatchObject({
      kindLabel: "Kendi cebinden masraf",
      expenseType: "İş masrafı",
      description: "Hırdavat",
      paymentMethod: null,
      method: null,
    });
    expect(ledger.rows[3]).toMatchObject({
      kindLabel: "İşletme masrafı",
      expenseType: "Yemek",
      paymentMethod: "Nakit",
      method: "cash",
      isRemovable: true,
    });
    expect(ledger.totals).toEqual({
      entitlement: tl(30_400),
      paid: tl(30_400),
      businessExpenses: tl(1_200),
      rentCharged: 0,
      rentPaid: 0,
      remaining: 0,
    });

    // Each movement of money names its kind, the person and what it was for.
    expect(
      world.money.posted.map(({ direction, method, amount, description }) => [
        direction,
        method,
        amount,
        description,
      ])
    ).toEqual([
      ["out", "cash", tl(5_000), "Avans / ara ödeme · Cemal Usta"],
      ["out", "cash", tl(1_200), "İşletme masrafı · Cemal Usta · Yemek"],
      ["out", "transfer", tl(25_400), "Maaş ödemesi · Cemal Usta · Aralık"],
    ]);
    expect(world.money.posted[0]).toMatchObject({
      partyName: "Cemal Usta",
      category: "Personel",
      date: "2026-12-10",
      sourceType: "employee.ledger_entry",
      sourceId: advance.id,
    });

    const row = ledger.rows[1];
    expect(
      world.call("personnel.entry.remove", {
        id: row?.id,
        version: row?.version,
      })
    ).toEqual({});
    expect(world.money.reversed).toEqual([
      {
        id: advance.movement,
        reason: "Avans / ara ödeme silindi · Cemal Usta",
      },
    ]);
    expect(world.call("personnel.summary", { month: "2026-12" })).toEqual({
      month: "2026-12",
      rows: [
        {
          id: usta,
          name: "Cemal Usta",
          title: "Usta",
          monthlySalary: tl(30_000),
          entitlement: tl(30_400),
          rentCharged: 0,
          paid: tl(25_400),
          remaining: tl(5_000),
        },
      ],
      counts: { active: 1, left: 0 },
    });
    expect(
      world.call<StaffPerson>("personnel.person", {
        staff: usta,
        month: "2027-01",
      }).figures
    ).toMatchObject({
      carried: tl(5_000),
      entitlement: tl(30_000),
      remaining: tl(35_000),
    });
    expect(world.undone).toEqual(["Personel eklendi"]);
  });

  test("money of a day that has not come is refused under its day", () => {
    const world = openAccount({ start: DECEMBER, ops: { rent: true } });
    const usta = hire(world);
    const ahead = {
      staff: usta,
      amount: tl(1),
      date: "2026-12-16",
      method: "cash",
    };
    for (const [channel, input] of [
      ["personnel.payment.record", { ...ahead, kind: "advance" }],
      [
        "personnel.expense.record",
        { ...ahead, paidBy: "business", expenseType: "meal" },
      ],
      ["personnel.rent.receive", ahead],
    ] as const)
      expect(world.refused(channel, input)).toEqual({
        code: "INVALID",
        reason: "futurePayment",
        fields: ["date"],
      });
    expect(world.money.posted).toEqual([]);
  });

  test("a question answered with yes reaches the till, and is no part of the entry", () => {
    const world = openAccount({ start: DECEMBER, ops: { rent: true } });
    const usta = hire(world);
    const common = {
      staff: usta,
      amount: tl(500),
      date: "2026-12-01",
      method: "cash",
    };
    const channels = [
      ["personnel.payment.record", { ...common, kind: "advance" }],
      [
        "personnel.expense.record",
        { ...common, paidBy: "business", expenseType: "meal" },
      ],
      ["personnel.rent.receive", common],
    ] as const;
    world.money.state.holds = tl(100);
    for (const [channel, input] of channels) {
      expect(world.answer(channel, input)).toMatchObject({
        ok: false,
        details: { accept: "shortBalance", field: "amount" },
      });
      expect(world.answer(channel, { ...input, accept: "x" })).toMatchObject({
        fields: [{ field: "accept" }],
      });
    }
    expect(world.service.ledger.entries({ staffId: usta }).total).toBe(0);
    for (const [channel, input] of channels)
      world.call(channel, { ...input, accept: ["shortBalance"] });
    expect(world.money.posted.map((each) => each.accept)).toEqual([
      ["shortBalance"],
      ["shortBalance"],
      ["shortBalance"],
    ]);
    world.money.state.holds = Infinity;
    world.call(...channels[0]);
    expect(world.money.posted.at(-1)).not.toHaveProperty("accept");
  });

  test("an entry an earlier version took for a day ahead is removed, its money too", () => {
    const world = openAccount({ start: DECEMBER });
    const usta = hire(world);
    const entry = world.account.post({
      staffId: usta,
      kind: "advance",
      amount: tl(5),
      date: "2030-01-01",
      paymentMethod: "cash",
      sourceType: "old.version",
      sourceId: "1",
    });
    world.data.db
      .prepare(
        "UPDATE employee_ledger_entry SET source_type = NULL, source_id = NULL"
      )
      .run();
    world.account.removeEntry(entry.id, entry.version);
    expect(world.service.ledger.entries({ staffId: usta }).total).toBe(0);
    expect(world.money.reversed).toHaveLength(1);
  });

  test("a card without entries goes with its salary and comes back; one with an entry stays", () => {
    const world = openAccount({ start: DECEMBER });
    const usta = hire(world);
    const { version } = world.service.staff.get(usta)!;
    world.account.removeStaff(usta, version);
    expect(world.account.summary().rows).toEqual([]);
    const back = world.service.staff.restore(usta, version + 1);
    expect(world.account.person(usta).monthlySalary).toBe(tl(30_000));
    world.account.pay({
      staffId: usta,
      kind: "advance",
      amount: tl(1),
      date: "2026-12-15",
      method: "cash",
    });
    expect(
      refusal(() => {
        world.account.removeStaff(usta, back.version);
      })
    ).toMatchObject({ code: "BLOCKED", reason: "staffHasEntries" });
  });

  test("a period's commission comes off everybody, and only that period's", () => {
    const world = openAccount({ start: DECEMBER });
    const [one, two] = [hire(world), hire(world, { name: "Ali" })];
    const post = (periodId: string) => {
      world.account.postCommission({
        periodId,
        label: "Kasım 2026",
        endsOn: "2026-11-30",
        lines: [
          { staffId: one, amount: tl(10) },
          { staffId: two, amount: tl(20) },
        ],
      });
    };
    post("p1");
    post("p10");
    expect(world.account.unpostCommission({ periodId: "p1" })).toBe(2);
    expect(world.account.unpostCommission({ periodId: "p1" })).toBe(0);
    expect(world.service.ledger.entries({ staffId: one }).total).toBe(1);
    // The month may be approved and posted again.
    post("p1");
    expect(world.service.ledger.entries({ staffId: two }).total).toBe(2);
  });

  test("a closed till undoes the entry with its movement", () => {
    const world = openAccount({ start: DECEMBER });
    const usta = hire(world);
    world.money.state.isOpen = false;
    expect(() =>
      world.account.pay({
        staffId: usta,
        kind: "advance",
        amount: 100,
        date: "2026-12-15",
        method: "cash",
      })
    ).toThrow("the till is closed");
    expect(world.service.ledger.entries({ staffId: usta }).total).toBe(0);
  });

  test("a correction counts today in this month and on the first day of another", () => {
    const world = openAccount({ start: DECEMBER });
    const usta = hire(world, { isPlanned: false, hiredOn: "2026-11-10" });
    expect(world.planning.places).toEqual([]);
    for (const month of ["2026-12", "2026-11"])
      world.call("personnel.adjust", {
        staff: usta,
        month,
        amount: -tl(15_000),
        description: "Kıst maaş",
      });
    const view = world.account.ledger(usta);
    expect(
      view.rows.filter((row) => row.id !== null).map((row) => row.date)
    ).toEqual(["2026-11-01", "2026-12-15"]);
    expect(view).toMatchObject({ month: null, from: "2026-11", to: "2026-12" });
    expect(world.undone.at(-1)).toBe("Düzeltme girildi");
  });

  test("salaries are set, replaced under their version and removed", () => {
    const world = openAccount({ start: DECEMBER });
    const usta = hire(world, { hiredOn: "2026-11-10" });
    const raise = { staff: usta, validFrom: "2026-12", amount: tl(32_000) };
    const saved = world.call<{ id: string; version: number }>(
      "personnel.pay.set",
      { ...raise, note: "Zam" }
    );
    expect(
      world.call<StaffPerson>("personnel.person", { staff: usta }).salaries
    ).toMatchObject([
      { validFrom: "2026-12", amount: tl(32_000), note: "Zam" },
      { validFrom: "2026-11", amount: tl(30_000) },
    ]);
    expect(world.refused("personnel.pay.set", raise)).toMatchObject({
      code: "CONFLICT",
      reason: "salaryExists",
    });
    const again = world.call<{ version: number }>("personnel.pay.set", {
      ...raise,
      version: saved.version,
      amount: tl(33_000),
    });
    expect(again.version).toBe(saved.version + 1);
    world.call("personnel.pay.remove", {
      id: saved.id,
      version: again.version,
    });
    expect(
      world.call<StaffPerson>("personnel.person", { staff: usta }).monthlySalary
    ).toBe(tl(30_000));
    expect(world.undone.slice(-2)).toEqual(["Maaş kaydedildi", "Maaş silindi"]);
  });

  test("the list: those who left apart, a search, and a card beyond the first page", () => {
    const world = openAccount({ start: DECEMBER });
    const ids = Array.from({ length: 501 }, (_, index) =>
      world.service.staff.save({
        contactId: world.contact(`Kişi ${String(index).padStart(3, "0")}`),
        title: "Çırak",
      })
    );
    const last = ids[500] as (typeof ids)[number];
    world.service.staff.save({
      id: last.id,
      version: last.version,
      status: "left",
      leftOn: "2026-12-10",
    });
    expect(world.account.summary({ status: "left" })).toMatchObject({
      rows: [{ id: last.id, title: "Çırak", monthlySalary: null }],
      counts: { active: 500, left: 1 },
    });
    expect(
      world
        .call<{ rows: { name: string }[] }>("personnel.summary", {
          search: " 499 ",
        })
        .rows.map((row) => row.name)
    ).toEqual(["Kişi 499"]);
  }, 30_000);

  test("a long service is read over its last twenty years, a later joining as this month", () => {
    const world = openAccount({ start: DECEMBER });
    const veteran = hire(world, { hiredOn: "2000-01-03", salary: tl(1_000) });
    const long = world.account.ledger(veteran);
    expect(long).toMatchObject({ from: "2007-01", opening: tl(1_000) * 84 });
    expect(long.rows).toHaveLength(240);
    const next = hire(world, { name: "Yeni", hiredOn: "2027-02-01" });
    expect(world.account.ledger(next)).toMatchObject({
      from: "2026-12",
      to: "2026-12",
      opening: 0,
      rows: [],
    });
    expect(world.account.person(next).monthlySalary).toBeNull();
    const bare = world.service.staff.save({
      contactId: world.contact("Çırak"),
    });
    expect(world.account.ledger(bare.id)).toMatchObject({
      from: "2026-12",
      rows: [],
    });
  });

  test("a contact removed on its own and a program without a plan", () => {
    const world = openAccount({
      start: DECEMBER,
      account: { planning: undefined } as never,
    });
    const usta = hire(world, { phone: undefined, title: undefined });
    const contact = world.party.contacts.get(
      world.service.staff.get(usta)?.contactId as never
    );
    world.party.contacts.remove(
      contact?.id as never,
      contact?.version as number
    );
    expect(world.account.person(usta)).toMatchObject({
      card: { phone: "", title: "" },
      resource: null,
    });
  });
});

describe("tips and the rent of a place", () => {
  test("S06: a mixed usta: rent, commission, tip, advance, then the rent paid in", () => {
    const world = openAccount({
      start: Date.parse("2026-12-01T06:00:00.000Z"),
      ops: { rent: true },
    });
    const usta = hire(world, { salary: 0 });
    const rent = {
      staffId: usta,
      kind: "rent_charge" as const,
      date: "2026-12-01",
      amount: tl(8_000),
      sourceType: "salon.rent_charge",
      sourceId: `${usta}:2026-12`,
    };
    expect(world.account.postOnce(rent)?.effect).toBe(-tl(8_000));
    // The job runs again at the next start: the month's rent is there already.
    expect(world.account.postOnce(rent)).toBeNull();
    expect(refusal(() => world.account.post(rent)).reason).toBe(
      "ledgerSourceTaken"
    );
    expect(world.account.person(usta).figures.remaining).toBe(-tl(8_000));

    world.setNow("2026-12-12T09:00:00.000Z");
    world.account.pay({
      staffId: usta,
      kind: "advance",
      amount: tl(1_000),
      date: "2026-12-10",
      method: "cash",
    });
    world.account.post({
      staffId: usta,
      kind: "tip",
      date: "2026-12-12",
      amount: tl(400),
      sourceType: "salon.tip",
      sourceId: "t1",
    });
    world.account.postCommission({
      periodId: "p1",
      label: "Aralık 2026",
      endsOn: "2026-12-31",
      lines: [
        { staffId: usta, amount: tl(6_000) },
        { staffId: missingId(), amount: 0 },
      ],
    });
    expect(world.account.person(usta).figures).toEqual({
      month: "2026-12",
      entitlement: tl(6_400),
      paid: tl(1_000),
      businessExpenses: 0,
      rentCharged: tl(8_000),
      rentPaid: 0,
      remaining: -tl(2_600),
      carried: 0,
    });

    world.setNow("2027-01-05T09:00:00.000Z");
    expect(
      world.call("personnel.rent.receive", {
        staff: usta,
        amount: tl(2_600),
        date: "2027-01-05",
        method: "cash",
      })
    ).toMatchObject({ movement: world.money.posted[1]?.id });
    expect(world.money.posted[1]).toMatchObject({
      direction: "in",
      amount: tl(2_600),
      description: "Kira tahsilatı · Cemal Usta",
    });
    const view = world.account.ledger(usta);
    expect(
      view.rows.map((row) => [row.kindLabel, row.signed, row.isRemovable])
    ).toEqual([
      ["Koltuk kirası", -tl(8_000), false],
      ["Avans / ara ödeme", -tl(1_000), true],
      ["Bahşiş", tl(400), false],
      ["Usta primi", tl(6_000), false],
      ["Kira tahsilatı", tl(2_600), true],
    ]);
    expect(view.rows[3]?.description).toBe("Usta primi · Aralık 2026");
    expect(view.totals).toMatchObject({
      rentCharged: tl(8_000),
      rentPaid: tl(2_600),
      remaining: 0,
    });
    expect(world.account.person(usta, "2027-01").figures.carried).toBe(
      -tl(2_600)
    );
  });

  test("a posted entry goes only with its own record", () => {
    const world = openAccount({ start: DECEMBER });
    const usta = hire(world);
    const tip = world.account.post({
      staffId: usta,
      kind: "tip",
      date: "2026-12-12",
      amount: tl(50),
      sourceType: "salon.tip",
      sourceId: "t1",
    });
    world.account.postCommission({
      periodId: "p1",
      label: "Aralık 2026",
      endsOn: "2026-12-31",
      lines: [{ staffId: usta, amount: 100 }],
    });
    const commission = world.service.ledger.bySource(
      "commission.statement",
      `p1:${usta}`
    );
    for (const [entry, reason] of [
      [tip, "postedEntry"],
      [commission, "commissionEntry"],
    ] as const)
      expect(
        world.refused("personnel.entry.remove", {
          id: entry?.id,
          version: entry?.version,
        })
      ).toEqual({ code: "BLOCKED", reason, fields: [] });
    expect(world.account.unpost("salon.tip", "t1")).toBe(true);
    expect(world.account.unpost("salon.tip", "t1")).toBe(false);
    // The tip was of an earlier day: it stays, and comes off today.
    expect(world.service.ledger.get(tip.id)?.reversedBy).toBeTypeOf("string");
    // The same period twice is refused whole.
    expect(
      refusal(() => {
        world.account.postCommission({
          periodId: "p1",
          label: "Aralık 2026",
          endsOn: "2026-12-31",
          lines: [{ staffId: usta, amount: 100 }],
        });
      }).reason
    ).toBe("ledgerSourceTaken");
  });
});

describe("an entry taken back", () => {
  const at = (day: string): string => `${day}T09:00:00.000Z`;

  test("on a later day it stays on its own and comes off that day, once", () => {
    const world = openAccount({ start: DECEMBER });
    const usta = hire(world);
    world.setNow(at("2026-12-20"));
    const advance = world.account.pay({
      staffId: usta,
      kind: "advance",
      amount: tl(5_000),
      date: "2026-12-20",
      method: "cash",
      description: "Bayram",
    });
    const meal = world.account.expense({
      staffId: usta,
      paidBy: "business",
      expenseType: "meal",
      amount: tl(200),
      date: "2026-12-20",
      method: "transfer",
    });
    const december = () => world.account.ledger(usta, "2026-12");
    const before = december();

    world.setNow(at("2027-01-05"));
    world.account.removeEntry(advance.id, advance.version);
    world.account.removeEntry(meal.id, meal.version);
    expect(world.money.reversed.map(({ id }) => id)).toEqual([
      advance.cashMovementId,
      meal.cashMovementId,
    ]);
    // December reads as it did; only its "Sil" is gone.
    expect(december()).toEqual({
      ...before,
      rows: before.rows.map((row) => ({
        ...row,
        version: row.version === null ? null : row.version + 1,
        isRemovable: false,
      })),
    });
    const january = world.account.ledger(usta, "2027-01");
    expect(january.opening).toBe(tl(25_000));
    expect(january.rows.slice(1)).toMatchObject([
      {
        date: "2027-01-05",
        kind: "advance",
        kindLabel: "Avans / ara ödeme iptali",
        description: "Bayram",
        paymentMethod: "Nakit",
        amount: -tl(5_000),
        signed: tl(5_000),
        remaining: tl(60_000),
        isRemovable: false,
      },
      {
        kindLabel: "İşletme masrafı iptali",
        expenseType: "Yemek",
        signed: 0,
        isRemovable: false,
      },
    ]);
    expect(january.totals).toMatchObject({
      paid: -tl(5_000),
      businessExpenses: -tl(200),
      remaining: tl(60_000),
    });
    expect(world.account.statement(usta, "2027-01").rows[1]).toMatchObject({
      kindLabel: "Avans / ara ödeme iptali",
      signed: tl(5_000),
    });

    // Neither the entry nor its counter-row is taken back again.
    for (const row of [before.rows[1], january.rows[1]]) {
      const entry = world.service.ledger.get(row?.id as string);
      expect(
        world.refused("personnel.entry.remove", {
          id: entry?.id,
          version: entry?.version,
        })
      ).toEqual({ code: "BLOCKED", reason: "reversedEntry", fields: [] });
    }
    expect(world.money.reversed).toHaveLength(2);
  });

  test("on its own day it leaves no trace", () => {
    const world = openAccount({ start: DECEMBER });
    const usta = hire(world);
    world.setNow(at("2026-12-20"));
    const advance = world.account.pay({
      staffId: usta,
      kind: "advance",
      amount: tl(5_000),
      date: "2026-12-20",
      method: "cash",
    });
    world.account.removeEntry(advance.id, advance.version);
    expect(world.service.ledger.entries().rows).toEqual([]);
  });

  test("a record's entry may be posted again and taken back again", () => {
    const world = openAccount({ start: DECEMBER });
    const usta = hire(world);
    const tip = (date: string) =>
      world.account.postOnce({
        staffId: usta,
        kind: "tip",
        amount: tl(50),
        date,
        sourceType: "salon.tip",
        sourceId: "t1",
      });
    world.setNow(at("2026-12-20"));
    tip("2026-12-20");
    world.setNow(at("2026-12-21"));
    expect(world.account.unpost("salon.tip", "t1")).toBe(true);
    expect(world.account.unpost("salon.tip", "t1")).toBe(false);
    expect(tip("2026-12-21")).not.toBeNull();
    expect(tip("2026-12-21")).toBeNull();
    world.setNow(at("2026-12-22"));
    expect(world.account.unpost("salon.tip", "t1")).toBe(true);
    expect(
      world.account
        .ledger(usta, "2026-12")
        .rows.slice(1)
        .map((row) => [row.date, row.kindLabel, row.signed])
    ).toEqual([
      ["2026-12-20", "Bahşiş", tl(50)],
      ["2026-12-21", "Bahşiş iptali", -tl(50)],
      ["2026-12-21", "Bahşiş", tl(50)],
      ["2026-12-22", "Bahşiş iptali", -tl(50)],
    ]);
  });
});

describe("the channels", () => {
  test("names and access, the rent channel only for a program that has it", () => {
    expect(staffAccountChannels().pay).toBe("personnel.payment.record");
    expect(staffAccountChannels("crew").hire).toBe("crew.staff.create");
    expect(staffAccountOperations()).toEqual({
      "personnel.summary": "read",
      "personnel.person": "read",
      "personnel.ledger": "read",
      "personnel.staff.create": "write",
      "personnel.pay.set": "write",
      "personnel.pay.remove": "write",
      "personnel.payment.record": "write",
      "personnel.expense.record": "write",
      "personnel.adjust": "write",
      "personnel.entry.remove": "write",
    });
    for (const rent of [false, true])
      expect(
        Object.keys(openAccount({ ops: { rent, channel: "crew" } }).ops).sort()
      ).toEqual(Object.keys(staffAccountOperations("crew", { rent })).sort());
    expect(openAccount({ isOn: false }).refused("personnel.summary").code).toBe(
      "ENGINE_MODULE_OFF"
    );
  });

  test("what is wrong is refused under its field", () => {
    const world = openAccount({ start: DECEMBER, ops: { rent: true } });
    const usta = hire(world);
    const bad = (channel: string, input?: unknown) => {
      const { code, fields } = world.refused(channel, input);
      expect(code).toBe("INVALID");
      return fields;
    };
    expect(bad("personnel.staff.create")).toEqual([
      "name",
      "hiredOn",
      "salary",
    ]);
    expect(
      bad("personnel.staff.create", {
        name: "a".repeat(201),
        phone: 5,
        skills: "fren",
        hiredOn: "2026-02-30",
        salary: -1,
      })
    ).toEqual(["name", "phone", "skills", "hiredOn", "salary"]);
    expect(
      bad("personnel.payment.record", {
        staff: "",
        kind: "tip",
        amount: 0,
        date: 5,
      })
    ).toEqual(["staff", "kind", "amount", "date", "method"]);
    expect(
      bad("personnel.expense.record", {
        staff: usta,
        paidBy: "business",
        expenseType: "travel",
        amount: 100,
        date: "2026-12-15",
      })
    ).toEqual(["method"]);
    expect(
      bad("personnel.adjust", {
        staff: usta,
        month: "2026-13",
        amount: 0,
        description: " ",
      })
    ).toEqual(["month", "amount", "description"]);
    expect(
      bad("personnel.pay.set", {
        staff: usta,
        validFrom: "2026-12",
        amount: 1.5,
        version: 0,
      })
    ).toEqual(["amount", "version"]);
    expect(bad("personnel.summary", { status: "suspended" })).toEqual([
      "status",
    ]);
    expect(bad("personnel.rent.receive", { staff: usta })).toEqual([
      "amount",
      "date",
      "method",
    ]);
    expect(bad("personnel.entry.remove", {})).toEqual(["id", "version"]);

    const missing = { code: "NOT_FOUND", reason: "staffNotFound" };
    expect(
      world.refused("personnel.person", { staff: missingId() })
    ).toMatchObject({ ...missing, fields: ["staff"] });
    expect(
      world.refused("personnel.pay.set", {
        staff: missingId(),
        validFrom: "2026-12",
        amount: 0,
      })
    ).toMatchObject({ ...missing, fields: ["staff"] });
    expect(
      world.refused("personnel.staff.create", {
        name: "Ali",
        hiredOn: "2026-12-01",
        salary: 0,
        skills: [missingId()],
      })
    ).toEqual({
      code: "NOT_FOUND",
      reason: "skillNotFound",
      fields: ["skills"],
    });
    // The refused person left no contact behind.
    expect(world.party.contacts.list({ query: "Ali" }).total).toBe(0);
    expect(
      world.refused("personnel.entry.remove", { id: missingId(), version: 1 })
    ).toMatchObject({ code: "NOT_FOUND", reason: "ledgerEntryNotFound" });
  });
});

describe("the days of an account", () => {
  const world = () => {
    const opened = openAccount({ start: DECEMBER });
    const usta = hire(opened, { hiredOn: "2026-10-05" });
    const pay = (amount: number, date: string): void => {
      opened.account.pay({
        staffId: usta,
        kind: "salary_payment",
        amount: tl(amount),
        date,
        method: "cash",
      });
    };
    pay(10_000, "2026-10-20");
    pay(25_000, "2026-11-03");
    pay(5_000, "2026-11-20");
    opened.account.expense({
      staffId: usta,
      paidBy: "business",
      expenseType: "meal",
      amount: tl(200),
      date: "2026-11-20",
      method: "cash",
    });
    // Counted in November, written in December: it stands on its day.
    opened.service.ledger.record({
      staffId: usta,
      kind: "tip",
      amount: tl(100),
      date: "2026-12-02",
      month: "2026-11",
    });
    return { ...opened, usta };
  };
  const shown = ({ rows }: Pick<StaffAccountView, "rows">) =>
    rows.map(({ date, kind, remaining }) => [date, kind, remaining]);

  test("two days carry what the days before them left", () => {
    const { account, usta } = world();
    const days = account.ledger(usta, { from: "2026-11-02", to: "2026-12-01" });
    expect(days.opening).toBe(tl(50_000));
    expect(shown(days)).toEqual([
      ["2026-11-03", "salary_payment", tl(25_000)],
      ["2026-11-20", "salary_payment", tl(20_000)],
      ["2026-11-20", "business_expense", tl(20_000)],
      ["2026-12-01", "salary", tl(50_000)],
    ]);
    expect(days.totals).toEqual({
      entitlement: tl(30_000),
      paid: tl(30_000),
      businessExpenses: tl(200),
      rentCharged: 0,
      rentPaid: 0,
      remaining: tl(50_000),
    });
    // Days without a movement still say what is owed.
    expect(
      account.ledger(usta, { from: "2026-12-05", to: "2026-12-06" })
    ).toMatchObject({
      opening: tl(50_100),
      rows: [],
      totals: { entitlement: 0, remaining: tl(50_100) },
    });
  });

  test("every day is the whole account, in the order of the days", () => {
    const { account, usta } = world();
    const every = account.ledger(usta, { from: null, to: null });
    const whole = account.ledger(usta);
    expect(every.opening).toBe(0);
    expect(every.totals).toEqual(whole.totals);
    expect(every.rows).toHaveLength(whole.rows.length);
    expect(shown(every).slice(-2)).toEqual([
      ["2026-12-01", "salary", tl(50_000)],
      ["2026-12-02", "tip", tl(50_100)],
    ]);
  });

  test("the statement says its days, and the salary of the last of them", () => {
    const { account, service, usta } = world();
    service.ledger.setSalary({
      staffId: usta as never,
      validFrom: "2026-12",
      amount: tl(40_000),
    });
    const of = (from: string | null, to: string | null) =>
      account.statement(usta, { from, to });
    expect(of("2026-11-01", "2026-11-30")).toMatchObject({
      period: "01.11.2026 – 30.11.2026",
      opening: tl(20_000),
      person: { monthlySalary: tl(30_000) },
    });
    expect(of(null, null)).toMatchObject({
      period: "Tüm tarihler",
      opening: 0,
      person: { monthlySalary: tl(40_000) },
    });
  });

  test("the channel takes two days, either open, and refuses what is no day", () => {
    const { call, answer, usta } = world();
    const read = (input: object) =>
      call<StaffAccountView>("personnel.ledger", { staff: usta, ...input });
    expect(read({ from: "2026-12-01", to: null }).rows).toHaveLength(2);
    expect(read({ to: "2026-10-31" }).rows).toHaveLength(2);
    // A month is a month, whatever stands beside it.
    expect(read({ month: "2026-11" }).month).toBe("2026-11");
    for (const [field, input] of [
      ["from", { from: "2026-13-01" }],
      ["to", { from: "2026-12-02", to: "2026-12-01" }],
    ] as const)
      expect(
        answer("personnel.ledger", { staff: usta, ...input })
      ).toMatchObject({ ok: false, fields: [{ field }] });
  });
});

describe("the statement", () => {
  const print = (source: string, data: object) =>
    renderDocument(
      source,
      { company: { name: "Örnek Oto Servis" }, ...data },
      { title: "Hesap dökümü", stylesheet: "" }
    );
  const { source } = staffStatementTemplate({ key: "service.staff-statement" });

  test("a month and the whole account, without a line that has nothing to say", () => {
    const world = openAccount({ start: DECEMBER });
    const usta = hire(world, { hiredOn: "2026-11-10" });
    world.account.expense({
      staffId: usta,
      paidBy: "business",
      expenseType: "travel",
      amount: tl(300),
      date: "2026-12-15",
      method: "transfer",
      description: "Bilet",
    });
    const month = world.account.statement(usta, "2026-12");
    expect(month).toMatchObject({
      document: { title: "PERSONEL HESAP DÖKÜMÜ", subtitle: "Cemal Usta" },
      person: { title: "Usta", monthlySalary: tl(30_000) },
      period: "Aralık 2026",
      opening: tl(30_000),
      remainingLabel: "Kalan alacak",
      remainingAmount: tl(60_000),
    });
    expect(month.rows[1]?.description).toBe("Yol · Havale · Bilet");
    const whole = world.account.statement(usta);
    expect(whole.period).toBe("Kasım 2026 – Aralık 2026");
    for (const data of [month, whole]) {
      const printed = print(source, data);
      expect(printed.missing).toEqual([]);
      expect(printed.html).toContain("Aylık net maaş");
      expect(printed.html).toContain("<td>Hak edilen</td>");
      expect(printed.html).toContain("<td>İşletmenin personel masrafı</td>");
      // Nothing was paid.
      expect(printed.html).not.toContain("<td>Ödenen</td>");
      // Only what a month brings along is carried into it.
      expect(printed.html.includes("<td>Devreden</td>")).toBe(data === month);
    }
  });

  test("the rent and a debt are said in words, in the program's own terms", () => {
    const world = openAccount({
      start: DECEMBER,
      account: { texts: { labels: { ledgerKind: { tip: "Çay parası" } } } },
    });
    const usta = hire(world, { salary: 0 });
    for (const [kind, amount] of [
      ["rent_charge", tl(800)],
      ["tip", tl(100)],
    ] as const)
      world.account.post({
        staffId: usta,
        kind,
        amount,
        date: "2026-12-01",
        sourceType: "salon",
        sourceId: kind,
      });
    world.account.receiveRent({
      staffId: usta,
      amount: tl(200),
      date: "2026-12-02",
      method: "cash",
      description: "Elden",
    });
    const printed = print(
      staffStatementTemplate({ key: "salon.statement", person: "USTA" }).source,
      world.account.statement(usta)
    );
    expect(printed.missing).toEqual([]);
    for (const text of [
      "01 · USTA",
      "Çay parası",
      '<td>Koltuk kirası</td><td class="num">800,00 TL</td>',
      '<td>Ödediği kira</td><td class="num">200,00 TL</td>',
      '<td>Personelin borcu</td><td class="num">500,00 TL</td>',
    ])
      expect(printed.html).toContain(text);
    const bare = world.service.staff.save({
      contactId: world.contact("Çırak"),
    });
    // Guard: a person without a salary or a movement got a sheet of "0,00 TL", for "Aralık 2026 –
    // Aralık 2026".
    const empty = world.account.statement(bare.id);
    expect(empty.person.monthlySalary).toBe(0);
    expect(empty.period).toBe("Aralık 2026");
    const sheet = print(source, empty);
    expect(sheet.missing).toEqual([]);
    expect(sheet.html).not.toContain("Aylık net maaş");
    expect(sheet.html.split("0,00 TL")).toHaveLength(2);
    expect(sheet.html).toContain(
      '<td>Kalan alacak</td><td class="num">0,00 TL</td>'
    );
  });
});
