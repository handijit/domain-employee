import { EXPENSE_TYPES, LIMITS, monthOf } from "@handijitcom/domain-employee";
import type {
  ExpenseType,
  PaymentMethod,
  StaffPayInput,
  StaffPerson,
} from "@handijitcom/domain-employee";
import {
  Checkbox,
  FormDialog,
  FormGrid,
  FormGridItem,
  formatMoney,
  toast,
} from "@handijitcom/ui";
import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import {
  AmountField,
  ChoiceField,
  DayField,
  monthLabel,
  MonthField,
  PersonField,
  SelectField,
  TextField,
} from "./fields";
import { useSave } from "./requests";
import { useStaffScreens } from "./StaffProvider";

/** Every dialog here is mounted while it is open. */
type StaffDialogProps = {
  readonly onClose: () => void;
  readonly onSaved: () => void;
};

/** A dialog about one person; without one it asks who. */
type PersonDialogProps = StaffDialogProps & { readonly staffId?: string };

const trimmed = (text: string): { description?: string } =>
  text.trim() === "" ? {} : { description: text.trim() };

const isBlank = (amount: number | null): boolean =>
  amount === null || amount === 0;

/**
 * An amount that follows what the person is owed at the end of a day's month until it is typed.
 * Worked out from the last question's answer, never copied: another person, day or kind takes the
 * suggestion away at once, and an answer to an earlier question is dropped.
 */
const useSuggestedAmount = (
  suggestionOf: (remaining: number) => number
): {
  readonly amount: number | null;
  readonly setAmount: (amount: number | null) => void;
  readonly remaining: number | null;
  /** Asks for what is left; without a person or a day nothing is suggested. */
  readonly ask: (staffId: string, day: string) => void;
} => {
  const { call, channels } = useStaffScreens();
  const [remaining, setRemaining] = useState<number | null>(null);
  /** What the user wrote; undefined until they do. */
  const [typed, setTyped] = useState<number | null | undefined>(undefined);
  const turn = useRef(0);
  const ask = (staffId: string, day: string): void => {
    turn.current += 1;
    const asked = turn.current;
    setRemaining(null);
    // An amount they emptied follows the next choice again.
    if (typed === null) setTyped(undefined);
    if (staffId === "" || day === "") return;
    void call<StaffPerson>(channels.person, {
      staff: staffId,
      month: monthOf(day),
    }).then(
      ({ figures }) => {
        if (asked === turn.current) setRemaining(figures.remaining);
      },
      // Only a suggestion: the amount is entered without it.
      () => undefined
    );
  };
  const suggested = remaining === null ? 0 : suggestionOf(remaining);
  const amount =
    typed === undefined ? (suggested > 0 ? suggested : null) : typed;
  return { amount, setAmount: setTyped, remaining, ask };
};

/**
 * Ödeme yap: an advance (or a partial payment) or a salary payment, which suggests what is left,
 * in cash out of the till or by transfer out of the bank.
 */
const StaffPaymentDialog = ({
  staffId: fixed,
  onClose,
  onSaved,
}: PersonDialogProps): ReactElement => {
  const { call, channels, texts, say, today } = useStaffScreens();
  const t = texts.payment;
  const [staffId, setStaffId] = useState(fixed ?? "");
  const [kind, setKind] = useState<StaffPayInput["kind"]>("advance");
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const { errors, error, isSaving, save } = useSave([
    "staff",
    "amount",
    "date",
  ]);
  const { amount, setAmount, remaining, ask } = useSuggestedAmount(
    (left) => left
  );
  // Only a salary is what is left; an advance suggests nothing.
  const suggest = (who: string, what: string, day: string): void =>
    ask(what === "salary_payment" ? who : "", day);
  const submit = (): Promise<void> =>
    save(
      {
        staff: staffId === "" ? t.personMissing : undefined,
        amount: isBlank(amount) ? texts.common.amountMissing : undefined,
        date: date === "" ? texts.common.dayMissing : undefined,
      },
      async (yes) => {
        await call(channels.pay, {
          staff: staffId,
          kind,
          amount,
          date,
          method,
          ...yes,
        });
        toast.success(
          say(t.saved, {
            amount: formatMoney(amount),
            where: texts.outOf[method],
          })
        );
        onSaved();
      }
    );
  return (
    <FormDialog
      isOpen
      onClose={onClose}
      title={t.title}
      submitLabel={t.submit}
      onSubmit={submit}
      isSubmitting={isSaving}
      isDirty={amount !== null}
      error={error}
      // One answer under the other, as they are said at the till.
      size="compact"
      testId="staff-payment"
    >
      <FormGrid>
        {fixed === undefined ? (
          <PersonField
            value={staffId}
            error={errors.staff}
            onChange={(chosen) => {
              setStaffId(chosen);
              suggest(chosen, kind, date);
            }}
          />
        ) : null}
        <ChoiceField
          label={t.kind}
          options={t.kinds}
          value={kind}
          onChange={(chosen) => {
            setKind(chosen);
            suggest(staffId, chosen, date);
          }}
        />
        <AmountField
          label={texts.common.amount}
          value={amount}
          onChange={setAmount}
          error={errors.amount}
          hint={
            remaining === null
              ? undefined
              : say(remaining < 0 ? t.owing : t.left, {
                  amount: formatMoney(Math.abs(remaining)),
                })
          }
        />
        <DayField
          label={texts.common.day}
          value={date}
          error={errors.date}
          onChange={(day) => {
            setDate(day);
            suggest(staffId, kind, day);
          }}
        />
        <ChoiceField
          label={texts.common.method}
          options={texts.methods}
          value={method}
          onChange={setMethod}
        />
      </FormGrid>
    </FormDialog>
  );
};

