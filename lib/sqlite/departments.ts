import { buildTree, uniqueKey } from "@handijitcom/data";
import type { TreeNode } from "@handijitcom/data";
import { createTree } from "@handijitcom/data/sqlite";
import { sortKeyTr } from "@handijitcom/tr";
import { validateDepartmentInput } from "@handijitcom/domain-employee";
import type {
  Department,
  DepartmentApi,
  DepartmentId,
  DepartmentNode,
  UnitKind,
} from "@handijitcom/domain-employee";

import type { Context } from "./context";

/** A row of `employee_department`. */
type DepartmentRow = {
  id: string;
  version: number;
  created_at: string;
  updated_at: string;
  parent_id: string | null;
  kind: UnitKind;
  code: string | null;
  name: string;
  cost_center: string | null;
  is_active: number;
  note: string;
};

const toDepartment = (row: DepartmentRow): Department => ({
  id: row.id as DepartmentId,
  version: row.version,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  parentId: row.parent_id as DepartmentId | null,
  kind: row.kind,
  code: row.code,
  name: row.name,
  costCenter: row.cost_center,
  isActive: row.is_active === 1,
  note: row.note,
});

/** The departments part, and the lookup the other parts share. */
type DepartmentsPart = DepartmentApi & {
  /** A live unit, or the refusal. */
  need: (id: string) => Department;
  /** The live unit's id and the ids of every live unit under it. */
  withDescendants: (id: string) => string[];
};

const createDepartments = (x: Context): DepartmentsPart => {
  const { stores, texts } = x;
  const tree = createTree(x.data.db, { table: "employee_department" });

  const find = (id: string): DepartmentRow | undefined =>
    stores.department.get(id) as DepartmentRow | undefined;
  const needRow = (id: string): DepartmentRow =>
    find(id) ?? x.fail("departmentNotFound");

  const count = (sql: string, id: string): number =>
    (x.get<{ count: number }>(sql, id) as { count: number }).count;
  const childCount = (id: string, kind?: UnitKind): number =>
    kind === undefined
      ? count(
          "SELECT COUNT(*) AS count FROM employee_department WHERE parent_id = ? AND deleted_at IS NULL",
          id
        )
      : (
          x.get<{ count: number }>(
            "SELECT COUNT(*) AS count FROM employee_department WHERE parent_id = ? AND kind = ? AND deleted_at IS NULL",
            id,
            kind
          ) as { count: number }
        ).count;
  const memberCount = (id: string): number =>
    count(
      `SELECT COUNT(*) AS count FROM employee_team_member m
        JOIN employee_staff s ON s.id = m.staff_id
       WHERE m.team_id = ? AND m.deleted_at IS NULL AND s.deleted_at IS NULL`,
      id
    );
  const staffCount = (id: string): number =>
    count(
      "SELECT COUNT(*) AS count FROM employee_staff WHERE department_id = ? AND deleted_at IS NULL",
      id
    );

  const save: DepartmentApi["save"] = (input) => {
    const { value, fields } = validateDepartmentInput(input, texts);
    if (value.parentId !== undefined && value.parentId !== null)
      if (find(value.parentId) === undefined)
        fields.parentId = texts.fields.departmentUnknown;
    x.invalid(fields);
    return x.tx(() => {
      const current = value.id === null ? undefined : needRow(value.id);
      const kind = value.kind ?? current?.kind ?? "department";
      const parentId =
        value.parentId === undefined
          ? (current?.parent_id ?? null)
          : value.parentId;
      const parent = parentId === null ? undefined : needRow(parentId);
      if (kind === "department" && parent?.kind === "team")
        x.fail("departmentUnderTeam");
      if (current !== undefined) {
        if (tree.wouldCycle(current.id, parentId)) x.fail("departmentCycle");
        if (current.kind !== kind) {
          const locked = (reason: string): never =>
            x.fail("departmentKindLocked", { name: current.name, reason });
          if (kind === "team" && childCount(current.id, "department") > 0)
            locked(texts.kindLocked.hasDepartmentChildren);
          if (kind === "department" && memberCount(current.id) > 0)
            locked(texts.kindLocked.hasMembers);
        }
      }
      const code =
        value.code === undefined ? (current?.code ?? null) : value.code;
      if (code !== null) {
        const taken = x.get<{ id: string }>(
          "SELECT id FROM employee_department WHERE code_key = ? AND deleted_at IS NULL",
          uniqueKey(code)
        );
        if (taken !== undefined && taken.id !== current?.id)
          x.fail("departmentCodeTaken", { code });
      }
      const name = (value.name ?? current?.name) as string;
      const values = {
        parent_id: parentId,
        kind,
        code,
        code_key: code === null ? null : uniqueKey(code),
        name,
        name_sort: sortKeyTr(name),
        cost_center:
          value.costCenter === undefined
            ? (current?.cost_center ?? null)
            : value.costCenter,
        is_active: value.isActive ?? (current?.is_active ?? 1) === 1,
        note: value.note ?? current?.note ?? "",
      };
      const row =
        current === undefined
          ? stores.department.insert(values)
          : stores.department.update(
              current.id,
              value.version as number,
              values
            );
      return toDepartment(row as DepartmentRow);
    });
  };

  const get: DepartmentApi["get"] = (id) => {
    const row = typeof id === "string" ? find(id) : undefined;
    return row === undefined ? null : toDepartment(row);
  };

  /** The live units as a tree, each level in Turkish alphabetical order. */
  const nodes = (): TreeNode<Department>[] =>
    buildTree(
      x
        .all<DepartmentRow>(
          "SELECT * FROM employee_department WHERE deleted_at IS NULL ORDER BY name_sort, id"
        )
        .map(toDepartment),
      { id: (unit) => unit.id, parent: (unit) => unit.parentId }
    );

  const list: DepartmentApi["list"] = () => {
    const flat: Department[] = [];
    const walk = (level: readonly TreeNode<Department>[]): void => {
      for (const node of level) {
        flat.push(node.row);
        walk(node.children);
      }
    };
    walk(nodes());
    return flat;
  };

  const treeOf: DepartmentApi["tree"] = () => {
    const counts = new Map(
      x
        .all<{ department_id: string; count: number }>(
          `SELECT department_id, COUNT(*) AS count FROM employee_staff
            WHERE deleted_at IS NULL AND department_id IS NOT NULL GROUP BY department_id`
        )
        .map((row) => [row.department_id, row.count])
    );
    const shape = (node: TreeNode<Department>): DepartmentNode => ({
      ...node.row,
      depth: node.depth,
      staffCount: counts.get(node.row.id) ?? 0,
      children: node.children.map(shape),
    });
    return nodes().map(shape);
  };

  const remove: DepartmentApi["remove"] = (id, version) => {
    x.tx(() => {
      const row = needRow(id);
      if (childCount(row.id) > 0)
        x.fail("departmentHasChildren", { name: row.name });
      const staff = staffCount(row.id);
      if (staff > 0)
        x.fail("departmentHasStaff", { name: row.name, count: staff });
      const members = memberCount(row.id);
      if (members > 0)
        x.fail("departmentHasMembers", { name: row.name, count: members });
      stores.department.remove(row.id, version);
    });
  };

  const withDescendants: DepartmentsPart["withDescendants"] = (id) => [
    id,
    ...tree.descendants(id),
  ];

  return {
    save,
    get,
    list,
    tree: treeOf,
    remove,
    need: (id) => toDepartment(needRow(id)),
    withDescendants,
  };
};

export { createDepartments };
export type { DepartmentsPart };
