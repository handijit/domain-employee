import { describe, expect, test } from "vitest";

import { EMPLOYEE_TEXTS } from "../../lib/index";
import type { LedgerEntry } from "../../lib/index";
import { missingId, openService, refusal } from "../support/db";

const t = EMPLOYEE_TEXTS;

/** Lira to kuruş. */
const tl = (lira: number): number => Math.round(lira * 100);

/** A service with one staff card, Ali (no days of joining or leaving). */
const withAli = (fields: Record<string, unknown> = {}) => {
  const opened = openService();
  const ali = opened.service.staff.save({
    contactId: opened.contact("Ali Yılmaz"),
    title: "Usta",
    ...fields,
  });
  return { ...opened, ali, ledger: opened.service.ledger };
};

describe("the owner's scenario", () => {
  test("salary, commission, own and business expense, advance and payment", () => {
    const { ledger, ali, events } = withAli();
    ledger.setSalary({
      staffId: ali.id,
      validFrom: "2026-10",
      amount: tl(30000),
    });
    const commission = ledger.record({
      staffId: ali.id,
      kind: "commission",
      date: "2026-12-02",
      month: "2026-11",
      amount: tl(1500),
      description: "Kasım primi",
      sourceType: "service.commission_period",
      sourceId: "2026-11/ali",
    });
    expect(commission).toMatchObject({
      month: "2026-11",
      effect: tl(1500),
      staffName: "Ali Yılmaz",
      sourceType: "service.commission_period",
      cashMovementId: null,
    });
    const own = ledger.record({
      staffId: ali.id,
      kind: "own_expense",
      expenseType: "job",
      date: "2026-11-04",
      amount: tl(250),
      description: "Kendi cebinden conta",
    });
    expect(own.month).toBe("2026-11");
    expect(own.effect).toBe(tl(250));
    const business = ledger.record({
      staffId: ali.id,
      kind: "business_expense",
      expenseType: "meal",
      paymentMethod: "transfer",
      date: "2026-11-06",
      amount: tl(400),
      description: "Yemek",
    });
    expect(business.effect).toBe(0);
    const advance = ledger.record({
      staffId: ali.id,
      kind: "advance",
      paymentMethod: "cash",
      date: "2026-11-05",
      amount: tl(5000),
      cashMovementId: missingId(9),
    });
    expect(advance).toMatchObject({
      effect: -tl(5000),
      description: "",
      cashMovementId: missingId(9),
    });
    ledger.record({
      staffId: ali.id,
      kind: "salary_payment",
      paymentMethod: "cash",
      date: "2026-11-03",
      month: "2026-10",
      amount: tl(25000),
      description: "Ekim maaşı",
    });
    expect(events.map((event) => event.type)).toContain(
      "employee.ledger.saved"
    );

    // Today is 12 November 2026: October and November's salaries have accrued.
    expect(ledger.balance({ staffId: ali.id })).toEqual({
      salary: tl(60000),
      commission: tl(1500),
      ownExpenses: tl(250),
      tips: 0,
      rentCharged: 0,
      rentPaid: 0,
      adjustments: 0,
      entitlement: tl(61750),
      paid: tl(30000),
      remaining: tl(31750),
      businessExpenses: tl(400),
    });
    expect(
      ledger.balance({ staffId: ali.id, month: "2026-10" }).remaining
    ).toBe(tl(5000));
    expect(ledger.balance({ staffId: ali.id, month: "2026-09" })).toMatchObject(
      { salary: 0, remaining: 0 }
    );

    expect(
      ledger.months({ staffId: ali.id, from: "2026-09", to: "2026-12" })
    ).toEqual([
      {
        month: "2026-09",
        salary: 0,
        commission: 0,
        ownExpenses: 0,
        tips: 0,
        rentCharged: 0,
        rentPaid: 0,
        adjustments: 0,
        entitlement: 0,
        paid: 0,
        remaining: 0,
        businessExpenses: 0,
      },
      {
        month: "2026-10",
        salary: tl(30000),
        commission: 0,
        ownExpenses: 0,
        tips: 0,
        rentCharged: 0,
        rentPaid: 0,
        adjustments: 0,
        entitlement: tl(30000),
        paid: tl(25000),
        remaining: tl(5000),
        businessExpenses: 0,
      },
      {
        month: "2026-11",
        salary: tl(30000),
        commission: tl(1500),
        ownExpenses: tl(250),
        tips: 0,
        rentCharged: 0,
        rentPaid: 0,
        adjustments: 0,
        entitlement: tl(31750),
        paid: tl(5000),
        remaining: tl(31750),
        businessExpenses: tl(400),
      },
      {
        month: "2026-12",
        salary: tl(30000),
        commission: 0,
        ownExpenses: 0,
        tips: 0,
        rentCharged: 0,
        rentPaid: 0,
        adjustments: 0,
        entitlement: tl(30000),
        paid: 0,
        remaining: tl(61750),
        businessExpenses: 0,
      },
    ]);
    // A window that starts later carries what was left before it.
    expect(
      ledger.months({ staffId: ali.id, from: "2026-12", to: "2026-12" })[0]
        ?.remaining
    ).toBe(tl(61750));

    expect(ledger.summary()).toEqual([
      {
        staffId: ali.id,
        name: "Ali Yılmaz",
        monthlySalary: tl(30000),
        tips: 0,
        rentCharged: 0,
        rentPaid: 0,
        adjustments: 0,
        entitlement: tl(61750),
        paid: tl(30000),
        remaining: tl(31750),
        businessExpenses: tl(400),
      },
    ]);

    // The engine posts an approved commission period to a person once.
    const again = refusal(() =>
      ledger.record({
        staffId: ali.id,
        kind: "commission",
        date: "2026-12-03",
        amount: tl(1500),
        sourceType: "service.commission_period",
        sourceId: "2026-11/ali",
      })
    );
    expect(again).toMatchObject({
      code: "CONFLICT",
      reason: "ledgerSourceTaken",
      message:
        "Bu kayıt Ali Yılmaz hesabına zaten işlenmiş; aynı kayıt iki kez işlenmez.",
    });
    // Taken back, it may be posted again.
    ledger.remove(commission.id, commission.version);
    expect(
      ledger.record({
        staffId: ali.id,
        kind: "commission",
        date: "2026-12-03",
        month: "2026-11",
        amount: tl(1600),
        sourceType: "service.commission_period",
        sourceId: "2026-11/ali",
      }).amount
    ).toBe(tl(1600));
  });

  test("a salary change mid-way and leaving stop and change the accrual", () => {
    const { ledger, ali, service } = withAli({ hiredOn: "2026-10-15" });
    ledger.setSalary({
      staffId: ali.id,
      validFrom: "2026-09",
      amount: tl(30000),
    });
    ledger.setSalary({
      staffId: ali.id,
      validFrom: "2027-01",
      amount: tl(35000),
    });
    // September is before the day of joining.
    expect(ledger.balance({ staffId: ali.id, month: "2026-12" }).salary).toBe(
      tl(90000)
    );
    expect(ledger.balance({ staffId: ali.id, month: "2027-03" }).salary).toBe(
      tl(90000 + 105000)
    );
    const card = service.staff.get(ali.id);
    service.staff.save({
      id: ali.id,
      version: card?.version as number,
      status: "left",
      leftOn: "2027-02-10",
    });
    expect(ledger.balance({ staffId: ali.id, month: "2027-06" }).salary).toBe(
      tl(90000 + 70000)
    );
    const months = ledger.months({
      staffId: ali.id,
      from: "2027-01",
      to: "2027-03",
    });
    expect(months.map((month) => month.salary)).toEqual([
      tl(35000),
      tl(35000),
      0,
    ]);
    expect(ledger.summary()).toEqual([]);
    expect(
      ledger.summary({ status: "left", month: "2027-06" })[0]
    ).toMatchObject({ monthlySalary: tl(35000), remaining: tl(160000) });
    // A month before any salary: none in effect.
    expect(
      ledger.summary({ status: "all", month: "2026-08" })[0]?.monthlySalary
    ).toBeNull();
  });
});

