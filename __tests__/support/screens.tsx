import { AppKitProvider } from "@handijitcom/app-kit/react";
import {
  fireEvent,
  render as renderBare,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { ToastPortal } from "@handijitcom/ui";
import type { ReactElement } from "react";

import { EmployeeError } from "../../lib/index";
import { StaffProvider } from "../../lib/react";
import type { StaffProviderProps } from "../../lib/react";
import { openAccount } from "./account";
import type { AccountWorldOptions } from "./account";
import { openRecords } from "./record";

/** Tuesday 15 December 2026, noon in Istanbul. */
const START = Date.parse("2026-12-15T09:00:00.000Z");

/**
 * A world for the screens: the staff record's and the account's channels over one file, answered
 * as a program's bridge does (a promise, a copy of the value, a rejection for a refusal). `fail`
 * makes the next call of a channel reject.
 */
const screenWorld = (options: AccountWorldOptions = {}) => {
  const account = openAccount({
    start: START,
    ops: { rent: true },
    ...options,
  });
  const records = openRecords({ planning: account.planning }, {}, account);
  const calls: { channel: string; input: unknown }[] = [];
  const failures = new Map<string, unknown>();
  const call = async <T,>(channel: string, input?: unknown): Promise<T> => {
    calls.push({ channel, input });
    await Promise.resolve();
    if (failures.has(channel)) {
      const error = failures.get(channel);
      failures.delete(channel);
      throw error as Error;
    }
    const answer = (
      channel.startsWith("staff.")
        ? records.call(channel, input)
        : account.answer(channel, input)
    ) as {
      ok?: boolean;
      row?: unknown;
      value?: unknown;
      message: string;
      code: never;
      fields: [];
      details: Record<string, string>;
    };
    if (answer.ok === false)
      throw new EmployeeError(answer.message, answer.code, {
        fields: answer.fields,
        details: answer.details,
      });
    return structuredClone(answer.row ?? answer.value ?? answer) as T;
  };
  return {
    ...account,
    records,
    calls,
    bridge: call,
    fail: (channel: string, error: unknown = new Error("lost")): void => {
      failures.set(channel, error);
    },
    /** The input of the last call of a channel. */
    lastInput: (channel: string): unknown =>
      calls.findLast((each) => each.channel === channel)?.input,
  };
};

type ScreenWorld = ReturnType<typeof screenWorld>;

/** A screen inside the program's providers, in its main landmark. */
const mount = (
  world: ScreenWorld,
  ui: ReactElement,
  options: Partial<StaffProviderProps> = {}
) =>
  renderBare(
    <AppKitProvider>
      <StaffProvider call={world.bridge} now={() => START} {...options}>
        <main>{ui}</main>
        <ToastPortal />
      </StaffProvider>
    </AppKitProvider>
  );

/** Picks an option of a ui `Select` by its name. */
const choose = async (
  name: RegExp | string,
  option: RegExp | string
): Promise<void> => {
  await waitFor(() => {
    const box = screen.getByRole("combobox", { name });
    if (box.getAttribute("aria-expanded") !== "true") fireEvent.click(box);
    screen.getByRole("option", { name: option });
  });
  fireEvent.click(screen.getByRole("option", { name: option }));
};

/** Types into the input labelled `label` and leaves it. */
const type = (label: RegExp | string, value: string): void => {
  const input = screen.getByLabelText(label, { selector: "input, textarea" });
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};

const click = (name: RegExp | string): void => {
  fireEvent.click(screen.getByRole("button", { name }));
};

/** Presses a chip of a choice. */
const press = (name: RegExp | string): void => {
  fireEvent.click(screen.getByRole("radio", { name }));
};

/** The text of a table's rows, cell by cell. */
const cells = (table: string): string[][] =>
  within(screen.getByRole("table", { name: table }))
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent)
    );

export { cells, choose, click, mount, press, screenWorld, START, type };
export type { ScreenWorld };
