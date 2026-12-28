import { EVERY_DAY } from "@handijitcom/app-kit";
import type { Period } from "@handijitcom/app-kit";
import {
  ContentCard,
  PeriodPicker,
  TableCard,
} from "@handijitcom/app-kit/react";
import { endOfMonth } from "@handijitcom/date";
import { monthOf } from "@handijitcom/domain-employee";
import type {
  StaffAccountView,
  StaffFigures,
  StaffMovement,
  StaffPerson,
} from "@handijitcom/domain-employee";
import {
  Button,
  ConfirmDialog,
  DataTable,
  formatDate,
  formatMoney,
  StatStrip,
  toast,
  TotalsList,
  UISize,
  UIVariant,
} from "@handijitcom/ui";
import { useCallback, useState } from "react";
import type { ReactElement } from "react";

import { StaffSalaryDialog } from "./dialogs";
import { monthLabel, remainingText } from "./fields";
import { messageOf, useLoad } from "./requests";
import { useStaffScreens } from "./StaffProvider";

/** A person's account as a page holds it (`useStaffAccount`). */
type StaffAccountState = {
  readonly staffId: string;
  /** The days whose movements are shown, for the printed statement too; every day to begin with. */
  readonly range: Period;
  readonly setRange: (range: Period) => void;
  /** The month shown when the days are exactly one month (this one up to today); null otherwise. */
  readonly month: string | null;
  /** Shows a month; null shows every day. */
  readonly setMonth: (month: string | null) => void;
  readonly person: StaffPerson | null;
  readonly ledger: StaffAccountView | null;
  /** Nothing is there yet. */
  readonly isLoading: boolean;
  readonly error: string | null;
  /** Reads again, after a dialog saved. */
  readonly reload: () => void;
};

/** The month the days are, from its first to its last or, of this month, to today. */
const wholeMonthOf = ({ from, to }: Period, today: string): string | null => {
  if (from === null || to === null || !from.endsWith("-01")) return null;
  const month = monthOf(from);
  return to === endOfMonth(from) || (to === today && monthOf(to) === month)
    ? month
    : null;
};

/**
 * Reads a person and their movements of the chosen days (every one first), for a record page's
 * heading, `StaffAccountTab` and `StaffSalariesCard`. The figures are a month's: the one the days
 * end in, and never one that has not come.
 */
const useStaffAccount = (staffId: string): StaffAccountState => {
  const { call, channels, today } = useStaffScreens();
  const [range, setRange] = useState<Period>(EVERY_DAY);
  const day = today();
  const end = range.to === null || range.to > day ? day : range.to;
  const month = monthOf(end);
  const person = useLoad(JSON.stringify([staffId, month]), () =>
    call<StaffPerson>(channels.person, { staff: staffId, month })
  );
  const ledger = useLoad(JSON.stringify([staffId, range]), () =>
    call<StaffAccountView>(channels.ledger, { staff: staffId, ...range })
  );
  const setMonth = useCallback((next: string | null): void => {
    setRange(
      next === null
        ? EVERY_DAY
        : { from: `${next}-01`, to: endOfMonth(`${next}-01`) }
    );
  }, []);
  const { reload: reloadPerson } = person;
  const { reload: reloadLedger } = ledger;
  const reload = useCallback(() => {
    reloadPerson();
    reloadLedger();
  }, [reloadPerson, reloadLedger]);
  return {
    staffId,
    range,
    setRange,
    month: wholeMonthOf(range, day),
    setMonth,
    person: person.data,
    ledger: ledger.data,
    isLoading:
      (person.isLoading && person.data === null) ||
      (ledger.isLoading && ledger.data === null),
    error: person.error ?? ledger.error,
    reload,
  };
};

