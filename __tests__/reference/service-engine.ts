// The staff record and the staff account as the service engine 13.6.0 had them, kept word for word
// where the package's own replaced them (its input schemas, `zod`, and its treasury left out):
// `engine-comparison.test.ts` runs both on the same random days. Not a pattern to follow.
import type { DataContext } from "@handijitcom/data/sqlite";
import type { createPartyStore } from "@handijitcom/domain-party/sqlite";

import { EMPLOYEE_RECORD_TYPES, monthOf, shiftMonth } from "../../lib/index";
import type {
  EmployeeApi,
  LedgerEntry,
  LedgerEntryInput,
  LedgerMonth,
  Staff,
  StaffRow,
} from "../../lib/index";

type Party = ReturnType<typeof createPartyStore>;

/** A refusal as the engine answered it. */
class OldRefusal extends Error {
  constructor(
    readonly code: string,
    readonly reason: string
  ) {
    super(reason);
  }
}

/** What the old code reached of the treasury and the plan. */
type OldPorts = {
  recordMovement: (movement: {
    method: "cash" | "wire_transfer";
    amount: number;
    date: string;
    partyName: string;
    category: string;
    description: string;
    sourceType: string;
    sourceId: string;
  }) => { id: string };
  reverseMovement: (id: string, why: { reason: string }) => void;
  resources: {
    find: (staffId: string) => {
      id: string;
      version: number;
      name: string;
      dailyCapacityMin: number | null;
      status: string;
    } | null;
    save: (place: {
      personId: string;
      name: string;
      skills: string[];
      attributes: Record<string, unknown>;
    }) => void;
  };
  today: () => string;
};

const LABELS: Readonly<Record<string, string>> = {
  salary: "Maaş",
  commission: "Usta primi",
  own_expense: "Kendi cebinden masraf",
  business_expense: "İşletme masrafı",
  advance: "Avans / ara ödeme",
  salary_payment: "Maaş ödemesi",
  adjustment: "Düzeltme",
};
const EXPENSES: Readonly<Record<string, string>> = {
  "": "",
  meal: "Yemek",
  travel: "Yol",
  social_security: "SGK primi",
  job: "İş masrafı",
  other: "Diğer",
};
const METHODS: Readonly<Record<string, string>> = {
  cash: "Nakit",
  transfer: "Havale",
};
const PAGE = 500;
const MAX_MONTHS = 240;

const textOf = (value: unknown): string =>
  typeof value === "string" ? value : "";

const monthsBetween = (from: string, to: string): number => {
  const [a, b] = [from, to].map((value) => value.split("-").map(Number)) as [
    [number, number],
    [number, number],
  ];
  return (b[0] - a[0]) * 12 + (b[1] - a[1]) + 1;
};

type Row = Record<string, unknown> & { id: string; version: number };