describe("ledger.setSalary", () => {
  test("refuses each wrong field", () => {
    const { ledger } = withAli();
    const wrong = refusal(() =>
      ledger.setSalary({ staffId: "x", validFrom: "2026-13", amount: -1 })
    );
    expect(wrong).toMatchObject({ code: "INVALID", reason: "invalid" });
    expect(wrong.fields).toEqual(["staffId", "validFrom", "amount"]);
    expect(
      refusal(() =>
        ledger.setSalary({
          staffId: undefined as never,
          validFrom: " ",
          amount: 1.5,
          note: "n".repeat(1001),
        })
      ).fields
    ).toEqual(["staffId", "validFrom", "amount", "note"]);
    expect(
      refusal(() =>
        ledger.setSalary({
          staffId: missingId(),
          validFrom: "2026-01",
          amount: undefined as never,
        })
      ).fields
    ).toEqual(["amount"]);
    expect(() =>
      ledger.setSalary({
        staffId: missingId(),
        validFrom: "2026-01",
        amount: 1,
        version: 0,
      })
    ).toThrow(TypeError);
    expect(() => ledger.setSalary(null as never)).toThrow(TypeError);
  });

  test("a live card, one salary per month, replaced with its version", () => {
    const { ledger, ali, service, events } = withAli();
    expect(
      refusal(() =>
        ledger.setSalary({
          staffId: missingId(),
          validFrom: "2026-10",
          amount: 0,
        })
      )
    ).toMatchObject({
      code: "NOT_FOUND",
      reason: "staffNotFound",
      fields: ["staffId"],
    });
    const first = ledger.setSalary({
      staffId: ali.id,
      validFrom: "2026-10",
      amount: 0,
      note: " Deneme ",
    });
    expect(first).toMatchObject({ amount: 0, note: "Deneme", version: 1 });
    expect(events.at(-1)).toMatchObject({
      type: "employee.salary.saved",
      created: true,
    });
    expect(
      refusal(() =>
        ledger.setSalary({ staffId: ali.id, validFrom: "2026-10", amount: 5 })
      )
    ).toMatchObject({
      code: "CONFLICT",
      reason: "salaryExists",
      message:
        "Ali Yılmaz için 2026-10 ayından geçerli bir maaş zaten var; onu açıp değiştirin.",
    });
    const replaced = ledger.setSalary({
      staffId: ali.id,
      validFrom: "2026-10",
      amount: tl(30000),
      version: 1,
    });
    expect(replaced).toMatchObject({
      id: first.id,
      version: 2,
      note: "Deneme",
    });
    expect(events.at(-1)).toMatchObject({ created: false });
    expect(
      refusal(() =>
        ledger.setSalary({
          staffId: ali.id,
          validFrom: "2026-10",
          amount: 1,
          version: 1,
        })
      ).code
    ).toBe("VERSION_CONFLICT");
    expect(
      refusal(() =>
        ledger.setSalary({
          staffId: ali.id,
          validFrom: "2026-11",
          amount: 1,
          version: 1,
        })
      )
    ).toMatchObject({ code: "NOT_FOUND", reason: "salaryNotFound" });
    ledger.setSalary({ staffId: ali.id, validFrom: "2027-01", amount: 7 });
    expect(ledger.salaries(ali.id).map((s) => s.validFrom)).toEqual([
      "2027-01",
      "2026-10",
    ]);
    // A card in the bin keeps its history to read, but takes no new salary.
    service.staff.remove(ali.id, service.staff.get(ali.id)?.version as number);
    expect(ledger.salaries(ali.id).length).toBe(2);
    expect(
      refusal(() =>
        ledger.setSalary({ staffId: ali.id, validFrom: "2027-02", amount: 1 })
      ).reason
    ).toBe("staffNotFound");
    expect(refusal(() => ledger.salaries("x")).reason).toBe("staffNotFound");
  });

  test("removeSalary", () => {
    const { ledger, ali, events } = withAli();
    const salary = ledger.setSalary({
      staffId: ali.id,
      validFrom: "2026-10",
      amount: 10,
    });
    expect(refusal(() => ledger.removeSalary("x", 1)).reason).toBe(
      "salaryNotFound"
    );
    expect(refusal(() => ledger.removeSalary(missingId(), 1)).code).toBe(
      "NOT_FOUND"
    );
    ledger.removeSalary(salary.id, salary.version);
    expect(events.at(-1)).toMatchObject({
      type: "employee.salary.removed",
      salary: { id: salary.id, version: 2 },
    });
    expect(ledger.salaries(ali.id)).toEqual([]);
    expect(ledger.balance({ staffId: ali.id }).salary).toBe(0);
    // The month is free again.
    expect(
      ledger.setSalary({ staffId: ali.id, validFrom: "2026-10", amount: 20 })
        .version
    ).toBe(1);
  });

  test("of two salaries from the same month (a sync merge), the later made counts", () => {
    const { ledger, ali, data } = withAli();
    ledger.setSalary({ staffId: ali.id, validFrom: "2026-10", amount: 100 });
    data.db
      .prepare(
        `INSERT INTO employee_salary (id, created_at, updated_at, staff_id, valid_from, amount)
         VALUES (?, '2099-01-01T00:00:00.000Z', '2099-01-01T00:00:00.000Z', ?, '2026-10', 200)`
      )
      .run(missingId(5), ali.id);
    expect(ledger.balance({ staffId: ali.id, month: "2026-10" }).salary).toBe(
      200
    );
    expect(ledger.summary()[0]?.monthlySalary).toBe(200);
    // setSalary changes the one that counts.
    expect(
      ledger.setSalary({
        staffId: ali.id,
        validFrom: "2026-10",
        amount: 300,
        version: 1,
      }).id
    ).toBe(missingId(5));
  });
});

