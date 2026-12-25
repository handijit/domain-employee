import { isServiceError } from "@handijitcom/data";
import { createRandom } from "@handijitcom/engine-kit/testing";
import { expect, test } from "vitest";

import type { StaffAccountView } from "../../lib/index";
import { staffRecord } from "../../lib/sqlite";
import type { EmployeeRecordRow } from "../../lib/sqlite";
import { createOldEngine, OldRefusal } from "../reference/service-engine";
import { createPlanning, openAccount } from "../support/account";
import { missingId } from "../support/db";

// The service engine's staff and account code against the package's, side by side: the same random
// days on two fresh files, every answer, refusal and movement of money the same. Left out are the
// answers changed on purpose: a list by several skills and a sort. The account of someone whose
// salary starts in a later month failed in the old code and is empty in the package's. The row that
// takes an entry back had the entry's own name, and either could be removed again.

const DAY = 86_400_000;
const START = Date.parse("2026-09-05T08:00:00.000Z");

type Money = Record<string, unknown>;
type Side = {
  run: (channel: string, input: object) => unknown;
  money: Money[];
  reversed: unknown[];
  setNow: (at: number) => void;
};

const oldSide = (): Side => {
  const world = openAccount({ start: START });
  const money: Money[] = [];
  const reversed: unknown[] = [];
  const planning = createPlanning();
  let now = START;
  const run = createOldEngine(world.data, world.service, world.party, {
    recordMovement: (movement) => {
      money.push(movement);
      return { id: missingId(900 + money.length - 1) };
    },
    reverseMovement: (id, why) => {
      reversed.push({ id, ...why });
    },
    resources: {
      find: (id) => planning.find(id),
      save: (place) => {
        planning.save(place);
      },
    },
    today: () => new Date(now).toISOString().slice(0, 10),
  });
  return {
    run: (channel, input) =>
      channel === "skill"
        ? world.service.skills.save(input as never)
        : run(channel, input),
    money,
    reversed,
    setNow: (at) => {
      now = at;
      world.setNow(new Date(at).toISOString());
    },
  };
};

const newSide = (): Side => {
  const world = openAccount({ start: START });
  const record = staffRecord(world.data, world.service, {
    contacts: world.party.contacts,
  });
  // The fields the engine's record had.
  const shown = ({
    created_at,
    updated_at,
    deleted_at,
    left_on,
    color,
    note,
    ...row
  }: EmployeeRecordRow): object => {
    void [created_at, updated_at, deleted_at, left_on, color, note];
    return row;
  };
  const channels: Record<string, (input: never) => unknown> = {
    skill: (input) => world.service.skills.save(input),
    "staff.employee:list": ({
      search,
      skills,
      offset,
      limit,
    }: {
      search: string;
      skills: string[];
      offset: number;
      limit: number;
    }) => {
      const page = record.list({
        search,
        filters: { skills },
        sort: { field: "name", direction: "asc" },
        offset,
        limit,
      });
      return { ...page, rows: page.rows.map(shown) };
    },
    "staff.employee:save": ({
      id,
      version,
      ...values
    }: {
      id?: string;
      version?: number;
    }) =>
      shown(
        record.get(
          record.save(
            { id: id ?? null, version: version ?? null, values },
            id === undefined ? null : record.get(id)
          )
        ) as EmployeeRecordRow
      ),
    postCommission: (input) => {
      world.account.postCommission(input);
      return {};
    },
  };
  return {
    run: (channel, input) => {
      const direct = channels[channel];
      if (direct !== undefined) return direct(input as never);
      const answer = world.answer(channel, input);
      if (!answer.ok)
        throw new OldRefusal(answer.code, String(answer.details.reason));
      return answer.value;
    },
    get money() {
      return world.money.posted.map(({ id, direction, method, ...rest }) => {
        void id;
        expect(direction).toBe("out");
        return {
          method: method === "cash" ? "cash" : "wire_transfer",
          ...rest,
        };
      });
    },
    reversed: world.money.reversed,
    setNow: (at) => {
      world.setNow(new Date(at).toISOString());
    },
  };
};

/** What the package answers over the engine's, taken off before the two are compared. */
const ADDED = new Set(["method", "rentCharged", "rentPaid", "isRemovable"]);

