// The renderer's entry: the staff screens over the package's channels (`staffRecord`,
// `staffAccountOps`), in app-kit's pages and ui's components. A program gives its bridge and its
// words with `StaffProvider`.
export {
  NewStaffDialog,
  StaffAdjustDialog,
  StaffExpenseDialog,
  StaffPaymentDialog,
  StaffRentDialog,
  StaffSalaryDialog,
} from "./react/dialogs";
export type { PersonDialogProps, StaffDialogProps } from "./react/dialogs";
export {
  StaffAccountTab,
  StaffSalariesCard,
  useStaffAccount,
} from "./react/StaffAccount";
export type {
  StaffAccountState,
  StaffAccountTabProps,
} from "./react/StaffAccount";
export { StaffAccountsPage } from "./react/StaffAccountsPage";
export type { StaffAccountsPageProps } from "./react/StaffAccountsPage";
export { StaffProvider } from "./react/StaffProvider";
export type { StaffCall, StaffProviderProps } from "./react/StaffProvider";
export { StaffDialog, StaffSettings } from "./react/StaffSettings";
export type { StaffRecordView } from "./react/StaffSettings";
export { STAFF_SCREEN_TEXTS } from "./react/texts";
export type { StaffScreenTextOverrides, StaffScreenTexts } from "./react/texts";