describe("ledger entries", () => {
  test("record refuses each wrong field and a card not live", () => {
    const { ledger, ali, service } = withAli();
    const wrong = refusal(() =>
      ledger.record({
        staffId: "x",
        kind: "bonus" as never,
        date: "2026-02-30",
        month: "11-2026",
        amount: 0,
        description: "d".repeat(501),
        sourceType: "s",
        cashMovementId: "bad",
      })
    );
    expect(wrong.fields).toEqual([
      "staffId",
      "kind",
      "date",
      "month",
      "amount",
      "description",
      "cashMovementId",
      "sourceId",
    ]);
    expect(refusal(() => ledger.record({} as never)).fields).toEqual([
      "staffId",
      "kind",
      "date",
      "amount",
    ]);
    expect(
      refusal(() =>
        ledger.record({
          staffId: ali.id,
          kind: "advance",
          paymentMethod: "cash",
          date: "2026-11-01",
          amount: tl(1),
          sourceId: "only-id",
        })
      ).fields
    ).toEqual(["sourceType"]);
    expect(
      refusal(() =>
        ledger.record({
          staffId: ali.id,
          kind: "advance",
          paymentMethod: "cash",
          date: "2026-11-01",
          amount: 100_000_000_001,
        })
      ).message
    ).toBe(t.errors.invalid);
    expect(() =>
      ledger.record({ id: missingId(), version: 1 } as never)
    ).toThrow(TypeError);
    expect(
      refusal(() =>
        ledger.record({
          staffId: missingId(),
          kind: "advance",
          paymentMethod: "cash",
          date: "2026-11-01",
          amount: 1,
        })
      )
    ).toMatchObject({ reason: "staffNotFound", fields: ["staffId"] });
    service.staff.remove(ali.id, ali.version);
    expect(
      refusal(() =>
        ledger.record({
          staffId: ali.id,
          kind: "advance",
          date: "2026-11-01",
          paymentMethod: "transfer",
          amount: 1,
        })
      ).reason
    ).toBe("staffNotFound");
  });

  test("get, update and remove", () => {
    const { ledger, ali, events } = withAli();
    const entry = ledger.record({
      staffId: ali.id,
      kind: "advance",
      paymentMethod: "cash",
      date: "2026-11-05",
      amount: tl(100),
      description: "İlk avans",
    });
    expect(ledger.get(entry.id)).toEqual(entry);
    expect(ledger.get("x")).toBeNull();
    expect(ledger.get(missingId())).toBeNull();

    // The month follows a day it followed.
    const moved = ledger.update({
      id: entry.id,
      version: entry.version,
      date: "2026-12-01",
    });
    expect(moved).toMatchObject({ date: "2026-12-01", month: "2026-12" });
    expect(events.at(-1)).toMatchObject({
      type: "employee.ledger.saved",
      created: false,
    });
    const set = ledger.update({
      id: entry.id,
      version: moved.version,
      month: "2026-11",
      kind: "salary_payment",
      amount: tl(200),
      description: "Kasım maaşı",
      cashMovementId: missingId(7),
    });
    expect(set).toMatchObject({
      month: "2026-11",
      kind: "salary_payment",
      amount: tl(200),
      effect: -tl(200),
      cashMovementId: missingId(7),
    });
    // A month given apart from the day stays when the day moves.
    const kept = ledger.update({
      id: entry.id,
      version: set.version,
      date: "2027-01-02",
      cashMovementId: null,
    });
    expect(kept).toMatchObject({
      month: "2026-11",
      cashMovementId: null,
      description: "Kasım maaşı",
    });
    expect(ledger.update({ id: entry.id, version: kept.version }).version).toBe(
      kept.version
    );

    expect(
      refusal(() =>
        ledger.update({ id: entry.id, version: kept.version, amount: -5 })
      ).fields
    ).toEqual(["amount"]);
    expect(
      refusal(() =>
        ledger.update({ id: entry.id, version: kept.version, date: "" })
      ).fields
    ).toEqual(["date"]);
    expect(
      refusal(() => ledger.update({ id: "x", version: 1 })).fields
    ).toEqual(["id"]);
    expect(() => ledger.update({} as never)).toThrow(TypeError);
    expect(() => ledger.update(null as never)).toThrow(TypeError);
    expect(() => ledger.update({ id: " ", version: 1 })).toThrow(TypeError);
    expect(() => ledger.update({ id: entry.id } as never)).toThrow(TypeError);
    expect(
      refusal(() => ledger.update({ id: missingId(), version: 1 })).reason
    ).toBe("ledgerEntryNotFound");
    expect(
      refusal(() => ledger.update({ id: entry.id, version: 1, amount: 9 })).code
    ).toBe("VERSION_CONFLICT");

    ledger.remove(entry.id, kept.version);
    expect(events.at(-1)).toMatchObject({
      type: "employee.ledger.removed",
      entry: { id: entry.id, staffName: "Ali Yılmaz", amount: tl(200) },
    });
    expect(ledger.get(entry.id)).toBeNull();
    expect(refusal(() => ledger.remove(entry.id, 9)).reason).toBe(
      "ledgerEntryNotFound"
    );
    expect(refusal(() => ledger.remove(5 as never, 1)).code).toBe("NOT_FOUND");
  });

  test("entries: the history page, newest first, with its filters", () => {
    const { ledger, ali, service, contact } = withAli();
    const veli = service.staff.save({ contactId: contact("Veli Kaya") });
    const add = (
      staffId: string,
      kind: "advance" | "own_expense",
      date: string,
      description: string
    ) =>
      ledger.record({
        staffId,
        kind,
        date,
        amount: 100,
        description,
        expenseType: "job",
        paymentMethod: "cash",
      }).id;
    const a = add(ali.id, "advance", "2026-11-01", "Bayram avansı");
    const b = add(ali.id, "own_expense", "2026-11-03", "Yakıt");
    const c = add(veli.id, "advance", "2026-11-03", "Avans");
    const d = add(ali.id, "advance", "2026-10-20", "Ekim avansı");
    expect(ledger.entries().rows.map((row) => row.id)).toEqual([c, b, a, d]);
    expect(ledger.entries({ staffId: ali.id }).total).toBe(3);
    expect(
      ledger
        .entries({ kind: "advance", from: "2026-11-01", to: "2026-11-02" })
        .rows.map((row) => row.id)
    ).toEqual([a]);
    expect(
      ledger.entries({ search: "avans" }).rows.map((row) => row.id)
    ).toEqual([c, a, d]);
    expect(ledger.entries({ search: "bayram" }).rows[0]?.staffName).toBe(
      "Ali Yılmaz"
    );
    const page = ledger.entries({ limit: 2, offset: 1 });
    expect(page.total).toBe(4);
    expect(page.rows.map((row) => row.id)).toEqual([b, a]);
    expect(() => ledger.entries({ staffId: "x" })).toThrow(TypeError);
    expect(() => ledger.entries({ kind: "bonus" as never })).toThrow(TypeError);
    expect(() => ledger.entries({ from: "2026-11" })).toThrow(TypeError);
    expect(() => ledger.entries({ to: 5 as never })).toThrow(TypeError);
    expect(() => ledger.entries({ search: 5 as never })).toThrow(TypeError);
  });
});

