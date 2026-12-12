import type {
  EMPLOYMENT_TYPES,
  SKILL_KINDS,
  STAFF_STATUSES,
  UNIT_KINDS,
  VALIDITY_STATUSES,
} from "../shared/constants";
import type {
  DepartmentId,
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

/** What `staff.list` filters on. */
type StaffQuery = {
  /** Words matched against name, code and title (Turkish-folded, word starts). */
  search?: string;
  /** Default `active`; `all` for every status. */
  status?: StaffStatus | "all";
  /** The unit and every unit under it. */
  departmentId?: string;
  /** Only those in this team (a unit of kind `team`). */
  teamId?: string;
  /** Only those with every one of these skills (codes) valid on `validOn`. */
  skills?: readonly string[];
  /** The day the skills must be valid on; default today in the company's time zone. */
  validOn?: string;
  employmentType?: EmploymentType;
  offset?: number;
  /** Default 50, at most 500. */
  limit?: number;
};

/** A page of the staff list, in Turkish alphabetical order of names. */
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

// ------------------------------------------------------------------------------------ events ---

/**
 * What the service tells the host inside the write's transaction (engine-kit's event hook):
 * a scheduling resource follows a staff card's name, status and skills; a throw refuses the
 * write and undoes it.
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
    };

export type {
  Department,
  DepartmentFields,
  DepartmentInput,
  DepartmentNode,
  EmployeeEvent,
  EmploymentType,
  RecordMeta,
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
  StaffStatus,
  TeamMember,
  TeamMemberInput,
  UnitKind,
  ValidityQuery,
  ValidityRow,
  ValidityStatus,
};
