import type {
  EMPLOYMENT_TYPES,
  EXPENSE_TYPES,
  LEDGER_KINDS,
  PAYMENT_METHODS,
  SKILL_KINDS,
  STAFF_STATUSES,
  UNIT_KINDS,
  VALIDITY_STATUSES,
} from "../shared/constants";
import type {
  DepartmentId,
  LedgerEntryId,
  SalaryId,
  SkillId,
  StaffId,
  StaffSkillId,
  TeamMemberId,
} from "./ids";

type StaffStatus = (typeof STAFF_STATUSES)[number];
type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
type UnitKind = (typeof UNIT_KINDS)[number];
type SkillKind = (typeof SKILL_KINDS)[number];
type ValidityStatus = (typeof VALIDITY_STATUSES)[number];
type LedgerKind = (typeof LEDGER_KINDS)[number];
type ExpenseType = (typeof EXPENSE_TYPES)[number];
type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** What every record of the module carries (ORTAK §3). */
type RecordMeta = {
  /** The optimistic lock: a change names the version it read. */
  version: number;
  /** ISO 8601 UTC instants. */
  createdAt: string;
  updatedAt: string;
};

// ------------------------------------------------------------------------------ departments ---

/** A unit of the organisation tree: a department or a team. */
type Department = RecordMeta & {
  id: DepartmentId;
  /** The unit it sits under, or null at the top. */
  parentId: DepartmentId | null;
  kind: UnitKind;
  /** The user's code, unique among live units (Turkish-folded), or null. */
  code: string | null;
  name: string;
  /** The accounting's cost centre the unit's staff are booked to, or null. */
  costCenter: string | null;
  isActive: boolean;
  note: string;
};

/** The fields of a unit a form gives. */
type DepartmentFields = {
  parentId?: string | null;
  /** Default `department`. */
  kind?: UnitKind;
  code?: string | null;
  name?: string;
  costCenter?: string | null;
  /** Default true. */
  isActive?: boolean;
  note?: string;
};

/**
 * A unit to add (`id` left out; `name` required) or change (`id` and the `version` read; a
 * field left out keeps its saved value).
 */
type DepartmentInput =
  | (DepartmentFields & { id?: null; version?: undefined; name: string })
  | (DepartmentFields & { id: string; version: number });

/** A unit in the tree, with the units under it, in Turkish alphabetical order. */
type DepartmentNode = Department & {
  depth: number;
  /** The live staff whose unit this is (not counting the units under it). */
  staffCount: number;
  children: DepartmentNode[];
};

// ------------------------------------------------------------------------------------ skills ---

/** A skill or qualification of the company's list (mechanical, electrical, SRC certificate). */
type Skill = RecordMeta & {
  id: SkillId;
  /** Lower-case ASCII, unique among live skills: what a program and a sector package name. */
  code: string;
  name: string;
  kind: SkillKind;
  /** Whether a staff member's skill needs a linked document (a certificate's scan). */
  documentRequired: boolean;
  /**
   * How long a new qualification lasts from its start, in months, when the user gives no end;
   * null for none.
   */
  validityMonths: number | null;
  isActive: boolean;
  note: string;
};

/** The fields of a skill a form gives. */
type SkillFields = {
  /** Default: made from the name (`Klima montajı` → `klima-montaji`). */
  code?: string | null;
  name?: string;
  /** Default `skill`. */
  kind?: SkillKind;
  /** Default false. */
  documentRequired?: boolean;
  validityMonths?: number | null;
  /** Default true. */
  isActive?: boolean;
  note?: string;
};

/** A skill to add (`name` required) or change (`id` and `version`; left out: kept). */
type SkillInput =
  | (SkillFields & { id?: null; version?: undefined; name: string })
  | (SkillFields & { id: string; version: number });

/** A skill to make sure of (`skills.ensure`): a sector package's list, by code. */
type SkillSeed = {
  code: string;
  name: string;
  kind?: SkillKind;
  documentRequired?: boolean;
  validityMonths?: number | null;
};

// ------------------------------------------------------------------------------------- staff ---

/** A skill of a staff member, with what the company's list says of it. */
type StaffSkill = RecordMeta & {
  id: StaffSkillId;
  skillId: SkillId;
  code: string;
  name: string;
  kind: SkillKind;
  /** 1 to 5, or null. */
  level: number | null;
  /** Calendar days `YYYY-MM-DD`, or null for open. */
  validFrom: string | null;
  validUntil: string | null;
  /** The `domain-attachment` document that proves it (a certificate's scan), or null. */
  documentId: string | null;
  note: string;
};

