import type { StaffApi } from "@handijitcom/domain-employee";

import type { Context } from "./context";
import { EMPLOYEE_TABLES } from "./tables";

/** What a move did. */
type SubjectMove = {
  /** References moved to the record that stays. */
  readonly moved: number;
  /** Always 0: two staff cards never become one. */
  readonly merged: number;
};

/** The service's face for merged records. */
type SubjectMover = {
  /**
   * Moves everything this module keeps about one record to another, when the two became one. Call
   * it inside the merge: from domain-party's `onContactMerge` with `party.contact`, from
   * `onAccountMerge` with `party.account`. Each moved row is journaled and keeps its version, as
   * data's `mergeRecords` does.
   * Refused (`contactHasStaff`, which undoes the merge) when both contacts have a
   * staff card: each has its own account, leave and jobs, so the user removes or keeps one first.
   */
  readonly moveSubject: (
    type: string,
    fromId: string,
    toId: string,
    reason?: string | null
  ) => SubjectMove;
};

/** Every column naming another module's record, from the tables' declarations; `named` is its type in SQL. */
const REFERENCES = Object.values(EMPLOYEE_TABLES).flatMap((table) =>
  Object.entries(table.columns).flatMap(([column, { references }]) => {
    const typeColumn = column.replace(/_id$/, "_type");
    if (typeColumn !== column && typeColumn in table.columns)
      return [{ table: table.name, column, named: typeColumn }];
    // The table `party_account` holds the records of the type `party.account`.
    return references?.startsWith("party_") === true
      ? [
          {
            table: table.name,
            column,
            named: `'${references.replace("_", ".")}'`,
          },
        ]
      : [];
  })
);

const createSubjectMover = (
  x: Context,
  staff: Pick<StaffApi, "byContact">
): SubjectMover => ({
  moveSubject: (type, fromId, toId, reason = null) =>
    x.data.transaction(() => {
      if (fromId === toId)
        throw new TypeError("moveSubject: a record cannot be moved to itself");
      const rewrite = (
        table: string,
        id: string,
        column: string,
        from: string,
        to: string
      ): void => {
        x.data.db
          .prepare(`UPDATE ${table} SET ${column} = ? WHERE id = ?`)
          .run(to, id);
        x.data.journal.append({
          table,
          rowId: id,
          op: "update",
          version: null,
          changes: { [column]: [from, to] },
          reason,
        });
      };
      if (type === "party.contact") {
        const kept = staff.byContact(toId);
        if (kept !== null && staff.byContact(fromId) !== null)
          x.fail("contactHasStaff", { name: kept.name });
      }
      let moved = 0;
      for (const { table, column, named } of REFERENCES) {
        const rows = x.data.db
          .prepare(
            `SELECT id FROM ${table} WHERE ${column} = ? AND ${named} = ?`
          )
          .all(fromId, type) as { id: string }[];
        for (const { id } of rows) rewrite(table, id, column, fromId, toId);
        moved += rows.length;
      }
      return { moved, merged: 0 };
    }),
});

export { createSubjectMover };
export type { SubjectMove, SubjectMover };