/**
 * Masraf ekle: what the business spent for the person (a staff cost, out of the till or the bank)
 * or what the person paid out of pocket (owed back, no money moves).
 */
const StaffExpenseDialog = ({
  staffId: fixed,
  onClose,
  onSaved,
}: PersonDialogProps): ReactElement => {
  const { call, channels, texts, say, today } = useStaffScreens();
  const t = texts.expense;
  const [staffId, setStaffId] = useState(fixed ?? "");
  const [paidBy, setPaidBy] = useState<"business" | "staff">("business");
  const [chosenType, setChosenType] = useState<ExpenseType | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [note, setNote] = useState("");
  const { errors, error, isSaving, save } = useSave([
    "staff",
    "amount",
    "date",
    "description",
  ]);
  const isBusiness = paidBy === "business";
  // What a person pays out of pocket is almost always a job's expense, what the business pays a
  // meal: the type follows the payer until it is chosen.
  const expenseType = chosenType ?? (isBusiness ? "meal" : "job");
  const submit = (): Promise<void> =>
    save(
      {
        staff: staffId === "" ? t.personMissing : undefined,
        amount: isBlank(amount) ? texts.common.amountMissing : undefined,
        date: date === "" ? texts.common.dayMissing : undefined,
      },
      async (yes) => {
        await call(channels.expense, {
          staff: staffId,
          paidBy,
          expenseType,
          amount,
          date,
          ...(isBusiness ? { method } : {}),
          ...trimmed(note),
          ...yes,
        });
        toast.success(
          say(isBusiness ? t.businessSaved : t.staffSaved, {
            amount: formatMoney(amount),
          })
        );
        onSaved();
      }
    );
  return (
    <FormDialog
      isOpen
      onClose={onClose}
      title={t.title}
      submitLabel={t.submit}
      onSubmit={submit}
      isSubmitting={isSaving}
      isDirty={amount !== null || note !== ""}
      error={error}
      // The same width as the payment's, whose fields it shares.
      size="compact"
      testId="staff-expense"
    >
      <FormGrid>
        {fixed === undefined ? (
          <PersonField
            value={staffId}
            error={errors.staff}
            onChange={setStaffId}
          />
        ) : null}
        <ChoiceField
          label={t.paidBy}
          options={t.payers}
          value={paidBy}
          onChange={setPaidBy}
        />
        <SelectField
          label={t.type}
          options={EXPENSE_TYPES.map((value) => ({
            value,
            label: texts.expenseTypes[value],
          }))}
          value={expenseType}
          onChange={setChosenType}
        />
        <AmountField
          label={texts.common.amount}
          value={amount}
          onChange={setAmount}
          error={errors.amount}
        />
        <DayField
          label={texts.common.day}
          value={date}
          error={errors.date}
          onChange={setDate}
        />
        {isBusiness ? (
          <ChoiceField
            label={texts.common.method}
            options={texts.methods}
            value={method}
            onChange={setMethod}
          />
        ) : null}
        <TextField
          label={texts.common.description}
          span={12}
          hint={isBusiness ? t.businessHint : t.staffHint}
          error={errors.description}
          input={{ maxLength: LIMITS.description }}
          value={note}
          onChange={setNote}
        />
      </FormGrid>
    </FormDialog>
  );
};

