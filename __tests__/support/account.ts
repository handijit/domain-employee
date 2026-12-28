import type { StaffAccountView } from "../../lib/index";
import { EmployeeError } from "../../lib/index";
import { createStaffAccount, staffAccountOps } from "../../lib/sqlite";
import type {
  StaffAccountOptions,
  StaffAccountOpsOptions,
  StaffMoneyMovement,
  StaffPlace,
  StaffPlanningPort,
} from "../../lib/sqlite";
import { missingId, openService } from "./db";

type Posted = StaffMoneyMovement & { id: string };

/** A till that keeps what is posted; `isOpen` false refuses cash as a closed till does. */
const createMoney = () => {
  const posted: Posted[] = [];
  const reversed: { id: string; reason: string }[] = [];
  const state = { isOpen: true, holds: Infinity };
  return {
    posted,
    reversed,
    state,
    post: (movement: StaffMoneyMovement): string => {
      if (!state.isOpen && movement.method === "cash")
        throw new Error("the till is closed");
      // A till that is short asks, as domain-treasury does.
      if (
        movement.amount > state.holds &&
        !(movement.accept ?? []).includes("shortBalance")
      )
        throw new EmployeeError("Kasada o kadar para yok.", "CONFLICT", {
          details: { accept: "shortBalance", field: "amount" },
        });
      const id = missingId(900 + posted.length);
      posted.push({ ...movement, id });
      return id;
    },
    reverse: (id: string, { reason }: { readonly reason: string }): void => {
      reversed.push({ id, reason });
    },
  };
};

type Place = StaffPlace & {
  personId: string;
  skills: string[];
  attributes: Readonly<Record<string, unknown>>;
};

/** A plan of people, as domain-scheduling's `staffResources` answers it. */
const createPlanning = (): StaffPlanningPort & { places: Place[] } => {
  const places: Place[] = [];
  return {
    places,
    find: (personId) =>
      places.find((place) => place.personId === personId) ?? null,
    save: ({ personId, ...given }) => {
      const index = places.findIndex((place) => place.personId === personId);
      const before = places[index];
      const place: Place = {
        dailyCapacityMin: null,
        status: "in_service",
        skills: [],
        attributes: {},
        ...before,
        ...given,
        personId,
        id: before?.id ?? `r${String(places.length + 1)}`,
        version: (before?.version ?? 0) + 1,
      };
      places[index === -1 ? places.length : index] = place;
      return place;
    },
  };
};

type AccountWorldOptions = {
  account?: Partial<StaffAccountOptions>;
  ops?: StaffAccountOpsOptions;
  start?: number;
  isOn?: boolean;
};

/** The staff account and its channels over a fresh file, with a till and a plan. */
const openAccount = ({
  account: accountOptions = {},
  ops: opsOptions = {},
  start,
  isOn = true,
}: AccountWorldOptions = {}) => {
  const opened = openService({}, start === undefined ? {} : { start });
  const { data, party, service } = opened;
  const money = createMoney();
  const planning = createPlanning();
  const undone: string[] = [];
  const account = createStaffAccount(data, service, {
    money,
    contacts: party.contacts,
    planning,
    ...accountOptions,
  });
  const ops = staffAccountOps(
    {
      isModuleOn: () => isOn,
      track: (label, work) => {
        undone.push(label);
        return data.transaction(work);
      },
      transaction: (work) => data.transaction(work),
    },
    service,
    account,
    opsOptions
  );
  type Answer = {
    ok: boolean;
    value: unknown;
    code: string;
    message: string;
    fields: { field: string; message: string }[];
    details: { reason?: unknown };
  };
  const answer = (channel: string, input?: unknown): Answer => {
    const operation = ops[channel];
    if (operation === undefined) throw new Error(`no channel ${channel}`);
    return operation(input) as Answer;
  };
  return {
    ...opened,
    money,
    planning,
    undone,
    account,
    ops,
    answer,
    /** An operation's value; a refusal fails the test. */
    call: <T>(channel: string, input?: unknown): T => {
      const answered = answer(channel, input);
      if (!answered.ok) throw new Error(`${channel}: ${answered.message}`);
      return answered.value as T;
    },
    /** A refusal: its code, reason and fields. */
    refused: (channel: string, input?: unknown) => {
      const answered = answer(channel, input);
      if (answered.ok) throw new Error(`${channel} went through`);
      return {
        code: answered.code,
        reason: answered.details.reason,
        fields: answered.fields.map((issue) => issue.field),
      };
    },
    /** A person's movements in short: kind, effect, what is left. */
    movesOf: (view: StaffAccountView) =>
      view.rows.map((row) => [row.kind, row.signed, row.remaining]),
  };
};

/** Lira as kuruş. */
const tl = (lira: number): number => lira * 100;

export { createMoney, createPlanning, openAccount, tl };
export type { AccountWorldOptions };