/** A staff member's skill as a form gives it: a code, or a code with its details. */
type StaffSkillInput =
  | string
  | {
      code: string;
      level?: number | null;
      validFrom?: string | null;
      /**
       * Default on a new skill, or when `validFrom` moves: `validFrom` (or today) plus the
       * skill's `validityMonths`, when it has one; otherwise the saved end is kept.
       */
      validUntil?: string | null;
      documentId?: string | null;
      note?: string;
    };

/** A staff card. */
type Staff = RecordMeta & {
  id: StaffId;
  /** The `domain-party` contact the staff member is (name, phone, address, IBAN live there). */
  contactId: string;
  /** The contact's name as of the card's last save (a copy for lists; `staff.refreshName`). */
  name: string;
  /** The personnel number (sicil no), unique among live cards (Turkish-folded), or null. */
  code: string | null;
  /** Unvan: "Usta", "Kalfa", "Teknisyen"; empty for none. */
  title: string;
  departmentId: DepartmentId | null;
  status: StaffStatus;
  employmentType: EmploymentType;
  /** Calendar days, or null. */
  hiredOn: string | null;
  leftOn: string | null;
  /** The `@handijitcom/access` user the staff member signs in as, or null. */
  userId: string | null;
  /** `#rrggbb` on boards and calendars, or null. */
  color: string | null;
  note: string;
  /** The live skills, in Turkish alphabetical order of their names. */
  skills: StaffSkill[];
};

/** A row of the staff list. */
type StaffRow = Omit<Staff, "skills"> & {
  /** The codes of the live skills, in Turkish alphabetical order of their names. */
  skills: string[];
};

/** The fields of a staff card a form gives. */
type StaffFields = {
  /** The `domain-party` contact. One live card per contact. */
  contactId?: string;
  code?: string | null;
  title?: string;
  departmentId?: string | null;
  /** Default `active`; `left` needs `leftOn`. */
  status?: StaffStatus;
  /** Default `employee`. */
  employmentType?: EmploymentType;
  hiredOn?: string | null;
  leftOn?: string | null;
  color?: string | null;
  note?: string;
  /**
   * The staff member's skills by code: the whole set, replacing the one saved (left out: kept
   * as it is). Each code is one of the company's live skills.
   */
  skills?: readonly StaffSkillInput[];
};

/**
 * A staff card to add (`id` left out; `contactId` required) or change (`id` and the `version`
 * read; a field left out keeps its saved value).
 */
type StaffInput =
  | (StaffFields & { id?: null; version?: undefined; contactId: string })
  | (StaffFields & { id: string; version: number });

/** What the staff list is sorted by (the name breaks a tie). */
type StaffSort = "name" | "title" | "hiredOn" | "leftOn" | "status";

/** What `staff.list` filters on. */
type StaffQuery = {
  /** Words matched against name, code and title (Turkish-folded, word starts). */
  search?: string;
  /** Default `active`; several, or `all` for every status. */
  status?: StaffStatus | readonly StaffStatus[] | "all";
  /** The unit and every unit under it. */
  departmentId?: string;
  /** Only those in this team (a unit of kind `team`). */
  teamId?: string;
  /** Only those with every one of these skills (codes) valid on `validOn`. */
  skills?: readonly string[];
  /** Only those with any of these skills (ids) on their card, valid now or not. */
  anySkill?: readonly string[];
  /** The day the skills must be valid on; default today in the company's time zone. */
  validOn?: string;
  employmentType?: EmploymentType;
  /** Default `name`; Turkish alphabetical order, a row without a value last. */
  sort?: StaffSort;
  /** Default `asc`. */
  direction?: "asc" | "desc";
  offset?: number;
  /** Default 50, at most 500. */
  limit?: number;
};

/** A page of the staff list. */
type StaffList = { rows: StaffRow[]; total: number };

/**
 * A staff member as another package shows them: a scheduling resource's person, a work order
 * line's mechanic, a commission statement's line.
 */
type StaffResolution = {
  type: "employee.staff";
  id: StaffId;
  /** The name, with the title after a dash when there is one ("Ali Usta — Usta"). */
  label: string;
  name: string;
  title: string;
  /** Whether the staff member can be planned (status `active`, not in the bin). */
  active: boolean;
  status: StaffStatus;
  skills: string[];
  userId: string | null;
  color: string | null;
  /** Whether the card is in the bin (a reference to it stays; the screen labels it). */
  deleted: boolean;
};

// ------------------------------------------------------------------------------------- teams ---

/** A staff member in a team. */
type TeamMember = RecordMeta & {
  id: TeamMemberId;
  teamId: DepartmentId;
  staffId: StaffId;
  /** The staff member's name (from the card). */
  name: string;
  isLead: boolean;
};

/** A staff member to put in a team. */
type TeamMemberInput = {
  teamId: string;
  staffId: string;
  /** Default false. */
  isLead?: boolean;
};

