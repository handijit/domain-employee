import { MONTH_NAMES } from "@handijitcom/date";
import { LIMITS, shiftMonth } from "@handijitcom/domain-employee";
import type { StaffAccountSummary } from "@handijitcom/domain-employee";
import {
  ChipGroup,
  DateField,
  Field,
  FormGridItem,
  formatMoney,
  Input,
  MoneyInput,
  Select,
} from "@handijitcom/ui";
import type { InputHTMLAttributes, ReactElement } from "react";

import { useLoad } from "./requests";
import { useStaffScreens } from "./StaffProvider";
import type { StaffScreens } from "./StaffProvider";

/** "Aralık 2026" of `2026-12`. */
const monthLabel = (month: string): string =>
  `${MONTH_NAMES[Number(month.slice(5, 7)) - 1] as string} ${month.slice(0, 4)}`;

/** The months a picker offers: next month and the two years before it, newest first. */
const monthOptions = (today: string): { value: string; label: string }[] =>
  Array.from({ length: 25 }, (_, index) => {
    const value = shiftMonth(today.slice(0, 7), 1 - index);
    return { value, label: monthLabel(value) };
  });

/** What is left in words: a negative remaining is what the person owes. */
const remainingText = (
  { texts, say }: Pick<StaffScreens, "texts" | "say">,
  remaining: number
): string =>
  remaining < 0
    ? say(texts.common.owes, { amount: formatMoney(-remaining) })
    : formatMoney(remaining);

type Common = {
  readonly label: string;
  readonly error?: string | undefined;
  readonly hint?: string | undefined;
  readonly isRequired?: boolean;
  readonly span?: 6 | 12;
};

/** What `Field` takes of a field's own; nothing for what is not there. */
const frameOf = ({
  label,
  error,
  hint,
  isRequired = false,
}: Common): {
  label: string;
  isRequired: boolean;
  error?: string;
  hint?: string;
} => ({
  label,
  isRequired,
  ...(error === undefined ? {} : { error }),
  ...(hint === undefined ? {} : { hint }),
});

const TextField = ({
  value,
  onChange,
  input,
  span = 6,
  ...frame
}: Common & {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly input?: Pick<
    InputHTMLAttributes<HTMLInputElement>,
    "type" | "placeholder" | "autoFocus" | "maxLength"
  >;
}): ReactElement => (
  <FormGridItem span={span}>
    <Field {...frameOf(frame)}>
      {(props) => (
        <Input
          {...props}
          {...input}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
          }}
        />
      )}
    </Field>
  </FormGridItem>
);

/** An amount in kuruş; `isSigned` takes one below zero too. */
const AmountField = ({
  value,
  onChange,
  isSigned = false,
  span = 6,
  ...frame
}: Common & {
  readonly value: number | null;
  readonly onChange: (value: number | null) => void;
  readonly isSigned?: boolean;
}): ReactElement => {
  const { texts } = useStaffScreens();
  return (
    <FormGridItem span={span}>
      <Field {...frameOf({ isRequired: true, ...frame })}>
        {(props) => (
          <MoneyInput
            {...props}
            // The box a question about the amount leads back to.
            name="amount"
            value={value}
            onChange={onChange}
            minorDigits={2}
            currency={texts.common.currency}
            min={isSigned ? -LIMITS.amount : 0}
            max={LIMITS.amount}
          />
        )}
      </Field>
    </FormGridItem>
  );
};

const DayField = ({
  value,
  onChange,
  span = 6,
  ...frame
}: Common & {
  readonly value: string;
  readonly onChange: (value: string) => void;
}): ReactElement => (
  <FormGridItem span={span}>
    <Field {...frameOf({ isRequired: true, ...frame })}>
      {(props) => (
        <DateField
          {...props}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
          }}
        />
      )}
    </Field>
  </FormGridItem>
);

const SelectField = <T extends string>({
  value,
  onChange,
  options,
  placeholder,
  span = 12,
  ...frame
}: Common & {
  readonly value: T | null;
  readonly onChange: (value: T) => void;
  readonly options: readonly { readonly value: T; readonly label: string }[];
  readonly placeholder?: string;
}): ReactElement => (
  <FormGridItem span={span}>
    <Field {...frameOf({ isRequired: true, ...frame })}>
      {(props) => (
        <Select<T>
          {...props}
          label={frame.label}
          {...(placeholder === undefined ? {} : { placeholder })}
          options={[...options]}
          value={value}
          onChange={onChange}
        />
      )}
    </Field>
  </FormGridItem>
);

const MonthField = ({
  value,
  onChange,
  label,
}: {
  readonly value: string;
  readonly onChange: (month: string) => void;
  readonly label: string;
}): ReactElement => {
  const { today } = useStaffScreens();
  return (
    <SelectField
      label={label}
      span={6}
      options={monthOptions(today())}
      value={value}
      onChange={onChange}
    />
  );
};

/** One choice of a few, as chips; pressing the chosen one again keeps it. */
const ChoiceField = <T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  readonly label: string;
  /** Each choice's label by its value, in order. */
  readonly options: Readonly<Record<T, string>>;
  readonly value: T;
  readonly onChange: (value: T) => void;
}): ReactElement => (
  <FormGridItem span={12}>
    <Field label={label} isRequired>
      {(props) => (
        <ChipGroup<T>
          id={props.id}
          label={label}
          options={(Object.entries(options) as [T, string][]).map(
            ([each, name]) => ({ value: each, label: name })
          )}
          value={value}
          onChange={(chosen) => {
            if (chosen !== null) onChange(chosen);
          }}
        />
      )}
    </Field>
  </FormGridItem>
);

/** The person of a dialog opened from the list: those who work here. */
const PersonField = ({
  value,
  onChange,
  error,
}: {
  readonly value: string;
  readonly onChange: (staffId: string) => void;
  readonly error: string | undefined;
}): ReactElement => {
  const { call, channels, texts } = useStaffScreens();
  const staff = useLoad("people", () =>
    call<StaffAccountSummary>(channels.summary, { status: "active" })
  );
  return (
    <SelectField
      label={texts.common.staff}
      placeholder={texts.common.choosePerson}
      error={error ?? staff.error ?? undefined}
      options={(staff.data?.rows ?? []).map((row) => ({
        value: row.id as string,
        label: row.name,
      }))}
      value={value === "" ? null : value}
      onChange={onChange}
    />
  );
};

/** The month a page or a table shows; `null` is every month. */
const MonthPicker = ({
  value,
  onChange,
  withAll = false,
}: {
  readonly value: string | null;
  readonly onChange: (month: string | null) => void;
  /** Offers every month first. */
  readonly withAll?: boolean;
}): ReactElement => {
  const { texts, today } = useStaffScreens();
  return (
    <Select<string>
      label={texts.common.month}
      size="sm"
      align="end"
      options={[
        ...(withAll ? [{ value: "all", label: texts.common.all }] : []),
        ...monthOptions(today()),
      ]}
      value={value ?? "all"}
      onChange={(month) => {
        onChange(month === "all" ? null : month);
      }}
      testId="month-picker"
    />
  );
};

export {
  AmountField,
  ChoiceField,
  DayField,
  monthLabel,
  MonthField,
  MonthPicker,
  PersonField,
  remainingText,
  SelectField,
  TextField,
};