/** Düzelt: a month's signed correction with its reason; no money moves. */
const StaffAdjustDialog = ({
  staffId,
  onClose,
  onSaved,
}: StaffDialogProps & { readonly staffId: string }): ReactElement => {
  const { call, channels, texts, today } = useStaffScreens();
  const t = texts.adjust;
  const [month, setMonth] = useState(() => monthOf(today()));
  const [amount, setAmount] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const { errors, error, isSaving, save } = useSave(["amount", "description"]);
  const submit = (): Promise<void> =>
    save(
      {
        amount: isBlank(amount) ? t.amountMissing : undefined,
        description: note.trim() === "" ? t.descriptionMissing : undefined,
      },
      async () => {
        await call(channels.adjust, {
          staff: staffId,
          month,
          amount,
          description: note.trim(),
        });
        toast.success(t.saved);
        onSaved();
      }
    );
  return (
    <FormDialog
      isOpen
      onClose={onClose}
      title={t.title}
      submitLabel={t.submit}
      onSubmit={submit}
      isSubmitting={isSaving}
      isDirty={amount !== null || note !== ""}
      error={error}
      testId="staff-adjust"
    >
      <FormGrid>
        <MonthField
          label={texts.common.month}
          value={month}
          onChange={setMonth}
        />
        <AmountField
          label={t.amount}
          value={amount}
          onChange={setAmount}
          isSigned
          error={errors.amount}
        />
        <TextField
          label={texts.common.description}
          isRequired
          span={12}
          hint={t.hint}
          error={errors.description}
          input={{ maxLength: LIMITS.description }}
          value={note}
          onChange={setNote}
        />
      </FormGrid>
    </FormDialog>
  );
};

/** Kira al: what the person pays in for their place, into the till or the bank. */
const StaffRentDialog = ({
  staffId: fixed,
  onClose,
  onSaved,
}: PersonDialogProps): ReactElement => {
  const { call, channels, texts, say, today } = useStaffScreens();
  const t = texts.rent;
  const [staffId, setStaffId] = useState(fixed ?? "");
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const { errors, error, isSaving, save } = useSave([
    "staff",
    "amount",
    "date",
  ]);
  // What the person owes is what they come to pay.
  const { amount, setAmount, remaining, ask } = useSuggestedAmount(
    (left) => -left
  );
  const askFirst = useRef(ask);
  const firstDay = useRef(date);
  useEffect(() => {
    if (fixed !== undefined) askFirst.current(fixed, firstDay.current);
  }, [fixed]);
  const submit = (): Promise<void> =>
    save(
      {
        staff: staffId === "" ? t.personMissing : undefined,
        amount: isBlank(amount) ? texts.common.amountMissing : undefined,
        date: date === "" ? texts.common.dayMissing : undefined,
      },
      async (yes) => {
        await call(channels.receiveRent, {
          staff: staffId,
          amount,
          date,
          method,
          ...yes,
        });
        toast.success(
          say(t.saved, {
            amount: formatMoney(amount),
            where: texts.into[method],
          })
        );
        onSaved();
      }
    );
  return (
    <FormDialog
      isOpen
      onClose={onClose}
      title={t.title}
      submitLabel={t.submit}
      onSubmit={submit}
      isSubmitting={isSaving}
      isDirty={amount !== null}
      error={error}
      testId="staff-rent"
    >
      <FormGrid>
        {fixed === undefined ? (
          <PersonField
            value={staffId}
            error={errors.staff}
            onChange={(chosen) => {
              setStaffId(chosen);
              ask(chosen, date);
            }}
          />
        ) : null}
        <AmountField
          label={texts.common.amount}
          value={amount}
          onChange={setAmount}
          error={errors.amount}
          hint={
            remaining === null || remaining >= 0
              ? undefined
              : say(t.owing, { amount: formatMoney(-remaining) })
          }
        />
        <DayField
          label={texts.common.day}
          value={date}
          error={errors.date}
          onChange={(day) => {
            setDate(day);
            ask(staffId, day);
          }}
        />
        <ChoiceField
          label={texts.common.method}
          options={texts.methods}
          value={method}
          onChange={setMethod}
        />
      </FormGrid>
    </FormDialog>
  );
};