/** The month's figures: what was earned, the rent, what was paid and what is left or owed. */
const FiguresCard = ({
  figures,
}: {
  readonly figures: StaffFigures;
}): ReactElement => {
  const screens = useStaffScreens();
  const { texts, say, hasRent } = screens;
  const t = texts.account;
  return (
    <ContentCard title={monthLabel(figures.month)} testId="staff-figures">
      <StatStrip
        variant="page"
        aria-label={t.figures}
        items={[
          { value: formatMoney(figures.entitlement), label: t.entitlement },
          ...(hasRent
            ? [
                {
                  value: formatMoney(figures.rentCharged),
                  label: t.rentCharged,
                },
              ]
            : []),
          { value: formatMoney(figures.paid), label: t.paid },
          {
            value: formatMoney(Math.abs(figures.remaining)),
            label: figures.remaining < 0 ? t.owing : t.remaining,
            ...(figures.carried === 0
              ? {}
              : {
                  hint: say(t.carried, {
                    amount: remainingText(screens, figures.carried),
                  }),
                }),
          },
        ]}
      />
    </ContentCard>
  );
};

type StaffAccountTabProps = {
  readonly account: StaffAccountState;
  /** Told after a movement was removed. */
  readonly onChanged?: () => void;
};

/**
 * Hesap: the month's figures and the movements with what is left after each. A movement is
 * removed here with its money; one the program posted, and one taken back,
 * has no "Sil".
 */
const StaffAccountTab = ({
  account,
  onChanged,
}: StaffAccountTabProps): ReactElement => {
  const screens = useStaffScreens();
  const { call, channels, texts, say } = screens;
  const t = texts.account;
  const [removing, setRemoving] = useState<StaffMovement | null>(null);
  const { person, ledger, range, setRange, reload } = account;
  const isEveryDay = range.from === null && range.to === null;

  /** One of an earlier day stays there and is taken back today. */
  const isPast = ({ date }: StaffMovement): boolean => date < screens.today();
  const warningOf = (row: StaffMovement): string => {
    const { kind, method } = row;
    const [plain, received, paid] = isPast(row)
      ? [t.cancelEntry, t.cancelReceived, t.cancelPaid]
      : [t.removeEntry, t.removeReceived, t.removePaid];
    if (method === null) return plain;
    return kind === "rent_payment"
      ? say(received, { where: texts.outOf[method] })
      : say(paid, { where: texts.into[method] });
  };
  const remove = async (row: StaffMovement): Promise<void> => {
    try {
      await call(channels.removeEntry, { id: row.id, version: row.version });
      toast.success(
        say(isPast(row) ? t.cancelled : t.removed, { kind: row.kindLabel })
      );
      setRemoving(null);
      onChanged?.();
    } catch (cause) {
      toast.error(messageOf(cause, texts.common.failed));
    }
    // After a refusal too: the movement may have changed meanwhile.
    reload();
  };
  const totalsOf = ({ opening, totals }: StaffAccountView) => [
    { term: t.opening, description: remainingText(screens, opening) },
    { term: t.entitlement, description: formatMoney(totals.entitlement) },
    ...(totals.rentCharged === 0
      ? []
      : [
          {
            term: t.rentCharged,
            description: formatMoney(totals.rentCharged),
          },
        ]),
    ...(totals.rentPaid === 0
      ? []
      : [{ term: t.rentPaid, description: formatMoney(totals.rentPaid) }]),
    { term: t.paid, description: formatMoney(totals.paid) },
    {
      term: t.businessExpenses,
      description: formatMoney(totals.businessExpenses),
    },
    {
      term: totals.remaining < 0 ? t.owing : t.remaining,
      description: formatMoney(Math.abs(totals.remaining)),
      isTotal: true,
    },
  ];

  return (
    <>
      {person === null ? null : <FiguresCard figures={person.figures} />}
      <TableCard
        title={t.movements}
        toolbar={
          <PeriodPicker
            value={range}
            onChange={setRange}
            today={screens.today()}
          />
        }
        totals={
          ledger === null ? undefined : <TotalsList items={totalsOf(ledger)} />
        }
        testId="staff-ledger"
      >
        <DataTable<StaffMovement>
          label={t.movements}
          rows={[...(ledger?.rows ?? [])]}
          getRowKey={(row) => row.id ?? `salary-${row.month}`}
          emptyMessage={isEveryDay ? t.emptyAll : t.emptyMonth}
          columns={[
            {
              key: "date",
              label: texts.common.day,
              render: (row) => formatDate(row.date),
            },
            {
              key: "kind",
              label: t.movement,
              isAlwaysVisible: true,
              render: (row) => row.kindLabel,
            },
            {
              key: "description",
              label: texts.common.description,
              render: (row) =>
                [
                  row.expenseType,
                  row.paymentMethod ?? "",
                  row.description,
                  row.signed === 0 ? t.noEffect : "",
                ]
                  .filter((part) => part !== "")
                  .join(" · ") || texts.common.none,
            },
            {
              key: "amount",
              label: texts.common.amount,
              isMoney: true,
              readOnly: "log",
              // Never signed: the movement says owed or paid, the remaining shows its effect.
              render: (row) => formatMoney(Math.abs(row.amount)),
            },
            {
              key: "remaining",
              label: t.remaining,
              isNumeric: true,
              readOnly: "computed",
              isAlwaysVisible: true,
              render: (row) => remainingText(screens, row.remaining),
            },
            {
              key: "remove",
              label: t.actions,
              isPrintHidden: true,
              render: (row) =>
                row.isRemovable ? (
                  <Button
                    type="button"
                    variant={UIVariant.SECONDARY}
                    size={UISize.SMALL}
                    onClick={() => {
                      setRemoving(row);
                    }}
                  >
                    {t.remove}
                  </Button>
                ) : null,
            },
          ]}
        />
      </TableCard>
      {removing === null ? null : (
        <ConfirmDialog
          isOpen
          onClose={() => {
            setRemoving(null);
          }}
          title={say(t.removeTitle, { kind: removing.kindLabel })}
          description={warningOf(removing)}
          confirmLabel={t.remove}
          variant="destructive"
          onConfirm={() => remove(removing)}
          testId="staff-entry-remove"
        />
      )}
    </>
  );
};

