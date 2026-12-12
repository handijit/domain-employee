import { isId } from "@handijitcom/data";
import { validateTeamMemberInput } from "@handijitcom/domain-employee";
import type {
  DepartmentId,
  StaffId,
  TeamApi,
  TeamMember,
  TeamMemberId,
} from "@handijitcom/domain-employee";

import type { Context } from "./context";
import type { DepartmentsPart } from "./departments";
import type { StaffPart } from "./staff";

/** A row of `employee_team_member` with its staff member's name. */
type MemberRow = {
  id: string;
  version: number;
  created_at: string;
  updated_at: string;
  team_id: string;
  staff_id: string;
  name: string;
  is_lead: number;
};

const toMember = (row: MemberRow): TeamMember => ({
  id: row.id as TeamMemberId,
  version: row.version,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  teamId: row.team_id as DepartmentId,
  staffId: row.staff_id as StaffId,
  name: row.name,
  isLead: row.is_lead === 1,
});

// A place in a team of a card in the bin is not shown: the card may come back with it.
const MEMBERS = `
  SELECT m.id, m.version, m.created_at, m.updated_at, m.team_id, m.staff_id, s.name, m.is_lead
    FROM employee_team_member m
    JOIN employee_staff s ON s.id = m.staff_id
   WHERE m.deleted_at IS NULL AND s.deleted_at IS NULL`;

/** Leads first, then in Turkish alphabetical order of names. */
const BY_LEAD_THEN_NAME = "ORDER BY m.is_lead DESC, s.name_sort, m.id";

const createTeams = (
  x: Context,
  departments: DepartmentsPart,
  staff: StaffPart
): TeamApi => {
  const { stores } = x;

  const member = (id: string): MemberRow =>
    x.get<MemberRow>(`${MEMBERS} AND m.id = ?`, id) ??
    x.fail("teamMemberNotFound");

  const add: TeamApi["add"] = (input) => {
    const { value, fields } = validateTeamMemberInput(input, x.texts);
    x.invalid(fields);
    return x.tx(() => {
      const team = departments.need(value.teamId);
      if (team.kind !== "team") x.fail("teamNotTeam", { name: team.name });
      const person = staff.need(value.staffId);
      const existing = x.get<{ id: string }>(
        "SELECT id FROM employee_team_member WHERE team_id = ? AND staff_id = ? AND deleted_at IS NULL",
        team.id,
        person.id
      );
      if (existing !== undefined)
        x.fail("teamMemberExists", { name: person.name });
      const row = stores.teamMember.insert({
        team_id: team.id,
        staff_id: person.id,
        is_lead: value.isLead,
      });
      return toMember(member(row.id as string));
    });
  };

  const setLead: TeamApi["setLead"] = (id, version, isLead) => {
    if (typeof isLead !== "boolean")
      throw new TypeError("teams.setLead: isLead must be a boolean");
    return x.tx(() => {
      const row = member(id);
      stores.teamMember.update(row.id, version, { is_lead: isLead });
      return toMember(member(row.id));
    });
  };

  const remove: TeamApi["remove"] = (id, version) => {
    x.tx(() => {
      const row = member(id);
      stores.teamMember.remove(row.id, version);
    });
  };

  const members: TeamApi["members"] = (teamId) => {
    if (typeof teamId !== "string" || !isId(teamId)) return [];
    return x
      .all<MemberRow>(
        `${MEMBERS} AND m.team_id = ? ${BY_LEAD_THEN_NAME}`,
        teamId
      )
      .map(toMember);
  };

  const ofStaff: TeamApi["ofStaff"] = (staffId) => {
    if (typeof staffId !== "string" || !isId(staffId)) return [];
    return x
      .all<MemberRow>(
        `${MEMBERS} AND m.staff_id = ?
           AND EXISTS (SELECT 1 FROM employee_department d WHERE d.id = m.team_id AND d.deleted_at IS NULL)
         ${BY_LEAD_THEN_NAME}`,
        staffId
      )
      .map(toMember);
  };

  return { add, setLead, remove, members, ofStaff };
};

export { createTeams };