// ---------------------------------------------------------------------------- qualifications ---

/** What `qualifications.validity` reads. */
type ValidityQuery = {
  /** One staff member; default every live card that is not `left`. */
  staffId?: string;
  /** The day; default today in the company's time zone. */
  on?: string;
  /** A skill that runs out within this many days is `expiring`. Default 30, at most 366. */
  withinDays?: number;
  /** Only the rows that need attention (every status but `valid`). Default false. */
  problemsOnly?: boolean;
};

/** A staff member's skill on a day: whether it holds, until when and why not. */
type ValidityRow = {
  staffId: StaffId;
  staffName: string;
  staffSkillId: StaffSkillId;
  skillId: SkillId;
  code: string;
  name: string;
  kind: SkillKind;
  status: ValidityStatus;
  validFrom: string | null;
  /** The earlier of the skill's end and its document's expiry, or null for open. */
  validUntil: string | null;
  /** Days from the day asked to `validUntil` (negative once past), or null. */
  daysLeft: number | null;
  documentId: string | null;
};

// ------------------------------------------------------------------------------------ ledger ---

/**
 * A staff member's monthly net salary from a month on, until the next one starts. No payroll is
 * worked out: the amount is what the person is owed for each month they work.
 */
type Salary = RecordMeta & {
  id: SalaryId;
  staffId: StaffId;
  /** The first month it applies to, `YYYY-MM`. */
  validFrom: string;
  /** The monthly net salary in kuruş (0 or more). */
  amount: number;
  note: string;
};

/**
 * A salary to set (`ledger.setSalary`): from a month on. One live salary per staff member and
 * month: the one already set from that month is changed only with the `version` read.
 */
type SalaryInput = {
  staffId: string;
  /** `YYYY-MM`. */
  validFrom: string;
  /** Kuruş, 0 or more. */
  amount: number;
  note?: string;
  /** The version of the salary already set from that month, to replace it. */
  version?: number;
};

/** An entry of a staff member's ledger (tek hesap). */
type LedgerEntry = RecordMeta & {
  id: LedgerEntryId;
  staffId: StaffId;
  /** The staff member's name (from the card). */
  staffName: string;
  kind: LedgerKind;
  /** The day it happened, `YYYY-MM-DD`. */
  date: string;
  /** The month it counts in, `YYYY-MM` (by default the date's month). */
  month: string;
  /** Kuruş: more than 0, or signed (never 0) for an `adjustment` and a reversal. */
  amount: number;
  /** What it does to what the person is owed: `amount`, `-amount` or 0 (`LEDGER_EFFECTS`). */
  effect: number;
  description: string;
  /** What an expense was for (`own_expense`, `business_expense`); empty for the other kinds. */
  expenseType: ExpenseType | "";
  /** How the money moved (the kinds of `PAYMENT_METHOD_KINDS`), or null. */
  paymentMethod: PaymentMethod | null;
  /** The engine's record that posted it (a commission period), or null. */
  sourceType: string | null;
  sourceId: string | null;
  /** The cash movement the engine posted for it, or null. */
  cashMovementId: string | null;
  /** The entry this row takes back (its `amount` is the opposite), or null. */
  reversalOf: LedgerEntryId | null;
  /** The row that took this entry back on a later day, or null. */
  reversedBy: LedgerEntryId | null;
};

/** An entry to record (`ledger.record`). */
type LedgerEntryInput = {
  staffId: string;
  kind: LedgerKind;
  /** `YYYY-MM-DD`. */
  date: string;
  /** `YYYY-MM`; default the date's month. */
  month?: string;
  /** Kuruş, more than 0; an `adjustment`'s is signed (never 0). */
  amount: number;
  /** Required for an `adjustment` (its reason). */
  description?: string;
  /** Required for `own_expense` and `business_expense`; dropped for the other kinds. */
  expenseType?: ExpenseType | "" | null;
  /**
   * Required for `advance`, `salary_payment`, `business_expense` and `rent_payment`; dropped
   * for the other kinds.
   */
  paymentMethod?: PaymentMethod | null;
  /**
   * The engine's record that posted it, both or neither: one live entry per source (an approved
   * commission period is posted to a person once).
   */
  sourceType?: string | null;
  sourceId?: string | null;
  cashMovementId?: string | null;
};

/**
 * A change of an entry (`ledger.update`): its `id`, the `version` read and the fields to change
 * (left out: kept). The staff member and the source stay. When only the date changes, the month
 * follows it if it was the old date's month. The whole entry is checked again for its kind: a
 * new kind drops the expense type and payment method it does not take, and asks for the ones it
 * does.
 */
