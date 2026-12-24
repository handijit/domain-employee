import { ListPage } from "@handijitcom/app-kit/react";
import { monthOf } from "@handijitcom/domain-employee";
import type {
  StaffAccountRow,
  StaffAccountStatus,
  StaffAccountSummary,
} from "@handijitcom/domain-employee";
import { DataTable, formatMoney } from "@handijitcom/ui";
import { useState } from "react";
import type { ComponentProps, ReactElement } from "react";

import {
  NewStaffDialog,
  StaffExpenseDialog,
  StaffPaymentDialog,
  StaffRentDialog,
} from "./dialogs";
import { monthLabel, MonthPicker, remainingText } from "./fields";
import { useLoad } from "./requests";
import { useStaffScreens } from "./StaffProvider";

type StaffAccountsPageProps = {
  /** Opens a person's page. */
  readonly onOpen: (staffId: string) => void;
  /** The list shown first, for a program that keeps it in its route. */
  readonly tab?: StaffAccountStatus;
  readonly onTabChange?: (tab: StaffAccountStatus) => void;
  /** The program's own actions, after "Masraf ekle" ("Ayın primini hesapla"). */
  readonly moreActions?: NonNullable<
    ComponentProps<typeof ListPage>["moreActions"]
  >;
};

/**
 * Personel: the staff of a month, those who work here or those who left, each with the salary in
 * effect, the month's entitlement and payments and what is left.
 */
const StaffAccountsPage = ({
  onOpen,
  tab: first = "active",
  onTabChange,
  moreActions = [],
}: StaffAccountsPageProps): ReactElement => {
  const screens = useStaffScreens();
  const { call, channels, texts, say, today, hasRent } = screens;
  const t = texts.accounts;
  const [tab, setTab] = useState<StaffAccountStatus>(first);
  const [month, setMonth] = useState(() => monthOf(today()));
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<
    "payment" | "expense" | "rent" | "new" | null
  >(null);
  const words = search.trim();
  const { data, error, isLoading, reload } = useLoad(
    JSON.stringify([month, tab, words]),
    () =>
      call<StaffAccountSummary>(channels.summary, {
        month,
        status: tab,
        ...(words === "" ? {} : { search: words }),
      })
  );
  const rows = data?.rows ?? [];
  const close = (): void => {
    setDialog(null);
  };
  const saved = (): void => {
    close();
    reload();
  };
  const openNew = (): void => {
    setDialog("new");
  };
  return (
    <>
      <ListPage
        title={t.title}
        subtitle={say(t.subtitle, { month: monthLabel(month) })}
        primaryAction={{
          label: texts.payment.title,
          onClick: () => {
            setDialog("payment");
          },
        }}
        actions={
          <MonthPicker
            value={month}
            onChange={(chosen) => {
              setMonth(chosen as string);
            }}
          />
        }
        moreActions={[
          {
            id: "expense",
            label: texts.expense.title,
            onSelect: () => {
              setDialog("expense");
            },
          },
          ...(hasRent
            ? [
                {
                  id: "rent",
                  label: texts.rent.title,
                  onSelect: () => {
                    setDialog("rent");
                  },
                },
              ]
            : []),
          ...moreActions,
          { id: "new", label: texts.hire.title, onSelect: openNew },
        ]}
        tabs={{
          items: [
            {
              id: "active",
              label: t.working,
              count: data?.counts.active ?? null,
            },
            { id: "left", label: t.left, count: data?.counts.left ?? null },
          ],
          activeId: tab,
          onChange: (id) => {
            setTab(id as StaffAccountStatus);
            onTabChange?.(id as StaffAccountStatus);
          },
        }}
        search={{ value: search, onChange: setSearch, placeholder: t.search }}
        isLoading={isLoading && data === null}
        error={error}
        onRetry={reload}
        isEmpty={rows.length === 0}
        isFiltered={words !== ""}
        onClearFilter={() => {
          setSearch("");
        }}
        empty={
          tab === "left"
            ? { title: t.emptyLeft, description: t.emptyLeftHint }
            : {
                title: t.empty,
                description: t.emptyHint,
                action: { label: texts.hire.title, onClick: openNew },
              }
        }
        footer={{
          count: say(t.footer, {
            count: rows.length,
            total: remainingText(
              screens,
              rows.reduce((sum, row) => sum + row.remaining, 0)
            ),
          }),
          hint: t.footerHint,
        }}
        testId="personnel"
      >
        <DataTable<StaffAccountRow>
          label={t.title}
          rows={[...rows]}
          getRowKey={(row) => row.id}
          onRowActivate={(row) => {
            onOpen(row.id);
          }}
          columns={[
            {
              key: "name",
              label: t.name,
              isAlwaysVisible: true,
              render: (row) => row.name,
            },
            {
              key: "title",
              label: t.role,
              render: (row) => row.title || texts.common.none,
            },
            {
              key: "salary",
              label: t.salary,
              // A dash without a salary: a numeric column, not a bare amount.
              isNumeric: true,
              readOnly: "page",
              render: (row) =>
                row.monthlySalary === null
                  ? texts.common.none
                  : formatMoney(row.monthlySalary),
            },
            {
              key: "entitlement",
              label: t.entitlement,
              isMoney: true,
              readOnly: "computed",
              render: (row) => formatMoney(row.entitlement),
            },
            ...(hasRent
              ? [
                  {
                    key: "rent",
                    label: t.rent,
                    isMoney: true,
                    readOnly: "computed" as const,
                    render: (row: StaffAccountRow) =>
                      formatMoney(row.rentCharged),
                  },
                ]
              : []),
            {
              key: "paid",
              label: t.paid,
              isMoney: true,
              readOnly: "computed",
              render: (row) => formatMoney(row.paid),
            },
            {
              key: "remaining",
              label: t.remaining,
              // "X TL borç" when the person owes: words, not a bare amount.
              isNumeric: true,
              readOnly: "computed",
              isAlwaysVisible: true,
              render: (row) => remainingText(screens, row.remaining),
            },
          ]}
        />
      </ListPage>
      {dialog === "payment" ? (
        <StaffPaymentDialog onClose={close} onSaved={saved} />
      ) : null}
      {dialog === "expense" ? (
        <StaffExpenseDialog onClose={close} onSaved={saved} />
      ) : null}
      {dialog === "rent" ? (
        <StaffRentDialog onClose={close} onSaved={saved} />
      ) : null}
      {dialog === "new" ? (
        <NewStaffDialog
          onClose={close}
          onCreated={(id) => {
            close();
            onOpen(id);
          }}
        />
      ) : null}
    </>
  );
};

export { StaffAccountsPage };
export type { StaffAccountsPageProps };