describe("ledger totals", () => {
  test("refuse a wrong query", () => {
    const { ledger, ali } = withAli();
    expect(refusal(() => ledger.balance({ staffId: missingId() })).reason).toBe(
      "staffNotFound"
    );
    expect(refusal(() => ledger.balance(undefined as never)).reason).toBe(
      "staffNotFound"
    );
    expect(() => ledger.balance({ staffId: ali.id, month: "2026-1" })).toThrow(
      TypeError
    );
    expect(() =>
      ledger.months({ staffId: ali.id, from: "2026-05", to: "2026-04" })
    ).toThrow(TypeError);
    expect(() =>
      ledger.months({ staffId: ali.id, from: "2006-05", to: "2026-05" })
    ).toThrow(TypeError);
    expect(
      ledger.months({ staffId: ali.id, from: "2006-06", to: "2026-05" }).length
    ).toBe(240);
    expect(() =>
      ledger.months({ staffId: ali.id, to: "2026-05" } as never)
    ).toThrow(TypeError);
    expect(() =>
      ledger.months({ staffId: ali.id, from: "2026-05" } as never)
    ).toThrow(TypeError);
    expect(() => ledger.summary({ status: "gone" as never })).toThrow(
      TypeError
    );
    expect(() => ledger.summary({ search: 5 as never })).toThrow(TypeError);
  });

  test("summary: live cards by name, filtered by status and search", () => {
    const { ledger, ali, service, contact } = withAli();
    const zeki = service.staff.save({ contactId: contact("Zeki Acar") });
    const can = service.staff.save({
      contactId: contact("Can Demir"),
      status: "suspended",
    });
    ledger.record({
      staffId: zeki.id,
      kind: "own_expense",
      expenseType: "job",
      date: "2026-11-01",
      amount: 50,
    });
    // An entry counted in a later month is not in this month's totals.
    ledger.record({
      staffId: zeki.id,
      kind: "commission",
      date: "2026-11-01",
      month: "2026-12",
      amount: 70,
    });
    expect(ledger.summary().map((row) => row.name)).toEqual([
      "Ali Yılmaz",
      "Zeki Acar",
    ]);
    expect(ledger.summary()[1]).toEqual({
      staffId: zeki.id,
      name: "Zeki Acar",
      monthlySalary: null,
      tips: 0,
      rentCharged: 0,
      rentPaid: 0,
      adjustments: 0,
      entitlement: 50,
      paid: 0,
      remaining: 50,
      businessExpenses: 0,
    });
    expect(ledger.summary({ month: "2026-12" })[1]?.remaining).toBe(120);
    expect(ledger.summary({ status: "all" }).map((row) => row.staffId)).toEqual(
      [ali.id, can.id, zeki.id]
    );
    expect(ledger.summary({ search: "zek" }).map((row) => row.name)).toEqual([
      "Zeki Acar",
    ]);
    service.staff.remove(
      zeki.id,
      service.staff.get(zeki.id)?.version as number
    );
    expect(ledger.summary().map((row) => row.name)).toEqual(["Ali Yılmaz"]);
    // Its history stays readable.
    expect(ledger.balance({ staffId: zeki.id }).remaining).toBe(50);
  });
});

