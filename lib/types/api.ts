import type {
  Department,
  DepartmentInput,
  DepartmentNode,
  LedgerBalanceQuery,
  LedgerEntry,
  LedgerEntryChange,
  LedgerEntryInput,
  LedgerEntryList,
  LedgerEntryQuery,
  LedgerMonth,
  LedgerMonthsQuery,
  LedgerSummaryQuery,
  LedgerSummaryRow,
  LedgerTotals,
  Salary,
  SalaryInput,
  Skill,
  SkillInput,
  SkillSeed,
  Staff,
  StaffInput,
  StaffList,
  StaffQuery,
  StaffResolution,
  TeamMember,
  TeamMemberInput,
  ValidityQuery,
  ValidityRow,
} from "./model";

/** Staff cards. */
type StaffApi = {
  /** Adds (`id` left out) or changes a card; answers it as saved. */
  save: (input: StaffInput) => Staff;
  /** The card, or null (a card in the bin with `{ deleted: true }`). */
  get: (id: string, options?: { deleted?: boolean }) => Staff | null;
  /** A page of cards, in Turkish alphabetical order of names. */
  list: (query?: StaffQuery) => StaffList;
  /** The live card of a `domain-party` contact, or null. */
  byContact: (contactId: string) => Staff | null;
  /** The live card an `access` user signs in as, or null. */
  byUser: (userId: string) => Staff | null;
  /** Links the card to an `access` user (null unlinks); one card per user. */
  linkUser: (id: string, version: number, userId: string | null) => Staff;
  /** Copies the contact's current name onto its live card; answers the card, or null. */
  refreshName: (contactId: string) => Staff | null;
  /**
   * Moves the card to the bin (references to it stay); its team places are hidden with it and
   * come back with it.
   */
  remove: (id: string, version: number) => void;
  /** Brings a card back from the bin. */
  restore: (id: string, version: number) => Staff;
  /** The titles in use on live cards, in Turkish alphabetical order (a form's suggestions). */
  titles: () => string[];
  /**
   * The cards as another package shows them, in the order asked, deleted ones included and
   * unknown ids left out (a scheduling resource's person; see `createStaffResolver`).
   */
  resolve: (ids: readonly string[]) => StaffResolution[];
};

/** The organisation tree: departments and teams. */
type DepartmentApi = {
  save: (input: DepartmentInput) => Department;
  get: (id: string) => Department | null;
  /** Every live unit, parents before children, in Turkish alphabetical order within a parent. */
  list: () => Department[];
  /** The live units as a tree, with each unit's staff count. */
  tree: () => DepartmentNode[];
  /** Removes a unit with no live unit under it, no staff and no team member. */
  remove: (id: string, version: number) => void;
};

/** The staff of each team. */
type TeamApi = {
  add: (input: TeamMemberInput) => TeamMember;
  /** Makes a member the team's lead, or not. */
  setLead: (id: string, version: number, isLead: boolean) => TeamMember;
  remove: (id: string, version: number) => void;
  /** A team's live members, leads first, then in Turkish alphabetical order. */
  members: (teamId: string) => TeamMember[];
  /** The teams a staff member is in. */
  ofStaff: (staffId: string) => TeamMember[];
};

/** The company's list of skills and qualifications. */
type SkillApi = {
  save: (input: SkillInput) => Skill;
  get: (id: string) => Skill | null;
  /** Live skills in Turkish alphabetical order; inactive ones too with `{ all: true }`. */
  list: (options?: { all?: boolean }) => Skill[];
  /** Adds the skills of a list a live skill does not have by code yet; answers every one. */
  ensure: (seeds: readonly SkillSeed[]) => Skill[];
  /** Removes a skill no live card holds. */
  remove: (id: string, version: number) => void;
};

/** Whether staff members' skills hold on a day. */
type QualificationApi = {
  /** Every live staff skill that is a qualification, has an end or needs a document. */
  validity: (query?: ValidityQuery) => ValidityRow[];
  /** Whether a staff member holds every one of these skills (codes) on the day. */
  holds: (staffId: string, codes: readonly string[], on?: string) => boolean;
};

/**
 * A staff member's ledger (tek hesap): the monthly net salary, the commission the engine
 * posts, the person's own job expenses, the business's spending for them, advances and salary
 * payments, signed adjustments, tips the business took in and the rent of a place; what the
 * person is owed and what is left. Cash movements are the engine's: an entry only keeps the id
 * of its own (`createStaffAccount` posts them through its money port).
 */
type LedgerApi = {
  /**
   * Sets the monthly net salary from a month on (a live card). The salary already set from that
   * month is replaced with its `version`; without it the call is refused (`salaryExists`).
   */
  setSalary: (input: SalaryInput) => Salary;
  /** A staff member's live salaries, newest start first. */
  salaries: (staffId: string) => Salary[];
  removeSalary: (id: string, version: number) => void;
  /** Records an entry for a live card; a source already posted is refused (`ledgerSourceTaken`). */
  record: (input: LedgerEntryInput) => LedgerEntry;
  /** The live entry, or null. */
  get: (id: string) => LedgerEntry | null;
  /**
   * The live entry an engine's record posted (a commission statement, a paid tip), or null; one
   * taken back is not found, so its record may post again.
   */
  bySource: (sourceType: string, sourceId: string) => LedgerEntry | null;
  /** Changes an entry; one taken back, and the row that takes it back, are refused. */
  update: (input: LedgerEntryChange) => LedgerEntry;
  /**
   * Takes an entry back, once (`reversedEntry`). On its own day, or before it, it goes to the bin;
   * on a later day it stays and a row with the opposite amount is added today, in today's month
   * (the entry's own when that is later). A commission always goes to the bin.
   */
  remove: (id: string, version: number) => void;
  /** A page of the history, newest first (by date, then by when it was recorded). */
  entries: (query?: LedgerEntryQuery) => LedgerEntryList;
  /** A staff member's account from the start up to a month. */
  balance: (query: LedgerBalanceQuery) => LedgerTotals;
  /** A staff member's account month by month, with what is left at each month's end. */
  months: (query: LedgerMonthsQuery) => LedgerMonth[];
  /** Every staff card's account up to a month, in Turkish alphabetical order of names. */
  summary: (query?: LedgerSummaryQuery) => LedgerSummaryRow[];
};

/**
 * The staff business layer over the host's data context (`createEmployeeService`), where the
 * database is (the data process). Every write runs in the context's transaction.
 */
type EmployeeApi = {
  staff: StaffApi;
  departments: DepartmentApi;
  teams: TeamApi;
  skills: SkillApi;
  qualifications: QualificationApi;
  ledger: LedgerApi;
};

/** A method of the service, as the bridge names it: `staff.save`. */
type EmployeeMethod = {
  [Group in keyof EmployeeApi]: `${Group}.${keyof EmployeeApi[Group] & string}`;
}[keyof EmployeeApi];

/** The service as a screen reaches it across a process: every method answers a promise. */
type EmployeeClient = {
  [Group in keyof EmployeeApi]: {
    [Method in keyof EmployeeApi[Group]]: EmployeeApi[Group][Method] extends (
      ...args: infer Args
    ) => infer Result
      ? (...args: Args) => Promise<Awaited<Result>>
      : never;
  };
};

export type {
  DepartmentApi,
  EmployeeApi,
  EmployeeClient,
  EmployeeMethod,
  LedgerApi,
  QualificationApi,
  SkillApi,
  StaffApi,
  TeamApi,
};
