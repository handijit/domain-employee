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

const EMPLOYEE_TABLES = {
  department,
  skill,
  staff,
  staffSkill,
  teamMember,
  schema: schemaTable(PREFIX),
} as const;

export { EMPLOYEE_TABLES };