const createOldEngine = (
  data: DataContext,
  employees: EmployeeApi,
  party: Party,
  ports: OldPorts
) => {
  const { ledger } = employees;
  const refuse = (code: string, reason: string): never => {
    throw new OldRefusal(code, reason);
  };
  const thisMonth = (): string => monthOf(ports.today());
  const requiredStaff = (staffId: string): Staff =>
    employees.staff.get(staffId) ?? refuse("NOT_FOUND", "staffNotFound");

  // ------------------------------------------------------------- lib/sqlite/modules/staff.ts ---

  const staffRow = (card: Staff): Row => {
    const contact = party.contacts.get(card.contactId as never) as NonNullable<
      ReturnType<typeof party.contacts.get>
    >;
    return {
      id: card.id,
      version: card.version,
      name: card.name,
      title: card.title === "" ? null : card.title,
      phone: contact.phoneE164 === "" ? null : contact.phoneE164,
      hired_on: card.hiredOn,
      skills: card.skills.map((skill) => skill.skillId),
      active: card.status === "active",
    };
  };
  const skillCodes = (ids: readonly string[]): string[] =>
    ids.map(
      (skillId) =>
        (employees.skills.get(skillId) ?? refuse("NOT_FOUND", "skillNotFound"))
          .code
    );
  const listStaff = (query: {
    search: string;
    skills: string[];
    offset: number;
    limit: number;
  }) => {
    const page = employees.staff.list({
      status: "all",
      ...(query.search === "" ? {} : { search: query.search }),
      ...(query.skills.length === 0
        ? {}
        : { skills: skillCodes(query.skills) }),
      offset: query.offset,
      limit: query.limit,
    });
    return {
      rows: page.rows.map((row) => staffRow(requiredStaff(row.id))),
      total: page.total,
    };
  };
  const saveStaff = (
    { values, version }: { values: Record<string, unknown>; version: number },
    previous: Row | null
  ): string => {
    const has = (field: string): boolean => Object.hasOwn(values, field);
    const value = (field: string): unknown =>
      has(field) ? values[field] : (previous?.[field] ?? null);
    const contactFields = {
      name: textOf(value("name")),
      ...(has("phone") ? { phone: textOf(value("phone")) } : {}),
    };
    const left = value("active") === false;
    const fields = {
      title: textOf(value("title")),
      hiredOn: (value("hired_on") as string | null | undefined) ?? null,
      status: left ? ("left" as const) : ("active" as const),
      leftOn: left
        ? ((previous === null
            ? null
            : employees.staff.get(previous.id)?.leftOn) ?? ports.today())
        : null,
      skills: skillCodes((value("skills") as string[] | null) ?? []),
    };
    if (previous === null) {
      const contact = party.contacts.save({
        kind: "employee",
        entity: "person",
        openAccount: false,
        ...contactFields,
      });
      return employees.staff.save({ contactId: contact.id, ...fields }).id;
    }
    const card = employees.staff.save({ id: previous.id, version, ...fields });
    if (has("name") || has("phone")) {
      const contact = party.contacts.get(
        card.contactId as never
      ) as NonNullable<ReturnType<typeof party.contacts.get>>;
      party.contacts.save({
        id: contact.id,
        version: contact.version,
        kind: contact.kind,
        ...contactFields,
      });
      employees.staff.refreshName(contact.id);
    }
    return previous.id;
  };

  // --------------------------------------------------------- lib/sqlite/modules/personnel.ts ---

  const entriesOf = (staffId: string): LedgerEntry[] => {
    const { total } = ledger.entries({ staffId, limit: 1 });
    const rows = Array.from(
      { length: Math.ceil(total / PAGE) },
      (_, page) =>
        ledger.entries({ staffId, offset: page * PAGE, limit: PAGE }).rows
    ).flat();
    return rows.sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
    );
  };
  const firstMonthOf = (staffId: string, entries: readonly LedgerEntry[]) => {
    const card = requiredStaff(staffId);
    const months = [
      ...ledger.salaries(staffId).map((salary) => salary.validFrom),
      ...entries.map((entry) => entry.month),
      ...(card.hiredOn === null ? [] : [monthOf(card.hiredOn)]),
    ].sort();
    return months[0] ?? thisMonth();
  };
  const remainingAt = (staffId: string, at: string): number =>
    ledger.balance({ staffId, month: at }).remaining;

  const ledgerOf = (staffId: string, chosen: string | null) => {
    const entries = entriesOf(staffId);
    const last = [thisMonth(), ...entries.map((entry) => entry.month)]
      .sort()
      .at(-1) as string;
    const from = chosen ?? firstMonthOf(staffId, entries);
    const to = chosen ?? last;
    const first =
      monthsBetween(from, to) > MAX_MONTHS
        ? shiftMonth(to, 1 - MAX_MONTHS)
        : from;
    const months = ledger.months({ staffId, from: first, to });
    const opening = remainingAt(staffId, shiftMonth(first, -1));
    const shown = new Set(months.map((row) => row.month));
    const salaries = months
      .filter((row) => row.salary !== 0)
      .map((row) => ({
        id: null as string | null,
        version: null as number | null,
        kind: "salary",
        kindLabel: LABELS.salary,
        date: `${row.month}-01`,
        month: row.month,
        description: "",
        expenseType: "" as string | undefined,
        paymentMethod: null as string | null | undefined,
        amount: row.salary,
        signed: row.salary,
        isRemovable: false,
      }));
    const moves = entries
      .filter((entry) => shown.has(entry.month))
      .map((entry) => ({
        id: entry.id,
        version: entry.version,
        kind: entry.kind,
        kindLabel: LABELS[entry.kind],
        date: entry.date,
        month: entry.month,
        description: entry.description,
        expenseType: EXPENSES[entry.expenseType],
        paymentMethod:
          entry.paymentMethod === null ? null : METHODS[entry.paymentMethod],
        amount: entry.amount,
        signed: entry.effect,
        isRemovable: entry.kind !== "commission",
      }));
    const placed = [...salaries, ...moves].sort(
      (a, b) =>
        a.month.localeCompare(b.month) ||
        Number(b.id === null) - Number(a.id === null) ||
        a.date.localeCompare(b.date)
    );
    let remaining = opening;
    const rows = placed.map((row) => {
      remaining += row.signed;
      return { ...row, remaining };
    });
    const totals = months.reduce(
      (sum, row) => ({
        entitlement: sum.entitlement + row.entitlement,
        paid: sum.paid + row.paid,
        businessExpenses: sum.businessExpenses + row.businessExpenses,
      }),
      { entitlement: 0, paid: 0, businessExpenses: 0 }
    );
    return {
      month: chosen,
      from: first,
      to,
      opening,
      rows,
      totals: { ...totals, remaining },
    };
  };

  const figuresOf = (staffId: string, at: string) => {
    const [row] = ledger.months({ staffId, from: at, to: at }) as [LedgerMonth];
    return {
      month: at,
      entitlement: row.entitlement,
      paid: row.paid,
      businessExpenses: row.businessExpenses,
      remaining: remainingAt(staffId, at),
      carried: remainingAt(staffId, shiftMonth(at, -1)),
    };
  };

  const postMovement = (entry: LedgerEntry): string => {
    const paid = entry.paymentMethod === "cash" ? "cash" : "wire_transfer";
    return ports.recordMovement({
      method: paid,
      amount: entry.amount,
      date: entry.date,
      partyName: entry.staffName,
      category: "Personel",
      description: [
        `${LABELS[entry.kind] as string} · ${entry.staffName}`,
        entry.expenseType === "" ? "" : (EXPENSES[entry.expenseType] as string),
        entry.description,
      ]
        .filter((part) => part !== "")
        .join(" · "),
      sourceType: EMPLOYEE_RECORD_TYPES.ledgerEntry,
      sourceId: entry.id,
    }).id;
  };
  const record = (input: LedgerEntryInput): LedgerEntry => {
    requiredStaff(input.staffId);
    const entry = ledger.record(input);
    if (entry.paymentMethod === null) return entry;
    return ledger.update({
      id: entry.id,
      version: entry.version,
      cashMovementId: postMovement(entry),
    });
  };

  const channels = {
    "staff.employee:list": listStaff,
    "staff.employee:save": ({
      id,
      version,
      ...values
    }: Record<string, unknown> & { id?: string; version?: number }) => {
      const previous = id === undefined ? null : staffRow(requiredStaff(id));
      return staffRow(
        requiredStaff(
          saveStaff({ values, version: version as number }, previous)
        )
      );
    },
    "personnel.summary": (input: {
      month?: string;
      status?: "active" | "left";
      search?: string;
    }) => {
      const at = input.month ?? thisMonth();
      const status = input.status ?? "active";
      const search = input.search?.trim() ?? "";
      const cards = new Map(
        employees.staff
          .list({ status: "all", limit: 500 })
          .rows.map((card) => [card.id, card])
      );
      const rows = ledger
        .summary({
          status: "all",
          month: at,
          ...(search === "" ? {} : { search }),
        })
        .filter((row) => {
          const card = cards.get(row.staffId);
          return status === "left"
            ? card?.status === "left"
            : card !== undefined && card.status !== "left";
        })
        .map((row) => {
          const figures = figuresOf(row.staffId, at);
          return {
            id: row.staffId,
            name: row.name,
            title: (cards.get(row.staffId) as StaffRow).title,
            monthlySalary: row.monthlySalary,
            entitlement: figures.entitlement,
            paid: figures.paid,
            remaining: row.remaining,
          };
        });
      const counts = { active: 0, left: 0 };
      for (const card of cards.values())
        counts[card.status === "left" ? "left" : "active"] += 1;
      return { month: at, rows, counts };
    },
    "personnel.person": ({
      staff,
      month,
    }: {
      staff: string;
      month?: string;
    }) => {
      const card = requiredStaff(staff);
      const contact = party.contacts.get(card.contactId as never) as {
        phoneE164: string;
      };
      const resource = ports.resources.find(card.id);
      const at = month ?? thisMonth();
      const salaries = ledger.salaries(card.id);
      return {
        card: {
          id: card.id,
          version: card.version,
          name: card.name,
          title: card.title,
          phone: contact.phoneE164,
          skills: card.skills.map((skill) => ({
            id: skill.skillId,
            name: (employees.skills.get(skill.skillId) as { name: string })
              .name,
          })),
          status: card.status,
          hiredOn: card.hiredOn,
          leftOn: card.leftOn,
        },
        salaries: salaries.map((salary) => ({
          id: salary.id,
          version: salary.version,
          validFrom: salary.validFrom,
          amount: salary.amount,
          note: salary.note,
        })),
        monthlySalary:
          salaries.find((salary) => salary.validFrom <= at)?.amount ?? null,
        resource:
          resource === null
            ? null
            : {
                id: resource.id,
                version: resource.version,
                name: resource.name,
                dailyCapacityMin: resource.dailyCapacityMin,
                status: resource.status,
              },
        figures: figuresOf(card.id, at),
      };
    },
    "personnel.ledger": ({
      staff,
      month,
    }: {
      staff: string;
      month?: string | null;
    }) => ledgerOf(requiredStaff(staff).id, month ?? null),
    "personnel.staff.create": (input: {
      name: string;
      phone?: string;
      title?: string;
      skills?: string[];
      hiredOn: string;
      salary: number;
      isPlanned: boolean;
    }) => {
      const contact = party.contacts.save({
        kind: "employee",
        entity: "person",
        openAccount: false,
        name: input.name,
        ...(input.phone === undefined || input.phone === ""
          ? {}
          : { phone: input.phone }),
      });
      const skills = skillCodes(input.skills ?? []);
      const card = employees.staff.save({
        contactId: contact.id,
        title: input.title ?? "",
        hiredOn: input.hiredOn,
        skills,
      });
      ledger.setSalary({
        staffId: card.id,
        validFrom: monthOf(input.hiredOn),
        amount: input.salary,
      });
      if (input.isPlanned)
        ports.resources.save({
          personId: card.id,
          name: card.name,
          skills,
          attributes:
            input.phone === undefined || input.phone === ""
              ? {}
              : { phone: input.phone },
        });
      return { id: card.id };
    },
    "personnel.pay.set": ({
      staff,
      validFrom,
      amount,
      version,
    }: {
      staff: string;
      validFrom: string;
      amount: number;
      version?: number;
    }) => {
      const salary = ledger.setSalary({
        staffId: requiredStaff(staff).id,
        validFrom,
        amount,
        ...(version === undefined ? {} : { version }),
      });
      return { id: salary.id, version: salary.version };
    },
    "personnel.pay.remove": ({
      id,
      version,
    }: {
      id: string;
      version: number;
    }) => {
      ledger.removeSalary(id, version);
      return {};
    },
    "personnel.payment.record": (input: {
      staff: string;
      kind: "advance" | "salary_payment";
      amount: number;
      date: string;
      method: "cash" | "transfer";
      description?: string;
    }) => {
      const entry = record({
        staffId: input.staff,
        kind: input.kind,
        date: input.date,
        amount: input.amount,
        paymentMethod: input.method,
        ...(input.description === undefined
          ? {}
          : { description: input.description }),
      });
      return { id: entry.id, movement: entry.cashMovementId };
    },
    "personnel.expense.record": (input: {
      staff: string;
      paidBy: "business" | "staff";
      expenseType: "meal" | "travel" | "job";
      amount: number;
      date: string;
      method: "cash" | "transfer";
      description?: string;
    }) => {
      const entry = record({
        staffId: input.staff,
        kind: input.paidBy === "business" ? "business_expense" : "own_expense",
        date: input.date,
        amount: input.amount,
        expenseType: input.expenseType,
        ...(input.paidBy === "business" ? { paymentMethod: input.method } : {}),
        ...(input.description === undefined
          ? {}
          : { description: input.description }),
      });
      return { id: entry.id, movement: entry.cashMovementId };
    },
    "personnel.adjust": (input: {
      staff: string;
      month: string;
      amount: number;
      description: string;
    }) => {
      const today = ports.today();
      const entry = record({
        staffId: input.staff,
        kind: "adjustment",
        date: monthOf(today) === input.month ? today : `${input.month}-01`,
        month: input.month,
        amount: input.amount,
        description: input.description,
      });
      return { id: entry.id };
    },
    "personnel.entry.remove": ({
      id,
      version,
    }: {
      id: string;
      version: number;
    }) => {
      const entry =
        ledger.get(id) ?? refuse("NOT_FOUND", "ledgerEntryNotFound");
      if (entry.kind === "commission") refuse("BLOCKED", "commissionEntry");
      if (entry.cashMovementId !== null)
        ports.reverseMovement(entry.cashMovementId, {
          reason: `${LABELS[entry.kind] as string} silindi · ${entry.staffName}`,
        });
      ledger.remove(entry.id, version);
      return {};
    },
    /** The registry's `postCommission`, called by the commission module. */
    postCommission: ({
      periodId,
      label,
      endsOn,
      lines,
    }: {
      periodId: string;
      label: string;
      endsOn: string;
      lines: { staffId: string; amount: number }[];
    }) => {
      for (const line of lines) {
        if (line.amount <= 0) continue;
        ledger.record({
          staffId: line.staffId,
          kind: "commission",
          date: endsOn,
          month: monthOf(endsOn),
          amount: line.amount,
          description: `${LABELS.commission as string} · ${label}`,
          sourceType: "commission.statement",
          sourceId: `${periodId}:${line.staffId}`,
        });
      }
      return {};
    },
  };
  /** An operation in one transaction, as the engine's table ran it. */
  return (channel: string, input: object): unknown =>
    data.transaction(() =>
      (
        channels[channel as keyof typeof channels] as (input: object) => unknown
      )(input)
    );
};