/** An answer with its ids as the order they were first seen in, one count a side. */
const createNormalizer = () => {
  const seen = new Map<string, number>();
  const normal = (value: unknown, isMoney = false): unknown => {
    if (typeof value === "string")
      return /^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(value)
        ? `#${String(seen.get(value) ?? seen.set(value, seen.size).size - 1)}`
        : value;
    if (Array.isArray(value)) return value.map((each) => normal(each, isMoney));
    if (typeof value !== "object" || value === null) return value;
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => isMoney || !ADDED.has(key))
        .map(([key, each]) => [
          key,
          key === "kindLabel"
            ? (each as string).replace(/ iptali$/, "")
            : normal(each, isMoney),
        ])
    );
  };
  return normal;
};

/** The old account of someone whose first month is still to come: it failed. */
const JOINS_LATER = "joins later";

const outcome = (
  work: () => unknown
): { value?: unknown; refused?: string } => {
  try {
    return { value: work() };
  } catch (error) {
    if (error instanceof OldRefusal)
      return { refused: `${error.code} ${error.reason}` };
    if (error instanceof TypeError && error.message.includes("from must come"))
      return { refused: JOINS_LATER };
    if (isServiceError(error))
      return { refused: `${error.code} ${String(error.details.reason)}` };
    throw error;
  }
};

const NAMES = [
  "Ali Yılmaz",
  "Çiğdem Şahin",
  "İsmail Ünal",
  "Şule Ak",
  "Umut Er",
];