type LedgerEntryChange = {
  id: string;
  version: number;
  kind?: LedgerKind;
  date?: string;
  month?: string;
  amount?: number;
  description?: string;
  expenseType?: ExpenseType | "" | null;
  paymentMethod?: PaymentMethod | null;
  cashMovementId?: string | null;
};

/** What `ledger.entries` filters on. */
type LedgerEntryQuery = {
  staffId?: string;
  kind?: LedgerKind;
  /** Days `YYYY-MM-DD`, both ends included. */
  from?: string;
  to?: string;
  /** Words matched against the description (Turkish-folded, word starts). */
  search?: string;
  offset?: number;
  /** Default 50, at most 500. */
  limit?: number;
};

/** A page of the history, newest first. */
type LedgerEntryList = { rows: LedgerEntry[]; total: number };

/**
 * A staff member's account in kuruş: `entitlement` = `salary` + `commission` + `tips` +
 * `ownExpenses` + `adjustments`, `remaining` (kalan alacak) = `entitlement` - `rentCharged` +
 * `rentPaid` - `paid` (negative when paid ahead, or when rent is owed).
 * `businessExpenses` is the staff cost the business paid for the person, outside the balance.
 */
type LedgerTotals = {
  /** The salary accrued for the months worked. */
  salary: number;
  commission: number;
  /** The tips the business took in for the person. */
  tips: number;
  ownExpenses: number;
  /** The signed sum of the adjustments (corrections, prorations, opening balances). */
  adjustments: number;
  entitlement: number;
  /** The rent of the person's place, and what they paid in of it. */
  rentCharged: number;
  rentPaid: number;
  /** Advances, partial payments and salary payments. */
  paid: number;
  remaining: number;
  businessExpenses: number;
};

/** What `ledger.balance` reads. */
type LedgerBalanceQuery = {
  staffId: string;
  /** Up to and including this month, `YYYY-MM`; default this month. */
  month?: string;
};

/** What `ledger.months` reads: both months included. */
type LedgerMonthsQuery = { staffId: string; from: string; to: string };

/**
 * One month of a staff member's account: that month's amounts, and `remaining`, what the person
 * is owed at the month's end (every month before it included).
 */
type LedgerMonth = LedgerTotals & { month: string };

/** What `ledger.summary` reads. */
type LedgerSummaryQuery = {
  /** Default `active`; `all` for every status. */
  status?: StaffStatus | "all";
  /** Words matched against name, code and title. */
  search?: string;
  /** Up to and including this month; default this month. */
  month?: string;
};

/** A staff card's account in a list, up to the month asked. */
type LedgerSummaryRow = Omit<
  LedgerTotals,
  "salary" | "commission" | "ownExpenses"
> & {
  staffId: StaffId;
  name: string;
  /** The salary in effect in the month asked, or null for none. */
  monthlySalary: number | null;
};

// ------------------------------------------------------------------------------------ events ---

/**
 * What the service tells the host inside the write's transaction (engine-kit's event hook):
 * a scheduling resource follows a staff card's name, status and skills, the engine posts or
 * takes back the cash movement of a ledger entry; a throw refuses the write and undoes it.
 */
type EmployeeEvent =
  | { type: "employee.staff.saved"; staff: Staff; created: boolean }
  | { type: "employee.staff.removed"; staffId: StaffId }
  | { type: "employee.staff.restored"; staff: Staff }
  | {
      type: "employee.staff.user_linked";
      staffId: StaffId;
      userId: string | null;
      previousUserId: string | null;
    }
  | { type: "employee.salary.saved"; salary: Salary; created: boolean }
  | { type: "employee.salary.removed"; salary: Salary }
  | { type: "employee.ledger.saved"; entry: LedgerEntry; created: boolean }
  | { type: "employee.ledger.removed"; entry: LedgerEntry };

export type {
  Department,
  DepartmentFields,
  DepartmentInput,
  DepartmentNode,
  EmployeeEvent,
  EmploymentType,
  ExpenseType,
  LedgerBalanceQuery,
  LedgerEntry,
  LedgerEntryChange,
  LedgerEntryInput,
  LedgerEntryList,
  LedgerEntryQuery,
  LedgerKind,
  LedgerMonth,
  LedgerMonthsQuery,
  LedgerSummaryQuery,
  LedgerSummaryRow,
  LedgerTotals,
  PaymentMethod,
  RecordMeta,
  Salary,
  SalaryInput,
  Skill,
  SkillFields,
  SkillInput,
  SkillKind,
  SkillSeed,
  Staff,
  StaffFields,
  StaffInput,
  StaffList,
  StaffQuery,
  StaffResolution,
  StaffRow,
  StaffSkill,
  StaffSkillInput,
  StaffSort,
  StaffStatus,
  TeamMember,
  TeamMemberInput,
  UnitKind,
  ValidityQuery,
  ValidityRow,
  ValidityStatus,
};