/** The engine's `STAFF_STATEMENT_TEMPLATE` source. */
const OLD_STATEMENT_SOURCE = `{{> letterhead}}
<div class="hd-section">01 · PERSONEL</div>
<div class="hd-boxes">
<div class="hd-field hd-field--2"><div class="hd-field__label">Ad soyad</div><div class="hd-field__value">{{person.name}}</div></div>
<div class="hd-field"><div class="hd-field__label">Görev</div><div class="hd-field__value">{{person.title | default:"–"}}</div></div>
<div class="hd-field"><div class="hd-field__label">Aylık net maaş</div><div class="hd-field__value">{{person.monthlySalary | money}}</div></div>
<div class="hd-field hd-field--key"><div class="hd-field__label">Dönem</div><div class="hd-field__value">{{period}}</div></div>
</div>
<div class="hd-section">02 · HAREKETLER</div>
<table class="hd-table">
<thead><tr><th>Gün</th><th>Hareket</th><th>Açıklama</th><th class="num">Tutar</th><th class="num">Kalan alacak</th></tr></thead>
<tbody>
<tr><td></td><td>Devreden</td><td></td><td class="num"></td><td class="num">{{opening | money}}</td></tr>
{{#each rows as row}}
<tr><td>{{row.date | day}}</td><td>{{row.kindLabel}}</td><td>{{row.description | default:"–"}}</td><td class="num">{{row.signed | money}}</td><td class="num">{{row.remaining | money}}</td></tr>
{{else}}
<tr><td colspan="5" class="hd-muted">Bu dönemde hareket yok.</td></tr>
{{/each}}
</tbody>
</table>
<table class="hd-totals">
<tr><td>Hak edilen</td><td class="num">{{totals.entitlement | money}}</td></tr>
<tr><td>Ödenen</td><td class="num">{{totals.paid | money}}</td></tr>
<tr><td>{{remainingLabel}}</td><td class="num">{{remainingAmount | money}}</td></tr>
<tr><td>İşletmenin personel masrafı</td><td class="num">{{totals.businessExpenses | money}}</td></tr>
</table>
<p class="hd-note">İşletmenin personel için yaptığı masraf kalan alacağı değiştirmez. Bordro, SGK ve brütten nete hesaplama bu dökümde yoktur.</p>
{{> footer}}`;

export { createOldEngine, OLD_STATEMENT_SOURCE, OldRefusal };