/** A person's salaries, newest start first, with "Maaşı değiştir". */
const StaffSalariesCard = ({
  account,
}: {
  readonly account: StaffAccountState;
}): ReactElement => {
  const { texts } = useStaffScreens();
  const t = texts.salary;
  const [isOpen, setOpen] = useState(false);
  const salaries = account.person?.salaries ?? [];
  return (
    <>
      <TableCard
        title={t.title}
        toolbar={
          <Button
            type="button"
            variant={UIVariant.SECONDARY}
            onClick={() => {
              setOpen(true);
            }}
          >
            {t.change}
          </Button>
        }
        testId="staff-salaries"
      >
        <DataTable<StaffPerson["salaries"][number]>
          label={t.title}
          rows={[...salaries]}
          getRowKey={(row) => row.id}
          emptyMessage={t.empty}
          columns={[
            {
              key: "from",
              label: t.from,
              isAlwaysVisible: true,
              render: (row) => monthLabel(row.validFrom),
            },
            {
              key: "amount",
              label: t.amount,
              isMoney: true,
              readOnly: "log",
              isAlwaysVisible: true,
              render: (row) => formatMoney(row.amount),
            },
          ]}
        />
      </TableCard>
      {isOpen ? (
        <StaffSalaryDialog
          staffId={account.staffId}
          salaries={salaries}
          onClose={() => {
            setOpen(false);
          }}
          onSaved={() => {
            setOpen(false);
            account.reload();
          }}
        />
      ) : null}
    </>
  );
};

export { StaffAccountTab, StaffSalariesCard, useStaffAccount };
export type { StaffAccountState, StaffAccountTabProps };