/** Maaşı değiştir: the monthly net salary and the month it starts. */
const StaffSalaryDialog = ({
  staffId,
  salaries,
  onClose,
  onSaved,
}: StaffDialogProps & {
  readonly staffId: string;
  /** The person's salaries: the one already set from the chosen month is replaced. */
  readonly salaries: StaffPerson["salaries"];
}): ReactElement => {
  const { call, channels, texts, say, today } = useStaffScreens();
  const t = texts.salary;
  const [month, setMonth] = useState(() => monthOf(today()));
  const [amount, setAmount] = useState<number | null>(null);
  const { errors, error, isSaving, save } = useSave(["amount"]);
  const submit = (): Promise<void> =>
    save({ amount: amount === null ? t.missing : undefined }, async () => {
      const same = salaries.find((salary) => salary.validFrom === month);
      await call(channels.setSalary, {
        staff: staffId,
        validFrom: month,
        amount,
        ...(same === undefined ? {} : { version: same.version }),
      });
      toast.success(say(t.saved, { month: monthLabel(month) }));
      onSaved();
    });
  return (
    <FormDialog
      isOpen
      onClose={onClose}
      title={t.change}
      submitLabel={t.submit}
      onSubmit={submit}
      isSubmitting={isSaving}
      isDirty={amount !== null}
      error={error}
      testId="staff-salary"
    >
      <FormGrid>
        <AmountField
          label={t.amount}
          value={amount}
          onChange={setAmount}
          error={errors.amount}
        />
        <MonthField label={t.from} value={month} onChange={setMonth} />
      </FormGrid>
    </FormDialog>
  );
};

/** Yeni personel: the card, the salary from the month of joining and a place in the plan. */
const NewStaffDialog = ({
  onClose,
  onCreated,
}: {
  readonly onClose: () => void;
  readonly onCreated: (staffId: string) => void;
}): ReactElement => {
  const { call, channels, texts, say, today, person, hasPlanning } =
    useStaffScreens();
  const t = texts.hire;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [title, setTitle] = useState(person);
  const [hiredOn, setHiredOn] = useState(today);
  const [salary, setSalary] = useState<number | null>(null);
  const [isPlanned, setPlanned] = useState(hasPlanning);
  const { errors, error, isSaving, save } = useSave([
    "name",
    "phone",
    "title",
    "hiredOn",
    "salary",
  ]);
  const submit = (): Promise<void> =>
    save(
      {
        name: name.trim() === "" ? texts.settings.nameMissing : undefined,
        hiredOn: hiredOn === "" ? texts.common.dayMissing : undefined,
      },
      async () => {
        const { id } = await call<{ id: string }>(channels.hire, {
          name: name.trim(),
          ...(phone.trim() === "" ? {} : { phone: phone.trim() }),
          ...(title.trim() === "" ? {} : { title: title.trim() }),
          hiredOn,
          salary: salary ?? 0,
          isPlanned,
        });
        toast.success(say(t.saved, { name: name.trim() }));
        onCreated(id);
      }
    );
  return (
    <FormDialog
      isOpen
      onClose={onClose}
      title={t.title}
      submitLabel={t.submit}
      onSubmit={submit}
      isSubmitting={isSaving}
      isDirty={name !== "" || phone !== "" || salary !== null}
      error={error}
      testId="staff-new"
    >
      <FormGrid>
        <TextField
          label={texts.settings.name}
          isRequired
          error={errors.name}
          input={{ autoFocus: true }}
          value={name}
          onChange={setName}
        />
        <TextField
          label={texts.settings.phone}
          error={errors.phone}
          input={{ type: "tel", placeholder: texts.settings.phoneExample }}
          value={phone}
          onChange={setPhone}
        />
        <TextField
          label={texts.settings.title}
          error={errors.title}
          input={{ maxLength: LIMITS.title }}
          value={title}
          onChange={setTitle}
        />
        <DayField
          label={t.hiredOn}
          value={hiredOn}
          error={errors.hiredOn}
          onChange={setHiredOn}
        />
        <AmountField
          label={texts.salary.amount}
          isRequired={false}
          value={salary}
          onChange={setSalary}
          error={errors.salary}
          hint={t.salaryHint}
        />
        {hasPlanning ? (
          <FormGridItem span={12}>
            <Checkbox
              label={say(t.plan)}
              checked={isPlanned}
              onChange={(event) => {
                setPlanned(event.target.checked);
              }}
            />
          </FormGridItem>
        ) : null}
      </FormGrid>
    </FormDialog>
  );
};

export {
  NewStaffDialog,
  StaffAdjustDialog,
  StaffExpenseDialog,
  StaffPaymentDialog,
  StaffRentDialog,
  StaffSalaryDialog,
};
export type { PersonDialogProps, StaffDialogProps };
