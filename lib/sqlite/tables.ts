import { defineTable, schemaTable } from "@handijitcom/data";

const PREFIX = "employee_";

// The module's tables as `@handijitcom/data`'s table registry knows them (ORTAK §2): the class of
// each, its columns with their types, and the fields folded into `search`. The store, the sync
// and the export archive read these declarations; `EMPLOYEE_SCHEMA_SQL` makes the same tables.
// A staff card points at its `domain-party` contact by foreign key (the dependency's direction,
// ORTAK §2); a linked document of `domain-attachment` and an `access` user are referred to by id
// only: a document can be destroyed (ORTAK §7) and a user is another package's record.

const department = defineTable({
  name: "employee_department",
  prefix: PREFIX,
  class: "main",
  columns: {
    parent_id: {
      type: "id",
      nullable: true,
      references: "employee_department",
      specName: "ust_birim_id",
    },
    kind: { type: "text", specName: "tur" },
    code: { type: "text", nullable: true, specName: "kod" },
    code_key: { type: "text", nullable: true, businessKey: "code" },
    name: { type: "text", specName: "ad" },
    name_sort: { type: "text" },
    cost_center: { type: "text", nullable: true, specName: "maliyet_merkezi" },
    is_active: { type: "boolean", specName: "aktif" },
    note: { type: "text", specName: "aciklama" },
  },
  search: ["code", "name"],
  description:
    "A unit of the organisation tree: a department, or a team under a department or another team.",
});

const skill = defineTable({
  name: "employee_skill",
  prefix: PREFIX,
  class: "main",
  columns: {
    code: { type: "text", specName: "kod" },
    code_key: { type: "text", businessKey: "code" },
    name: { type: "text", specName: "ad" },
    name_sort: { type: "text" },
    kind: { type: "text", specName: "tur" },
    document_required: { type: "boolean", specName: "belge_zorunlu_mu" },
    validity_months: {
      type: "integer",
      nullable: true,
      specName: "gecerlilik_suresi",
    },
    is_active: { type: "boolean", specName: "aktif" },
    note: { type: "text", specName: "aciklama" },
  },
  search: ["code", "name"],
  description:
    "A skill or qualification of the company's list (mechanical, electrical, a certificate), with whether it needs a document and how long it lasts.",
});

const staff = defineTable({
  name: "employee_staff",
  prefix: PREFIX,
  class: "main",
  columns: {
    contact_id: {
      type: "id",
      references: "party_contact",
      specName: "kisi_id",
    },
    name: { type: "text", specName: "ad" },
    name_sort: { type: "text" },
    code: { type: "text", nullable: true, specName: "sicil_no" },
    code_key: { type: "text", nullable: true, businessKey: "code" },
    title: { type: "text", specName: "unvan" },
    department_id: {
      type: "id",
      nullable: true,
      references: "employee_department",
      specName: "birim_id",
    },
    status: { type: "text", specName: "durum" },
    employment_type: { type: "text", specName: "calisan_turu" },
    hired_on: { type: "date", nullable: true, specName: "ise_giris" },
    left_on: { type: "date", nullable: true, specName: "isten_cikis" },
    user_id: { type: "text", nullable: true, specName: "kullanici_id" },
    color: { type: "text", nullable: true, specName: "renk" },
    note: { type: "text", specName: "aciklama" },
    parts_changes: { type: "integer" },
  },
  search: ["name", "code", "title"],
  description:
    "A staff card over a domain-party contact: personnel number, title, unit, status, employment type, the days of joining and leaving, and the access user it signs in as. Its skills are parts of the card: `parts_changes` counts their writes, so a change of the skills alone moves the card's version.",
});

const staffSkill = defineTable({
  name: "employee_staff_skill",
  prefix: PREFIX,
  class: "main",
  columns: {
    staff_id: {
      type: "id",
      references: "employee_staff",
      specName: "personel_id",
    },
    skill_id: {
      type: "id",
      references: "employee_skill",
      specName: "yetkinlik_id",
    },
    level: { type: "integer", nullable: true, specName: "duzey" },
    valid_from: {
      type: "date",
      nullable: true,
      specName: "gecerlilik_baslangic",
    },
    valid_until: {
      type: "date",
      nullable: true,
      specName: "gecerlilik_bitis",
    },
    document_id: { type: "id", nullable: true, specName: "belge_id" },
    note: { type: "text", specName: "aciklama" },
  },
  description:
    "A skill a staff member holds, with its level, its validity and the domain-attachment document that proves it.",
});

const teamMember = defineTable({
  name: "employee_team_member",
  prefix: PREFIX,
  class: "main",
  columns: {
    team_id: {
      type: "id",
      references: "employee_department",
      specName: "ekip_id",
    },
    staff_id: {
      type: "id",
      references: "employee_staff",
      specName: "personel_id",
    },
    is_lead: { type: "boolean", specName: "ekip_lideri_mi" },
  },
  description: "A staff member in a team, and whether they lead it.",
});

const salary = defineTable({
  name: "employee_salary",
  prefix: PREFIX,
  class: "main",
  columns: {
    staff_id: {
      type: "id",
      references: "employee_staff",
      specName: "personel_id",
    },
    valid_from: { type: "period", specName: "gecerlilik_baslangic" },
    amount: { type: "integer", scale: "kurus", specName: "net_maas" },
    note: { type: "text", specName: "aciklama" },
  },
  description:
    "A staff member's monthly net salary from a month on, until the next one starts (no payroll: what the person is owed for a month worked).",
});

const ledgerEntry = defineTable({
  name: "employee_ledger_entry",
  prefix: PREFIX,
  class: "main",
  columns: {
    staff_id: {
      type: "id",
      references: "employee_staff",
      specName: "personel_id",
    },
    kind: { type: "text", specName: "tur" },
    date: { type: "date", specName: "tarih" },
    month: { type: "period", specName: "donem" },
    amount: { type: "integer", scale: "kurus", specName: "tutar" },
    description: { type: "text", specName: "aciklama" },
    expense_type: { type: "text", specName: "masraf_turu" },
    payment_method: { type: "text", nullable: true, specName: "odeme_sekli" },
    source_type: { type: "text", nullable: true, specName: "kaynak_turu" },
    source_id: { type: "text", nullable: true, specName: "kaynak_id" },
    cash_movement_id: {
      type: "id",
      nullable: true,
      specName: "kasa_hareketi_id",
    },
    reversal_of: {
      type: "id",
      nullable: true,
      references: "employee_ledger_entry",
      specName: "ters_kayit_id",
    },
    reversed_by: {
      type: "id",
      nullable: true,
      references: "employee_ledger_entry",
    },
  },
  search: ["description"],
  description:
    "An entry of a staff member's ledger (tek hesap): a commission, an own job expense (owed back), a business expense for the person (a cost only), an advance or partial payment, a salary payment, or a signed adjustment; an expense's type, a payment's method, the engine's record that posted it and its cash movement by id. One taken back on a later day stays, with a row of the opposite amount on that day.",
});

const EMPLOYEE_TABLES = {
  department,
  skill,
  staff,
  staffSkill,
  teamMember,
  salary,
  ledgerEntry,
  schema: schemaTable(PREFIX),
} as const;

export { EMPLOYEE_TABLES };
