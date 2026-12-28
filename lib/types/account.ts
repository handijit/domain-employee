import type { Period } from "@handijitcom/app-kit";

import type {
  ExpenseType,
  LedgerEntry,
  LedgerKind,
  PaymentMethod,
} from "./model";
import type { SalaryId, SkillId, StaffId } from "./ids";

// What the staff account answers (`createStaffAccount`, `staffAccountOps`) and its screens show.
// Every amount is in kuruş, every month `YYYY-MM`.

/** What the account operations do, each a channel of its own (`staffAccountChannels`). */
type StaffAccountAction =
  | "summary"
  | "person"
  | "ledger"
  | "hire"
  | "setSalary"
  | "removeSalary"
  | "pay"
  | "expense"
  | "adjust"
  | "receiveRent"
  | "removeEntry";

/** Whose accounts the list shows: those who work here (suspended ones too), or who left. */
type StaffAccountStatus = "active" | "left";

/** A month's figures of a person. */
type StaffFigures = {
  readonly month: string;
  readonly entitlement: number;
  readonly paid: number;
  readonly businessExpenses: number;
  readonly rentCharged: number;
  readonly rentPaid: number;
  /** What the person is owed at the month's end, and what was carried into the month. */
  readonly remaining: number;
  readonly carried: number;
};

/** A person in the account list. */
type StaffAccountRow = {
  readonly id: StaffId;
  readonly name: string;
  readonly title: string;
  /** The salary in effect that month, or null for none. */
  readonly monthlySalary: number | null;
  readonly entitlement: number;
  readonly rentCharged: number;
  readonly paid: number;
  readonly remaining: number;
};

/** The account list of a month. */
type StaffAccountSummary = {
  readonly month: string;
  readonly rows: readonly StaffAccountRow[];
  /** How many cards each list has, whatever is searched. */
  readonly counts: Readonly<Record<StaffAccountStatus, number>>;
};

/** A person's page: the card, the salaries, the place in the plan and a month's figures. */
type StaffPerson = {
  readonly card: {
    readonly id: StaffId;
    readonly version: number;
    readonly name: string;
    readonly title: string;
    readonly phone: string;
    readonly skills: readonly { readonly id: SkillId; readonly name: string }[];
    readonly status: string;
    readonly hiredOn: string | null;
    readonly leftOn: string | null;
  };
  /** Newest start first. */
  readonly salaries: readonly {
    readonly id: SalaryId;
    readonly version: number;
    readonly validFrom: string;
    readonly amount: number;
    readonly note: string;
  }[];
  readonly monthlySalary: number | null;
  readonly resource: {
    readonly id: string;
    readonly version: number;
    readonly name: string;
    readonly dailyCapacityMin: number | null;
    readonly status: string;
  } | null;
  readonly figures: StaffFigures;
};

/** A movement of a person's account. */
type StaffMovement = {
  /** The entry's id and version; null for a month's accrued salary, which is not an entry. */
  readonly id: string | null;
  readonly version: number | null;
  readonly kind: LedgerKind | "salary";
  readonly kindLabel: string;
  readonly date: string;
  readonly month: string;
  readonly description: string;
  /** What an expense was for and how the money moved, in the user's words. */
  readonly expenseType: string;
  readonly paymentMethod: string | null;
  /** How the money moved, or null when none did. */
  readonly method: PaymentMethod | null;
  /** As entered (an adjustment's is signed; a row that takes an entry back has the opposite). */
  readonly amount: number;
  /** What it does to what the person is owed: + entitlement, - paid, 0 a staff cost. */
  readonly signed: number;
  /** What the person is owed after it (kalan alacak). */
  readonly remaining: number;
  /** An entry the engine posted goes with its own record, and one taken back is taken back once. */
  readonly isRemovable: boolean;
};

/** The days of an account: a month (`YYYY-MM`), null for every month, or two days (either may be open). */
type StaffAccountDays = string | Period | null;

/** A person's movements of a month, of two days or from the start, oldest first. */
type StaffAccountView = {
  /** The month asked, or null for all of them and for two days. */
  readonly month: string | null;
  /** The months read; of two days, those the account has. */
  readonly from: string;
  readonly to: string;
  /** What the person was owed before the first of these days. */
  readonly opening: number;
  readonly rows: readonly StaffMovement[];
  readonly totals: {
    readonly entitlement: number;
    readonly paid: number;
    readonly businessExpenses: number;
    readonly rentCharged: number;
    readonly rentPaid: number;
    readonly remaining: number;
  };
};

/** What the printed statement is filled with, beside the company's letterhead. */
type StaffStatement = {
  readonly document: { readonly title: string; readonly subtitle: string };
  readonly person: {
    readonly name: string;
    readonly title: string;
    readonly monthlySalary: number;
  };
  readonly period: string;
  readonly opening: number;
  readonly rows: readonly {
    readonly date: string;
    readonly kindLabel: string;
    readonly description: string;
    readonly signed: number;
    readonly remaining: number;
  }[];
  readonly totals: StaffAccountView["totals"];
  readonly rentChargedLabel: string;
  readonly rentPaidLabel: string;
  readonly remainingLabel: string;
  /** Without a sign: the label says who owes. */
  readonly remainingAmount: number;
};