describe("adjustments, expense types and payment methods", () => {
  test("an adjustment is a signed part of the entitlement", () => {
    const { ledger, ali } = withAli();
    ledger.setSalary({
      staffId: ali.id,
      validFrom: "2026-11",
      amount: tl(30000),
    });
    // Joined on the 16th: half the month is taken back; an opening balance is owed.
    const prorate = ledger.record({
      staffId: ali.id,
      kind: "adjustment",
      date: "2026-11-30",
      amount: -tl(15000),
      description: "Kasım kıst ay düzeltmesi",
    });
    expect(prorate).toMatchObject({
      amount: -tl(15000),
      effect: -tl(15000),
      expenseType: "",
      paymentMethod: null,
    });
    ledger.record({
      staffId: ali.id,
      kind: "adjustment",
      date: "2026-10-31",
      amount: tl(2000),
      description: "Açılış bakiyesi",
    });
    expect(ledger.balance({ staffId: ali.id })).toEqual({
      salary: tl(30000),
      commission: 0,
      ownExpenses: 0,
      tips: 0,
      rentCharged: 0,
      rentPaid: 0,
      adjustments: -tl(13000),
      entitlement: tl(17000),
      paid: 0,
      remaining: tl(17000),
      businessExpenses: 0,
    });
    expect(
      ledger
        .months({ staffId: ali.id, from: "2026-10", to: "2026-11" })
        .map((month) => [month.adjustments, month.remaining])
    ).toEqual([
      [tl(2000), tl(2000)],
      [-tl(15000), tl(17000)],
    ]);
    expect(ledger.summary()[0]).toMatchObject({
      tips: 0,
      rentCharged: 0,
      rentPaid: 0,
      adjustments: -tl(13000),
      entitlement: tl(17000),
      remaining: tl(17000),
    });
    expect(
      ledger.entries({ kind: "adjustment" }).rows.map((row) => row.amount)
    ).toEqual([-tl(15000), tl(2000)]);
  });

  test("record and update keep each kind's own fields", () => {
    const { ledger, ali } = withAli();
    const own = ledger.record({
      staffId: ali.id,
      kind: "own_expense",
      date: "2026-11-02",
      amount: tl(80),
      expenseType: "travel",
      paymentMethod: "cash",
    });
    expect(own).toMatchObject({ expenseType: "travel", paymentMethod: null });
    expect(
      refusal(() =>
        ledger.record({
          staffId: ali.id,
          kind: "business_expense",
          date: "2026-11-02",
          amount: tl(80),
        })
      ).fields
    ).toEqual(["expenseType", "paymentMethod"]);

    // Turned into a business expense, it needs its payment method.
    expect(
      refusal(() =>
        ledger.update({
          id: own.id,
          version: own.version,
          kind: "business_expense",
        })
      )
    ).toMatchObject({ code: "INVALID", fields: ["paymentMethod"] });
    const business = ledger.update({
      id: own.id,
      version: own.version,
      kind: "business_expense",
      expenseType: "social_security",
      paymentMethod: "transfer",
    });
    expect(business).toMatchObject({
      kind: "business_expense",
      expenseType: "social_security",
      paymentMethod: "transfer",
      effect: 0,
    });
    // Turned into an advance, the expense type is dropped and the method kept.
    const advance = ledger.update({
      id: own.id,
      version: business.version,
      kind: "advance",
    });
    expect(advance).toMatchObject({
      expenseType: "",
      paymentMethod: "transfer",
    });
    expect(
      refusal(() =>
        ledger.update({
          id: own.id,
          version: advance.version,
          paymentMethod: null,
        })
      ).fields
    ).toEqual(["paymentMethod"]);
    // An advance cannot be negative; an adjustment needs its reason.
    expect(
      refusal(() =>
        ledger.update({ id: own.id, version: advance.version, amount: -5 })
      ).fields
    ).toEqual(["amount"]);
    expect(
      refusal(() =>
        ledger.update({
          id: own.id,
          version: advance.version,
          kind: "adjustment",
        })
      ).fields
    ).toEqual(["description"]);
    const adjusted = ledger.update({
      id: own.id,
      version: advance.version,
      kind: "adjustment",
      amount: -5,
      description: "Fazla ödeme",
    });
    expect(adjusted).toMatchObject({
      amount: -5,
      paymentMethod: null,
      expenseType: "",
    });
    expect(ledger.balance({ staffId: ali.id }).adjustments).toBe(-5);
  });
});

