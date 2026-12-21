// The fields of the staff and the skill record (`/sqlite`'s `staffRecord`, `skillRecord`) as
// `@handijitcom/engine-kit`'s `defineRecord` takes them. An engine picks the ones its card shows
// and says any of them in its own words: `{ ...STAFF_FIELDS.title, label: "Unvan" }`. Plain data.

/** The fields `staffRecord` reads and writes, by name. */
const STAFF_FIELDS = Object.freeze({
  name: { kind: "text", label: "Ad soyad", required: true, search: true },
  title: { kind: "text", label: "Görev", search: true },
  phone: { kind: "phone", label: "Telefon" },
  /** The salary is owed from this day's month on. */
  hired_on: { kind: "date", label: "İşe giriş" },
  /** Taken as today when a card leaves without one. */
  left_on: { kind: "date", label: "Ayrılış" },
  skills: {
    kind: "ref-list",
    label: "Uzmanlıklar",
    record: "skill",
    display: "name",
    table: "employee_skill",
  },
  color: { kind: "text", label: "Renk" },
  note: { kind: "text", label: "Not", multiline: true },
  /** Off: the person left; the card and its history stay. */
  active: { kind: "boolean", label: "Çalışıyor", default: true },
  /** Whether the person is in the plan (`staffRecord`'s `planning`). */
  is_planned: { kind: "boolean", label: "İşlerde çalışır" },
} as const);

/** The fields `skillRecord` reads and writes, by name. */
const SKILL_FIELDS = Object.freeze({
  /** Made from the name when a new skill leaves it empty. */
  code: { kind: "code", label: "Kod", search: true },
  name: { kind: "text", label: "Ad", required: true, search: true },
  kind: {
    kind: "choice",
    label: "Tür",
    required: true,
    default: "skill",
    options: [
      { value: "skill", label: "Uzmanlık" },
      { value: "qualification", label: "Yeterlilik belgesi" },
    ],
  },
  document_required: { kind: "boolean", label: "Belge ister" },
  validity_months: {
    kind: "integer",
    label: "Geçerlilik (ay)",
    min: 1,
    max: 600,
  },
  active: { kind: "boolean", label: "Kullanımda", default: true },
  note: { kind: "text", label: "Not", multiline: true },
} as const);

export { SKILL_FIELDS, STAFF_FIELDS };
