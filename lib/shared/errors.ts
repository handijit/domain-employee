import { fillText } from "@handijitcom/app-kit";
import { isServiceError, ServiceError } from "@handijitcom/data";
import type {
  FieldIssue,
  ServiceErrorOptions,
  ServiceFailure,
} from "@handijitcom/data";

import type { EmployeeTexts } from "./texts";

/**
 * Why an operation was refused (ORTAK §10):
 *
 * - `INVALID`: an input to correct (`fields` names each field and what to do), a unit placed
 *   under itself or a department under a team, a person put in a unit that is not a team.
 * - `NOT_FOUND`: the record (a card, a unit, a skill, a team place, a contact, a user, a
 *   salary, a ledger entry) does not exist (any more).
 * - `CONFLICT`: a code, a contact, a user or a team place another live record already holds; a
 *   salary already set from that month; a source (the engine's record) already posted.
 * - `BLOCKED`: something stands on the record (units, staff or members under a unit, cards
 *   holding a skill, an account's entries, the record that posted an entry).
 *
 * `details.reason` names the refusal (`EmployeeRefusal`). A stale `version` is data's
 * `VERSION_CONFLICT`.
 */
type EmployeeErrorCode = "INVALID" | "NOT_FOUND" | "CONFLICT" | "BLOCKED";

/** The refusal behind an error, in its `details.reason`: a sentence of `EMPLOYEE_TEXTS.errors`. */
type EmployeeRefusal = keyof EmployeeTexts["errors"];

/** The code of each refusal that is not `INVALID`. */
const EMPLOYEE_REFUSAL_CODES: Readonly<
  Partial<Record<EmployeeRefusal, Exclude<EmployeeErrorCode, "INVALID">>>
> = Object.freeze({
  contactUnknown: "NOT_FOUND",
  staffNotFound: "NOT_FOUND",
  userUnknown: "NOT_FOUND",
  departmentNotFound: "NOT_FOUND",
  skillNotFound: "NOT_FOUND",
  teamMemberNotFound: "NOT_FOUND",
  salaryNotFound: "NOT_FOUND",
  ledgerEntryNotFound: "NOT_FOUND",
  contactHasStaff: "CONFLICT",
  staffCodeTaken: "CONFLICT",
  userTaken: "CONFLICT",
  departmentCodeTaken: "CONFLICT",
  skillCodeTaken: "CONFLICT",
  teamMemberExists: "CONFLICT",
  salaryExists: "CONFLICT",
  ledgerSourceTaken: "CONFLICT",
  departmentHasChildren: "BLOCKED",
  departmentHasStaff: "BLOCKED",
  departmentHasMembers: "BLOCKED",
  departmentKindLocked: "BLOCKED",
  skillInUse: "BLOCKED",
  staffInUse: "BLOCKED",
  staffHasEntries: "BLOCKED",
  commissionEntry: "BLOCKED",
  postedEntry: "BLOCKED",
  reversedEntry: "BLOCKED",
});

/** The field errors of a form: field name to the sentence shown under it. */
type FieldErrors = Partial<Record<string, string>>;

/**
 * A refusal with a sentence for the user (`message`, Turkish by default, from the program's
 * texts), a `code` (ORTAK §10), the fields to correct and `details.reason`:
 * `@handijitcom/data`'s `ServiceError`, so the data process's bridge carries it to a screen with
 * its class, code, fields and details. A programmer's mistake (a wrong type) is a `TypeError`
 * instead.
 */
class EmployeeError extends ServiceError<EmployeeErrorCode> {
  constructor(
    message: string,
    code: EmployeeErrorCode,
    options: ServiceErrorOptions = {}
  ) {
    super(message, code, options);
    this.name = "EmployeeError";
  }
}

/** True for an `EmployeeError`, also one from another copy of this package or another process. */
const isEmployeeError = (value: unknown): value is EmployeeError =>
  isServiceError(value, "EmployeeError");

/** Whether a form has any field error. */
const hasErrors = (fields: FieldErrors): boolean =>
  Object.values(fields).some((message) => message !== undefined);

/** A form's field errors as the issues a `ServiceError` carries, in the form's order. */
const toFieldIssues = (fields: FieldErrors): FieldIssue[] =>
  Object.entries(fields).flatMap(([field, message]) =>
    message === undefined ? [] : [{ field, message }]
  );

/**
 * An `EmployeeError` for a refusal (`reason`, a sentence of `texts.errors`): its sentence with
 * the values filled in, the refusal's code, the fields to correct and `details.reason`.
 */
const employeeError = (
  texts: EmployeeTexts,
  reason: EmployeeRefusal,
  values: Readonly<Record<string, string | number>> = {},
  fields: FieldErrors = {}
): EmployeeError =>
  new EmployeeError(
    fillText(texts.errors[reason], values),
    EMPLOYEE_REFUSAL_CODES[reason] ?? "INVALID",
    { fields: toFieldIssues(fields), details: { reason } }
  );

/** An `EmployeeError` rebuilt from a failure that crossed a process (data's service client). */
const reviveEmployeeError = (failure: ServiceFailure): EmployeeError =>
  new EmployeeError(failure.message, failure.code as EmployeeErrorCode, {
    fields: failure.fields,
    details: failure.details,
  });

export {
  EMPLOYEE_REFUSAL_CODES,
  EmployeeError,
  employeeError,
  hasErrors,
  isEmployeeError,
  reviveEmployeeError,
  toFieldIssues,
};
export type { EmployeeErrorCode, EmployeeRefusal, FieldErrors };