describe("tips and rent", () => {
  test("a tip is owed, rent charged is taken off and rent paid is given back", () => {
    const { ledger, ali } = withAli();
    const on = { staffId: ali.id, date: "2026-11-05" };
    expect(
      ledger.record({ ...on, kind: "tip", amount: tl(400) })
    ).toMatchObject({ effect: tl(400), paymentMethod: null });
    ledger.record({
      ...on,
      kind: "rent_charge",
      amount: tl(8000),
      sourceType: "salon.rent_charge",
      sourceId: "2026-11",
    });
    const paid = { ...on, kind: "rent_payment" as const, amount: tl(1000) };
    expect(refusal(() => ledger.record(paid)).fields).toEqual([
      "paymentMethod",
    ]);
    expect(ledger.record({ ...paid, paymentMethod: "cash" }).effect).toBe(
      tl(1000)
    );
    expect(ledger.balance({ staffId: ali.id })).toMatchObject({
      tips: tl(400),
      entitlement: tl(400),
      rentCharged: tl(8000),
      rentPaid: tl(1000),
      paid: 0,
      remaining: -tl(6600),
    });
    expect(ledger.summary()[0]).toMatchObject({
      tips: tl(400),
      rentCharged: tl(8000),
      rentPaid: tl(1000),
      remaining: -tl(6600),
    });
    expect(
      refusal(() => ledger.record({ ...on, kind: "rent_charge", amount: -5 }))
        .fields
    ).toEqual(["amount"]);
  });

  test("an entry taken back on a later day: its version, its month and its events", () => {
    const { ledger, ali, events } = withAli();
    const entry = ledger.record({
      staffId: ali.id,
      kind: "own_expense",
      expenseType: "job",
      date: "2026-11-05",
      // Counted in a month ahead of today.
      month: "2026-12",
      amount: tl(80),
      description: "Conta",
      sourceType: "salon.expense",
      sourceId: "e1",
    });
    expect(
      refusal(() => {
        ledger.remove(entry.id, 9);
      }).code
    ).toBe("VERSION_CONFLICT");
    expect(ledger.entries().total).toBe(1);

    ledger.remove(entry.id, entry.version);
    const { rows } = ledger.entries();
    const [reversal, kept] = rows as [LedgerEntry, LedgerEntry];
    expect(kept).toMatchObject({ id: entry.id, reversedBy: reversal.id });
    expect(reversal).toMatchObject({
      date: "2026-11-12",
      month: "2026-12",
      kind: "own_expense",
      expenseType: "job",
      amount: -tl(80),
      effect: -tl(80),
      description: "Conta",
      sourceType: "salon.expense",
      sourceId: "e1",
      cashMovementId: null,
      reversalOf: entry.id,
      reversedBy: null,
    });
    expect(ledger.balance({ staffId: ali.id, month: "2026-12" })).toMatchObject(
      { ownExpenses: 0, remaining: 0 }
    );
    expect(events.slice(-2)).toEqual([
      { type: "employee.ledger.saved", entry: kept, created: false },
      { type: "employee.ledger.saved", entry: reversal, created: true },
    ]);
    for (const { id, version } of rows) {
      expect(
        refusal(() => {
          ledger.remove(id, version);
        })
      ).toMatchObject({ code: "BLOCKED", reason: "reversedEntry" });
      expect(
        refusal(() => ledger.update({ id, version, amount: 5 })).reason
      ).toBe("reversedEntry");
    }
  });

  test("bySource finds the live entry a record posted", () => {
    const { ledger, ali } = withAli();
    const entry = ledger.record({
      staffId: ali.id,
      kind: "tip",
      date: "2026-11-05",
      amount: 100,
      sourceType: "salon.tip",
      sourceId: "t1",
    });
    expect(ledger.bySource("salon.tip", "t1")).toEqual(entry);
    expect(ledger.bySource("salon.tip", "t2")).toBeNull();
    ledger.remove(entry.id, entry.version);
    expect(ledger.bySource("salon.tip", "t1")).toBeNull();
    expect(() => ledger.bySource("salon.tip", undefined as never)).toThrow(
      TypeError
    );
  });
});
