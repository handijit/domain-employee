import { ProgramRefusalError } from "@handijitcom/app-kit";
import { isServiceError } from "@handijitcom/data";
import { useAcceptQuestion } from "@handijitcom/app-kit/react";
import type { AcceptedAnswers } from "@handijitcom/app-kit/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { useStaffScreens } from "./StaffProvider";

/** An error in the user's words: a refusal's own sentence, or that the work could not be done. */
const messageOf = (error: unknown, failed: string): string =>
  error instanceof ProgramRefusalError || isServiceError(error)
    ? error.message
    : failed;

/** What was read, and whether a newer read is on its way. */
type Load<T> = {
  readonly data: T | null;
  readonly error: string | null;
  readonly isLoading: boolean;
  readonly reload: () => void;
};

/**
 * Reads when `key` changes or on `reload`, keeping the last answer on screen meanwhile. An answer
 * that comes after a newer read began is dropped.
 */
const useLoad = <T>(key: string, read: () => Promise<T>): Load<T> => {
  const { texts } = useStaffScreens();
  const { failed } = texts.common;
  const [round, setRound] = useState(0);
  const [settled, setSettled] = useState<{
    readonly turn: string;
    readonly data: T | null;
    readonly error: string | null;
  }>({ turn: "", data: null, error: null });
  const turn = `${key}#${String(round)}`;
  const latest = useRef(read);
  useEffect(() => {
    latest.current = read;
  });
  useEffect(() => {
    let isCurrent = true;
    latest.current().then(
      (data) => {
        if (isCurrent) setSettled({ turn, data, error: null });
      },
      (error: unknown) => {
        if (isCurrent)
          setSettled({ turn, data: null, error: messageOf(error, failed) });
      }
    );
    return () => {
      isCurrent = false;
    };
  }, [turn, failed]);
  const reload = useCallback(() => {
    setRound((value) => value + 1);
  }, []);
  return {
    data: settled.data,
    error: settled.error,
    isLoading: settled.turn !== turn,
    reload,
  };
};

type Errors<F extends string> = Partial<Record<F, string | undefined>>;

/** A dialog's save: what is missing under its fields, the refusal, and whether it is running. */
const useSave = <F extends string>(
  fields: readonly F[]
): {
  readonly errors: Errors<F>;
  readonly error: string | null;
  readonly isSaving: boolean;
  /**
   * Runs the work unless a field is missing; a refusal goes under the field it names. One that is
   * a question is asked, and the work runs again with the yes; "Düzelt" leaves the form as it is.
   */
  readonly save: (
    missing: Errors<F>,
    work: (yes: AcceptedAnswers) => Promise<void>
  ) => Promise<void>;
} => {
  const { texts } = useStaffScreens();
  const write = useAcceptQuestion();
  const [state, setState] = useState<{
    errors: Errors<F>;
    error: string | null;
    isSaving: boolean;
  }>({ errors: {}, error: null, isSaving: false });
  const save = async (
    missing: Errors<F>,
    work: (yes: AcceptedAnswers) => Promise<void>
  ): Promise<void> => {
    if (Object.values(missing).some((message) => message !== undefined)) {
      setState({ errors: missing, error: null, isSaving: false });
      return;
    }
    setState({ errors: {}, error: null, isSaving: true });
    try {
      await write(work);
      setState({ errors: {}, error: null, isSaving: false });
    } catch (cause) {
      const issues =
        cause instanceof ProgramRefusalError || isServiceError(cause)
          ? cause.fields
          : [];
      const errors: Errors<F> = {};
      for (const { field, message } of issues)
        if ((fields as readonly string[]).includes(field))
          errors[field as F] ??= message;
      setState({
        errors,
        // Said once: under the field when it has one, over the buttons otherwise.
        error:
          Object.keys(errors).length > 0
            ? null
            : messageOf(cause, texts.common.failed),
        isSaving: false,
      });
    }
  };
  return { ...state, save };
};

export { messageOf, useLoad, useSave };
export type { Errors, Load };