/** A new person: the card over a contact of its own, the salary and a place in the plan. */
type StaffHireInput = {
  readonly name: string;
  readonly phone?: string | undefined;
  readonly title?: string | undefined;
  /** Skill ids. */
  readonly skills?: readonly string[] | undefined;
  readonly hiredOn: string;
  /** The monthly net salary, from the month of joining. */
  readonly salary: number;
  readonly isPlanned: boolean;
};

/** An advance (or a partial payment) or a salary payment. */
type StaffPayInput = {
  readonly staffId: string;
  readonly kind: "advance" | "salary_payment";
  readonly amount: number;
  readonly date: string;
  readonly method: PaymentMethod;
  readonly description?: string | undefined;
  /** The engine's questions already answered with yes: handed to `money.post` as they came. */
  readonly accept?: readonly string[] | undefined;
};

/** An expense: the business's for the person, or the person's own for the job. */
type StaffExpenseInput = {
  readonly staffId: string;
  readonly paidBy: "business" | "staff";
  readonly expenseType: ExpenseType;
  readonly amount: number;
  readonly date: string;
  /** Required when the business paid. */
  readonly method?: PaymentMethod | undefined;
  readonly description?: string | undefined;
  /** The engine's questions already answered with yes: handed to `money.post` as they came. */
  readonly accept?: readonly string[] | undefined;
};

/** A signed correction of a month, with its reason. */
type StaffAdjustInput = {
  readonly staffId: string;
  readonly month: string;
  readonly amount: number;
  readonly description: string;
};

/** Rent a person pays in for their place. */
type StaffRentInput = {
  readonly staffId: string;
  readonly amount: number;
  readonly date: string;
  readonly method: PaymentMethod;
  readonly description?: string | undefined;
  /** The engine's questions already answered with yes: handed to `money.post` as they came. */
  readonly accept?: readonly string[] | undefined;
};

/** An entry the engine posts for a record of its own (a tip, a period's rent). */
type StaffPostInput = {
  readonly staffId: string;
  readonly kind: LedgerKind;
  readonly date: string;
  /** Default the date's month. */
  readonly month?: string;
  readonly amount: number;
  readonly description?: string;
  readonly paymentMethod?: PaymentMethod;
  /** One live entry per source. */
  readonly sourceType: string;
  readonly sourceId: string;
};

/** An approved commission period, posted to each person once. */
type StaffCommissionPosting = {
  readonly periodId: string;
  /** The period's name ("Aralık 2026"). */
  readonly label: string;
  readonly endsOn: string;
  /** A line that is not above zero is not posted. */
  readonly lines: readonly {
    readonly staffId: string;
    readonly amount: number;
  }[];
};

/** The staff account of an engine (`/sqlite`'s `createStaffAccount`). */
type StaffAccount = {
  readonly summary: (query?: {
    readonly month?: string | undefined;
    readonly status?: StaffAccountStatus | undefined;
    readonly search?: string | undefined;
  }) => StaffAccountSummary;
  readonly person: (staffId: string, month?: string) => StaffPerson;
  /**
   * The movements of a month, or every one from the start (at most the last 240 months), each month's
   * together. Of two days they are in the order of their days, and what the days before them left is
   * the opening; a salary is on the first of its month.
   */
  readonly ledger: (
    staffId: string,
    days?: StaffAccountDays
  ) => StaffAccountView;
  /** What the printed statement of the same days is filled with. */
  readonly statement: (
    staffId: string,
    days?: StaffAccountDays
  ) => StaffStatement;
  readonly hire: (input: StaffHireInput) => StaffId;
  /**
   * Removes a card added by mistake (`staff.restore` brings it back, its salary too); one whose
   * account has an entry is refused (`staffHasEntries`).
   */
  readonly removeStaff: (staffId: string, version: number) => void;
  /** Pays anyone, someone who left too; money of a day that has not come is refused (`futurePayment`). */
  readonly pay: (input: StaffPayInput) => LedgerEntry;
  readonly expense: (input: StaffExpenseInput) => LedgerEntry;
  readonly adjust: (input: StaffAdjustInput) => LedgerEntry;
  readonly receiveRent: (input: StaffRentInput) => LedgerEntry;
  /**
   * Takes an entry back with its money movement (`ledger.remove`: on a later day it stays, and a row
   * with the opposite amount is added today); one the engine posted is refused.
   */
  readonly removeEntry: (entryId: string, version: number) => void;
  /** Posts an entry of an engine's record; a source already posted is refused. */
  readonly post: (input: StaffPostInput) => LedgerEntry;
  /** The same for a job that may run again: null when the source is already posted. */
  readonly postOnce: (input: StaffPostInput) => LedgerEntry | null;
  /** Takes an engine's record's entry back, with its money; whether there was one. */
  readonly unpost: (sourceType: string, sourceId: string) => boolean;
  readonly postCommission: (posting: StaffCommissionPosting) => void;
  /** Takes a period's posted commission off every account (its approval taken back); how many. */
  readonly unpostCommission: (posting: { readonly periodId: string }) => number;
};

export type {
  StaffAccount,
  StaffAccountAction,
  StaffAccountDays,
  StaffAccountRow,
  StaffAccountStatus,
  StaffAccountSummary,
  StaffAccountView,
  StaffAdjustInput,
  StaffCommissionPosting,
  StaffExpenseInput,
  StaffFigures,
  StaffHireInput,
  StaffMovement,
  StaffPayInput,
  StaffPerson,
  StaffPostInput,
  StaffRentInput,
  StaffStatement,
};
