import {
  DEFAULT_TIME_ZONE,
  fillText,
  mergeTexts,
  todayIso,
} from "@handijitcom/app-kit";
import { staffAccountChannels } from "@handijitcom/domain-employee";
import type { StaffAccountAction } from "@handijitcom/domain-employee";
import { createContext, useContext, useMemo } from "react";
import type { ReactElement, ReactNode } from "react";

import { STAFF_SCREEN_TEXTS } from "./texts";
import type { StaffScreenTextOverrides, StaffScreenTexts } from "./texts";

/** An operation's value over the program's bridge; a refusal rejects with its error. */
type StaffCall = <T>(channel: string, input?: unknown) => Promise<T>;

type StaffProviderProps = {
  readonly call: StaffCall;
  /** What the program calls one of its staff at work, and several. Default "Usta", "Ustalar". */
  readonly person?: string;
  readonly people?: string;
  /** The channel of the staff record (`staffRecord`). Default `staff.employee`. */
  readonly recordChannel?: string;
  /** The prefix of the account's channels (`staffAccountOps`). Default `personnel`. */
  readonly accountChannel?: string;
  /** Whether people are put in a plan (`is_planned`). Default true. */
  readonly hasPlanning?: boolean;
  /** Whether the program rents out places: adds the rent column and dialog. Default false. */
  readonly hasRent?: boolean;
  /** The company's time zone, where today is taken. Default `Europe/Istanbul`. */
  readonly timeZone?: string;
  /** The clock; default the computer's. */
  readonly now?: () => number;
  readonly texts?: StaffScreenTextOverrides;
  readonly children: ReactNode;
};

/** What the staff screens share. */
type StaffScreens = {
  readonly call: StaffCall;
  readonly channels: Readonly<Record<StaffAccountAction, string>>;
  readonly recordChannel: string;
  readonly person: string;
  readonly hasPlanning: boolean;
  readonly hasRent: boolean;
  /** Today in the company's time zone. */
  readonly today: () => string;
  readonly texts: StaffScreenTexts;
  /** A sentence with its values and the program's words for its staff filled in. */
  readonly say: (
    text: string,
    values?: Readonly<Record<string, string | number>>
  ) => string;
};

const Screens = createContext<StaffScreens | null>(null);
const lower = (word: string): string => word.toLocaleLowerCase("tr-TR");
const systemClock = (): number => Date.now();

/** Gives the staff screens under it the program's bridge, words and clock. */
const StaffProvider = ({
  call,
  person = "Usta",
  people = "Ustalar",
  recordChannel = "staff.employee",
  accountChannel = "personnel",
  hasPlanning = true,
  hasRent = false,
  timeZone = DEFAULT_TIME_ZONE,
  now = systemClock,
  texts,
  children,
}: StaffProviderProps): ReactElement => {
  const value = useMemo<StaffScreens>(
    () => ({
      call,
      channels: staffAccountChannels(accountChannel),
      recordChannel,
      person,
      hasPlanning,
      hasRent,
      today: () => todayIso(now(), timeZone),
      texts: mergeTexts(STAFF_SCREEN_TEXTS, texts),
      say: (text, values = {}) =>
        fillText(text, {
          person,
          people,
          personLower: lower(person),
          peopleLower: lower(people),
          ...values,
        }),
    }),
    [
      call,
      accountChannel,
      recordChannel,
      person,
      people,
      hasPlanning,
      hasRent,
      timeZone,
      now,
      texts,
    ]
  );
  return <Screens.Provider value={value}>{children}</Screens.Provider>;
};

const useStaffScreens = (): StaffScreens => {
  const screens = useContext(Screens);
  if (screens === null)
    throw new Error("The staff screens must be inside a StaffProvider");
  return screens;
};

export { StaffProvider, useStaffScreens };
export type { StaffCall, StaffProviderProps, StaffScreens };
