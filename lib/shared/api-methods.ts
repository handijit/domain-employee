import {
  createLocalClient,
  createServiceClient,
  createServiceDispatcher,
} from "@handijitcom/data";
import type { ServiceDispatcher, ServiceInvoke } from "@handijitcom/data";

import type { EmployeeApi, EmployeeClient, EmployeeMethod } from "../types/api";
import { reviveEmployeeError } from "./errors";

/**
 * Every method of `EmployeeApi` by its bridge name (`staff.save`), for the data process's
 * bridge (`@handijitcom/data`'s service client and dispatcher). Reads first, then writes;
 * `EMPLOYEE_WRITE_METHODS` names the writes, which a read-only (expired) program refuses.
 */
const EMPLOYEE_API_METHODS: readonly EmployeeMethod[] = Object.freeze([
  "staff.get",
  "staff.list",
  "staff.byContact",
  "staff.byUser",
  "staff.titles",
  "staff.resolve",
  "departments.get",
  "departments.list",
  "departments.tree",
  "teams.members",
  "teams.ofStaff",
  "skills.get",
  "skills.list",
  "qualifications.validity",
  "qualifications.holds",
  "ledger.salaries",
  "ledger.get",
  "ledger.bySource",
  "ledger.entries",
  "ledger.balance",
  "ledger.months",
  "ledger.summary",
  "staff.save",
  "staff.linkUser",
  "staff.refreshName",
  "staff.remove",
  "staff.restore",
  "departments.save",
  "departments.remove",
  "teams.add",
  "teams.setLead",
  "teams.remove",
  "skills.save",
  "skills.ensure",
  "skills.remove",
  "ledger.setSalary",
  "ledger.removeSalary",
  "ledger.record",
  "ledger.update",
  "ledger.remove",
] as const);

/** The methods that write. */
const EMPLOYEE_WRITE_METHODS: readonly EmployeeMethod[] = Object.freeze(
  EMPLOYEE_API_METHODS.slice(EMPLOYEE_API_METHODS.indexOf("staff.save"))
);

/** The error revivers of the module's client: an `EmployeeError` comes back as one. */
const EMPLOYEE_ERROR_REVIVERS = Object.freeze({
  EmployeeError: reviveEmployeeError,
});

/** The service with one key per bridge name, as data's dispatcher calls it. */
type FlatApi = {
  [Method in EmployeeMethod]: Method extends `${infer Group}.${infer Name}`
    ? Group extends keyof EmployeeApi
      ? Name extends keyof EmployeeApi[Group]
        ? EmployeeApi[Group][Name]
        : never
      : never
    : never;
};

const split = (method: string): [string, string] =>
  method.split(".") as [string, string];

/** The service flattened to its bridge names. */
const flatten = (api: EmployeeApi): FlatApi =>
  Object.fromEntries(
    EMPLOYEE_API_METHODS.map((method) => {
      const [group, name] = split(method);
      const part = api[group as keyof EmployeeApi] as unknown as Record<
        string,
        (...args: unknown[]) => unknown
      >;
      return [method, (...args: unknown[]) => part[name]?.(...args)];
    })
  ) as unknown as FlatApi;

/** A flat client grouped again by namespace (`client.staff.save`). */
const nest = (flat: Record<string, unknown>): EmployeeClient => {
  const client: Record<string, Record<string, unknown>> = {};
  for (const method of EMPLOYEE_API_METHODS) {
    const [group, name] = split(method);
    (client[group] ??= {})[name] = flat[method];
  }
  return client as unknown as EmployeeClient;
};

/**
 * The renderer's half of the bridge: `EmployeeClient` over the program's `invoke` (one IPC
 * channel that carries the method's name and arguments). A refusal comes back as an
 * `EmployeeError` with its code, fields and details; a stale version as data's `DataError`
 * (`VERSION_CONFLICT`).
 */
const createEmployeeClient = (invoke: ServiceInvoke): EmployeeClient =>
  nest(
    createServiceClient<FlatApi, EmployeeMethod>({
      methods: EMPLOYEE_API_METHODS,
      invoke,
      errors: EMPLOYEE_ERROR_REVIVERS,
    })
  );

/**
 * The data process's half: answers an `EmployeeClient`'s calls with the service, refuses the
 * writes while `readOnly()` is true (the license is not in force), and sends every
 * refusal as plain data so its code, fields and details cross the process.
 */
const createEmployeeDispatcher = (
  service: EmployeeApi,
  { readOnly }: { readOnly?: () => boolean } = {}
): ServiceDispatcher =>
  createServiceDispatcher<FlatApi, EmployeeMethod, undefined>({
    methods: EMPLOYEE_API_METHODS,
    service: flatten(service),
    writes: EMPLOYEE_WRITE_METHODS,
    ...(readOnly === undefined ? {} : { readOnly }),
  });

/**
 * The service as a screen calls it, through `@handijitcom/data`'s local client: every call goes
 * through the dispatcher and a structured clone, as an IPC round trip makes it, and a refusal
 * comes back as an `EmployeeError`. For tests, stories and a single-process host; `readOnly`
 * refuses the writes as an expired program does.
 */
const asEmployeeClient = (
  service: EmployeeApi,
  { readOnly }: { readOnly?: () => boolean } = {}
): EmployeeClient =>
  nest(
    createLocalClient<FlatApi, EmployeeMethod>({
      methods: EMPLOYEE_API_METHODS,
      service: flatten(service),
      writes: EMPLOYEE_WRITE_METHODS,
      errors: EMPLOYEE_ERROR_REVIVERS,
      ...(readOnly === undefined ? {} : { readOnly }),
    })
  );

export {
  asEmployeeClient,
  createEmployeeClient,
  createEmployeeDispatcher,
  EMPLOYEE_API_METHODS,
  EMPLOYEE_ERROR_REVIVERS,
  EMPLOYEE_WRITE_METHODS,
};
