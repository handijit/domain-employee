import { DataError } from "@handijitcom/data";
import { describe, expect, test } from "vitest";

import {
  asEmployeeClient,
  createEmployeeClient,
  createEmployeeDispatcher,
  EMPLOYEE_API_METHODS,
  EMPLOYEE_REFUSAL_CODES,
  EMPLOYEE_TEXTS,
  EMPLOYEE_WRITE_METHODS,
  EmployeeError,
  employeeError,
  hasErrors,
  isEmployeeError,
  reviveEmployeeError,
  toFieldIssues,
} from "../../lib/index";
import { missingId, openService } from "../support/db";

describe("errors", () => {
  test("a refusal's code, sentence, fields and reason", () => {
    const error = employeeError(EMPLOYEE_TEXTS, "skillInUse", {
      name: "Mekanik",
      count: 2,
    });
    expect(error).toBeInstanceOf(EmployeeError);
    expect(error).toMatchObject({
      name: "EmployeeError",
      code: "BLOCKED",
      message:
        "Mekanik uzmanlığı 2 personel kartında; önce kartlardan çıkarın.",
      fields: [],
      details: { reason: "skillInUse" },
    });
    expect(
      employeeError(EMPLOYEE_TEXTS, "invalid", {}, { a: "x", b: undefined })
    ).toMatchObject({
      code: "INVALID",
      fields: [{ field: "a", message: "x" }],
    });
    expect(employeeError(EMPLOYEE_TEXTS, "departmentCycle").code).toBe(
      "INVALID"
    );
    expect(isEmployeeError(error)).toBe(true);
    expect(isEmployeeError(new Error("x"))).toBe(false);
    expect(hasErrors({ a: undefined })).toBe(false);
    expect(hasErrors({ a: "x" })).toBe(true);
    expect(toFieldIssues({ a: undefined, b: "y" })).toEqual([
      { field: "b", message: "y" },
    ]);
    const revived = reviveEmployeeError({
      name: "EmployeeError",
      code: "NOT_FOUND",
      message: "m",
      fields: [],
      details: { reason: "staffNotFound" },
    });
    expect(revived).toMatchObject({
      code: "NOT_FOUND",
      message: "m",
      details: { reason: "staffNotFound" },
    });
    expect(
      Object.keys(EMPLOYEE_REFUSAL_CODES).every(
        (key) => key in EMPLOYEE_TEXTS.errors
      )
    ).toBe(true);
  });
});

describe("bridge", () => {
  test("the method lists cover every part, writes last", () => {
    const { service } = openService();
    const names = Object.entries(service).flatMap(([group, part]) =>
      Object.keys(part).map((name) => `${group}.${name}`)
    );
    expect([...EMPLOYEE_API_METHODS].sort()).toEqual(names.sort());
    expect(EMPLOYEE_WRITE_METHODS[0]).toBe("staff.save");
    expect(EMPLOYEE_WRITE_METHODS.length).toBe(18);
    expect(EMPLOYEE_WRITE_METHODS).toContain("ledger.record");
    expect(EMPLOYEE_WRITE_METHODS).not.toContain("ledger.balance");
  });

  test("a local client answers, revives refusals and refuses writes when read-only", async () => {
    const { service, contact } = openService();
    const client = asEmployeeClient(service);
    const card = await client.staff.save({ contactId: contact("Ali") });
    expect((await client.staff.list()).total).toBe(1);
    const refused = await client.staff
      .save({ contactId: card.contactId })
      .catch((error: unknown) => error);
    expect(isEmployeeError(refused)).toBe(true);
    expect(refused).toMatchObject({
      code: "CONFLICT",
      details: { reason: "contactHasStaff" },
    });
    const stale = await client.staff
      .save({ id: card.id, version: 9, title: "x" })
      .catch((error: unknown) => error);
    expect(stale).toBeInstanceOf(DataError);
    const frozen = asEmployeeClient(service, { readOnly: () => true });
    expect(await frozen.staff.get(card.id)).toMatchObject({ id: card.id });
    await expect(frozen.skills.save({ name: "x" })).rejects.toMatchObject({
      code: "READ_ONLY",
    });
  });

  test("a client over a dispatcher, as across a process", async () => {
    const { service } = openService();
    const dispatcher = createEmployeeDispatcher(service);
    const client = createEmployeeClient((method, args) =>
      dispatcher(method, args)
    );
    expect(await client.departments.list()).toEqual([]);
    await expect(client.staff.restore(missingId(), 1)).rejects.toMatchObject({
      name: "EmployeeError",
      code: "NOT_FOUND",
    });
    const frozen = createEmployeeDispatcher(service, { readOnly: () => true });
    const blocked = createEmployeeClient((method, args) =>
      frozen(method, args)
    );
    await expect(
      blocked.teams.add({ teamId: missingId(), staffId: missingId() })
    ).rejects.toMatchObject({ code: "READ_ONLY" });
  });
});
