import { TableCard } from "@handijitcom/app-kit/react";
import { LIMITS } from "@handijitcom/domain-employee";
import {
  Button,
  Checkbox,
  DataTable,
  FormDialog,
  FormGrid,
  FormGridItem,
  formatPhone,
  StatusBadge,
  toast,
  UIVariant,
} from "@handijitcom/ui";
import { useState } from "react";
import type { ReactElement } from "react";

import type { StaffDialogProps } from "./dialogs";
import { TextField } from "./fields";
import { useLoad, useSave } from "./requests";
import { useStaffScreens } from "./StaffProvider";

/** What the settings read of the staff record's rows (`staffRecord`). */
type StaffRecordView = {
  readonly id: string;
  readonly version: number;
  readonly name: string;
  readonly title: string | null;
  readonly phone: string | null;
  readonly active: boolean;
  /** Left out by a program without a plan. */
  readonly is_planned?: boolean;
};

const textOrNull = (text: string): string | null =>
  text.trim() === "" ? null : text.trim();

/**
 * A person's card in a dialog: the name, the role, the phone, whether they work here still and
 * whether they are in the plan. Only the fields shown are sent; the rest of the card stays.
 */
const StaffDialog = ({
  row,
  onClose,
  onSaved,
}: StaffDialogProps & {
  /** The person to change; a new one without it. */
  readonly row?: StaffRecordView;
}): ReactElement => {
  const { call, recordChannel, person, hasPlanning, texts, say } =
    useStaffScreens();
  const t = texts.settings;
  const first = {
    name: row?.name ?? "",
    title: row === undefined ? person : (row.title ?? ""),
    // The formatter writes a dash for "no phone"; a field starts empty.
    phone: typeof row?.phone === "string" ? formatPhone(row.phone) : "",
    isActive: row?.active ?? true,
    isPlanned: hasPlanning && (row === undefined || row.is_planned === true),
  };
  const [form, setForm] = useState(first);
  const { errors, error, isSaving, save } = useSave(["name", "title", "phone"]);
  const canPlan = hasPlanning && row?.is_planned !== true;
  const submit = (): Promise<void> =>
    save(
      { name: form.name.trim() === "" ? t.nameMissing : undefined },
      async () => {
        await call(`${recordChannel}:save`, {
          ...(row === undefined ? {} : { id: row.id, version: row.version }),
          name: form.name.trim(),
          title: textOrNull(form.title),
          phone: textOrNull(form.phone),
          active: form.isActive,
          ...(canPlan && form.isPlanned ? { is_planned: true } : {}),
        });
        toast.success(say(t.saved, { name: form.name.trim() }));
        onSaved();
      }
    );
  return (
    <FormDialog
      isOpen
      onClose={onClose}
      title={row === undefined ? t.add : row.name}
      submitLabel={texts.common.save}
      onSubmit={submit}
      isSubmitting={isSaving}
      isDirty={(Object.keys(first) as (keyof typeof first)[]).some(
        (field) => form[field] !== first[field]
      )}
      error={error}
      // A new person's few fields and a saved one's keep the same width.
      size="compact"
      testId="staff-dialog"
    >
      <FormGrid>
        <TextField
          label={t.name}
          isRequired
          span={12}
          error={errors.name}
          input={{ autoFocus: true }}
          value={form.name}
          onChange={(name) => {
            setForm({ ...form, name });
          }}
        />
        <TextField
          label={t.title}
          span={12}
          error={errors.title}
          input={{ maxLength: LIMITS.title }}
          value={form.title}
          onChange={(title) => {
            setForm({ ...form, title });
          }}
        />
        <TextField
          label={t.phone}
          span={12}
          error={errors.phone}
          input={{ type: "tel", placeholder: t.phoneExample }}
          value={form.phone}
          onChange={(phone) => {
            setForm({ ...form, phone });
          }}
        />
        {row === undefined ? null : (
          <FormGridItem span={12}>
            <Checkbox
              label={t.working}
              checked={form.isActive}
              onChange={(event) => {
                setForm({ ...form, isActive: event.target.checked });
              }}
            />
          </FormGridItem>
        )}
        {canPlan ? (
          <FormGridItem span={12}>
            <Checkbox
              label={say(t.plan)}
              checked={form.isPlanned}
              onChange={(event) => {
                setForm({ ...form, isPlanned: event.target.checked });
              }}
            />
          </FormGridItem>
        ) : null}
      </FormGrid>
    </FormDialog>
  );
};

/**
 * Ayarlar › Personel: the staff and whether each is in the plan, for a program without the
 * account screens. A person who left stays in the list, marked.
 */
const StaffSettings = (): ReactElement => {
  const { call, recordChannel, hasPlanning, texts, say } = useStaffScreens();
  const t = texts.settings;
  const [editing, setEditing] = useState<StaffRecordView | "new" | null>(null);
  const staff = useLoad(recordChannel, () =>
    call<{ readonly rows: readonly StaffRecordView[] }>(
      `${recordChannel}:list`,
      { limit: LIMITS.page }
    )
  );
  return (
    <>
      <TableCard
        toolbar={
          <Button
            type="button"
            variant={UIVariant.SECONDARY}
            onClick={() => {
              setEditing("new");
            }}
          >
            {t.add}
          </Button>
        }
        testId="staff-settings"
      >
        <DataTable<StaffRecordView>
          label={texts.common.staff}
          rows={[...(staff.data?.rows ?? [])]}
          getRowKey={(row) => row.id}
          onRowActivate={setEditing}
          emptyMessage={
            staff.error ?? say(hasPlanning ? t.empty : t.emptyUnplanned)
          }
          columns={[
            {
              key: "name",
              label: t.name,
              isAlwaysVisible: true,
              render: (row) => row.name,
            },
            {
              key: "title",
              label: t.title,
              render: (row) => row.title ?? texts.common.none,
            },
            {
              key: "phone",
              label: t.phone,
              render: (row) =>
                row.phone === null ? texts.common.none : formatPhone(row.phone),
            },
            ...(hasPlanning
              ? [
                  {
                    key: "plan",
                    label: t.planned,
                    render: (row: StaffRecordView) =>
                      row.is_planned === true ? t.yes : t.no,
                  },
                ]
              : []),
            {
              key: "active",
              label: t.state,
              render: (row) => (
                <StatusBadge tone={row.active ? "success" : "neutral"}>
                  {row.active ? t.working : t.left}
                </StatusBadge>
              ),
            },
          ]}
        />
      </TableCard>
      {editing === null ? null : (
        <StaffDialog
          {...(editing === "new" ? {} : { row: editing })}
          onClose={() => {
            setEditing(null);
          }}
          onSaved={() => {
            setEditing(null);
            staff.reload();
          }}
        />
      )}
    </>
  );
};

export { StaffDialog, StaffSettings };
export type { StaffRecordView };
