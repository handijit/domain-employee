import type { StaffAccountAction } from "../types/account";

type Access = "read" | "write";

const ACTIONS: Readonly<
  Record<StaffAccountAction, { readonly name: string; readonly access: Access }>
> = Object.freeze({
  summary: { name: "summary", access: "read" },
  person: { name: "person", access: "read" },
  ledger: { name: "ledger", access: "read" },
  hire: { name: "staff.create", access: "write" },
  setSalary: { name: "pay.set", access: "write" },
  removeSalary: { name: "pay.remove", access: "write" },
  pay: { name: "payment.record", access: "write" },
  expense: { name: "expense.record", access: "write" },
  adjust: { name: "adjust", access: "write" },
  receiveRent: { name: "rent.receive", access: "write" },
  removeEntry: { name: "entry.remove", access: "write" },
});

/** The channel of each account operation under an engine's prefix (`personnel.pay.set`). */
const staffAccountChannels = (
  prefix = "personnel"
): Readonly<Record<StaffAccountAction, string>> =>
  Object.freeze(
    Object.fromEntries(
      Object.entries(ACTIONS).map(([action, { name }]) => [
        action,
        `${prefix}.${name}`,
      ])
    ) as Record<StaffAccountAction, string>
  );

/**
 * The access of each account channel, for an engine's channel list
 * (`engineChannels({ operations: { ...staffAccountOperations(), … } })`). The rent channel is
 * there only for an engine that rents out places (`rent`).
 */
const staffAccountOperations = (
  prefix = "personnel",
  { rent = false }: { readonly rent?: boolean } = {}
): Readonly<Record<string, Access>> =>
  Object.freeze(
    Object.fromEntries(
      Object.entries(ACTIONS)
        .filter(([action]) => rent || action !== "receiveRent")
        .map(([, { name, access }]) => [`${prefix}.${name}`, access])
    )
  );

export { staffAccountChannels, staffAccountOperations };
