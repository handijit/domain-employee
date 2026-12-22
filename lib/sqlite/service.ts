import type { DataContext } from "@handijitcom/data/sqlite";
import { EMPLOYEE_API_METHODS } from "@handijitcom/domain-employee";
import type {
  EmployeeApi,
  StaffApi,
  StaffResolution,
} from "@handijitcom/domain-employee";

import { createContext } from "./context";
import type { EmployeeServiceOptions } from "./context";
import { createDepartments } from "./departments";
import { createLedger } from "./ledger";
import { createQualifications } from "./qualifications";
import { createSkills } from "./skills";
import { createStaff } from "./staff";
import { createTeams } from "./teams";
import { createSubjectMover } from "./subject-move";
import type { SubjectMover } from "./subject-move";

/**
 * The staff business layer over the host's data context, where the database is (the data
 * process): staff cards, the organisation tree and its teams, skills and qualifications, and
 * each staff member's ledger.
 * Every write runs in the context's transaction.
 */
type EmployeeService = EmployeeApi;

/** A part with only its public methods (the bridge's list): the shared lookups stay inside. */
const only = <Group extends keyof EmployeeApi>(
  group: Group,
  part: EmployeeApi[Group]
): EmployeeApi[Group] =>
  Object.fromEntries(
    EMPLOYEE_API_METHODS.filter((method) => method.startsWith(`${group}.`)).map(
      (method) => {
        const name = method.slice(group.length + 1) as keyof EmployeeApi[Group];
        return [name, part[name]];
      }
    )
  ) as unknown as EmployeeApi[Group];

/** Makes the service (see `EmployeeServiceOptions` for the ports the engine binds). */
const createEmployeeService = (
  data: DataContext,
  options: EmployeeServiceOptions
): EmployeeService & SubjectMover => {
  const context = createContext(data, options);
  const skills = createSkills(context);
  const departments = createDepartments(context);
  const qualifications = createQualifications(context);
  const staff = createStaff(context, skills, departments, qualifications);
  return {
    ...createSubjectMover(context, staff),
    staff: only("staff", staff),
    departments: only("departments", departments),
    teams: only("teams", createTeams(context, departments, staff)),
    skills: only("skills", skills),
    qualifications: only("qualifications", qualifications),
    ledger: only("ledger", createLedger(context)),
  };
};

/**
 * How another package names a staff member (a scheduling resource's person: `subject_type =
 * 'employee.staff'`). `domain-scheduling` keeps the availability and the plan; this answers
 * who the person is, whether they can be planned and what they can do.
 */
type StaffResolver = {
  readonly type: "employee.staff";
  /** The staff member, or null for an id no card has (a card in the bin is answered). */
  resolve: (id: string) => StaffResolution | null;
  /** Several at once, in the order asked, unknown ids left out. */
  resolveMany: (ids: readonly string[]) => StaffResolution[];
  /** Live, active cards matching a search, for a picker (at most `limit`, default 20). */
  search: (text: string, limit?: number) => StaffResolution[];
};

/** The resolver of the service's staff cards, for `domain-scheduling` and other packages. */
const createStaffResolver = (staff: StaffApi): StaffResolver => ({
  type: "employee.staff",
  resolve: (id) => staff.resolve([id])[0] ?? null,
  resolveMany: (ids) => staff.resolve(ids),
  search: (text, limit = 20) =>
    staff.resolve(
      staff
        .list({ search: text, status: "active", limit })
        .rows.map((row) => row.id)
    ),
});

export { createEmployeeService, createStaffResolver };
export type { EmployeeService, StaffResolver };