test.each([1, 2, 3, 4, 5, 6])("random days, seed %i", (seed) => {
  const random = createRandom(seed);
  const below = (count: number): number => Math.floor(random() * count);
  const pick = <T>(from: readonly T[]): T => from[below(from.length)] as T;
  const maybe = (field: string, value: unknown): object =>
    random() < 0.5 ? { [field]: value } : {};
  const sides = [oldSide(), newSide()] as const;
  const normal = [createNormalizer(), createNormalizer()] as const;
  // The records both files have, in the same order: each side's own ids.
  const staff: [string, string][] = [];
  const skills: [string, string][] = [];
  const salaries: [object, object][] = [];
  const rowsOf = (person: number, month: string | null) =>
    sides.map(
      (side, index) =>
        (
          side.run("personnel.ledger", {
            staff: staff[person]?.[index as 0 | 1],
            month,
          }) as StaffAccountView
        ).rows
    );
  let refusals = 0;
  let at = START;

  /** Runs a step on both files, its input made for each; the answers are the same. */
  const step = (channel: string, inputOf: (side: 0 | 1) => object) => {
    const answers = ([0, 1] as const).map((side) =>
      outcome(() => sides[side].run(channel, inputOf(side)))
    ) as [ReturnType<typeof outcome>, ReturnType<typeof outcome>];
    if (answers[0].refused === JOINS_LATER) {
      expect(answers[1].value).toMatchObject({ opening: 0, rows: [] });
      return null;
    }
    expect(normal[1](answers[1]), channel).toEqual(normal[0](answers[0]));
    if (answers[0].refused !== undefined) refusals += 1;
    return answers[0].value === undefined
      ? null
      : (answers.map((answer) => answer.value) as [
          { id: string },
          { id: string },
        ]);
  };
  const today = (): string => new Date(at).toISOString().slice(0, 10);
  const month = (): string =>
    pick(["2026-08", "2026-09", "2026-10", "2026-11", today().slice(0, 7)]);

  for (const name of ["Fren", "Motor", "Şanzıman"]) {
    const saved = step("skill", () => ({ name }));
    if (saved !== null) skills.push([saved[0].id, saved[1].id]);
  }
  for (let count = 0; count < 160; count += 1) {
    if (random() < 0.4) at += DAY * (1 + below(3));
    for (const side of sides) side.setNow(at);
    const person = below(Math.max(1, staff.length));
    const who = (side: 0 | 1): string => staff[person]?.[side] ?? missingId(7);
    const skill = pick(skills);
    const amount = 100 * (1 + below(9_000));
    const common = {
      amount,
      date: today(),
      method: pick(["cash", "transfer"]),
      ...maybe("description", "Not"),
    };
    const turn = staff.length < 2 ? 0 : below(13);
    if (turn === 0) {
      const input = {
        name: `${pick(NAMES)} ${String(count)}`,
        ...maybe("phone", "+905321112233"),
        ...maybe("title", pick(["Usta", "Çırak"])),
        hiredOn: pick(["2026-07-15", "2026-08-01", today()]),
        salary: 100 * below(50_000),
        isPlanned: random() < 0.5,
      };
      const withSkill = random() < 0.5;
      const made = step("personnel.staff.create", (side) => ({
        ...input,
        ...(withSkill ? { skills: [skill[side]] } : {}),
      }));
      if (made !== null) staff.push([made[0].id, made[1].id]);
    } else if (turn === 1) {
      const input = {
        name: `${pick(NAMES)} ${String(count)}`,
        ...maybe("title", "Kalfa"),
        ...maybe("phone", "+905321112244"),
        ...maybe("hired_on", "2026-08-20"),
        ...maybe("active", random() < 0.8),
      };
      const made = step("staff.employee:save", () => input);
      if (made !== null) staff.push([made[0].id, made[1].id]);
    } else if (turn === 2) {
      const versions = sides.map(
        (side, index) =>
          (
            side.run("personnel.person", {
              staff: who(index as 0 | 1),
            }) as { card: { version: number } }
          ).card.version
      );
      const isStale = random() < 0.15;
      const changes = {
        ...maybe("name", `${pick(NAMES)} ${String(count)}`),
        ...maybe("title", pick(["Usta", null])),
        ...maybe("phone", pick(["+905321112255", null])),
        ...maybe("hired_on", pick(["2026-08-10", null])),
        ...maybe("active", random() < 0.6),
      };
      const withSkills = random() < 0.4;
      step("staff.employee:save", (side) => ({
        id: who(side),
        version: (versions[side] as number) + (isStale ? 1 : 0),
        ...changes,
        ...(withSkills ? { skills: [skill[side]] } : {}),
      }));
    } else if (turn <= 4)
      step("personnel.payment.record", (side) => ({
        staff: who(side),
        kind: turn === 3 ? "advance" : "salary_payment",
        ...common,
      }));
    else if (turn === 5) {
      const input = {
        paidBy: pick(["business", "staff"]),
        expenseType: pick(["meal", "travel", "job"]),
      };
      step("personnel.expense.record", (side) => ({
        staff: who(side),
        ...input,
        ...common,
      }));
    } else if (turn === 6) {
      const input = {
        month: month(),
        amount: random() < 0.5 ? -amount : amount,
      };
      step("personnel.adjust", (side) => ({
        staff: who(side),
        ...input,
        description: "Kıst maaş",
      }));
    } else if (turn === 7) {
      const input = { validFrom: month(), amount };
      const saved = step("personnel.pay.set", (side) => ({
        staff: who(side),
        ...input,
      }));
      if (saved !== null) salaries.push(saved);
    } else if (turn === 8 && salaries.length > 0) {
      const saved = pick(salaries);
      step("personnel.pay.remove", (side) => saved[side]);
    } else if (turn === 9) {
      const input = {
        periodId: `p${String(below(6))}`,
        label: "Eylül 2026",
        endsOn: today(),
      };
      const other = below(staff.length);
      step("postCommission", (side) => ({
        ...input,
        lines: [
          { staffId: who(side), amount },
          { staffId: staff[other]?.[side] as string, amount: 0 },
        ],
      }));
    } else if (turn === 10) {
      const views = rowsOf(person, null);
      const chosen = below(Math.max(1, views[0]?.length ?? 0));
      const row = views[1]?.[chosen];
      if (row?.isRemovable === true || row?.kind === "commission")
        step("personnel.entry.remove", (side) => ({
          id: views[side]?.[chosen]?.id,
          version: views[side]?.[chosen]?.version,
        }));
    } else if (turn === 11)
      step("staff.employee:list", (side) => ({
        search: count % 2 === 0 ? "" : "ç",
        skills: count % 3 === 0 ? [skill[side]] : [],
        offset: count % 4,
        limit: 5,
      }));
    else {
      const input = {
        status: pick(["active", "left"]),
        month: month(),
        ...maybe("search", "ali"),
      };
      step("personnel.summary", () => input);
    }
    const shown = month();
    step("personnel.person", (side) => ({ staff: who(side), month: shown }));
    step("personnel.ledger", (side) => ({
      staff: who(side),
      month: count % 2 === 0 ? null : shown,
    }));
  }
  expect(normal[1](sides[1].money, true)).toEqual(
    normal[0](sides[0].money, true)
  );
  expect(normal[1](sides[1].reversed)).toEqual(normal[0](sides[0].reversed));
  // The days did reach what they are about.
  expect(sides[0].money.length).toBeGreaterThan(10);
  expect(refusals).toBeGreaterThan(0);
});
