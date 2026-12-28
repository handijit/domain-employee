import type { TextOverrides } from "@handijitcom/app-kit";

// Every sentence a user may read from this module, Turkish by default; a program lays its own
// words over them (`texts` of `createEmployeeService`, app-kit's `mergeTexts`). `{name}` marks
// a value filled in (app-kit's `fillText`).

const EMPLOYEE_TEXTS = {
  /** Why an operation was refused: `details.reason` of an `EmployeeError`. */
  errors: {
    invalid: "Kayıt kaydedilemedi: işaretli alanları düzeltin.",
    contactUnknown: "Kişi kartı bulunamadı; silinmiş olabilir.",
    contactHasStaff: "{name} için zaten bir personel kartı var.",
    staffCodeTaken: "{code} sicil numarası başka bir personel kartında.",
    staffNotFound: "Personel kartı bulunamadı; silinmiş olabilir.",
    userTaken: "Bu kullanıcı {name} kartına bağlı; önce oradan ayırın.",
    userUnknown: "Kullanıcı bulunamadı.",
    departmentNotFound: "Birim bulunamadı; silinmiş olabilir.",
    departmentCodeTaken: "{code} kodu başka bir birimde.",
    departmentCycle:
      "Bir birim kendisinin ya da altındaki bir birimin altına taşınamaz.",
    departmentUnderTeam:
      "Departman bir ekibin altında olamaz; ekip departmanın altında olur.",
    departmentHasChildren:
      "{name} biriminin altında birimler var; önce onları taşıyın.",
    departmentHasStaff:
      "{name} biriminde {count} personel var; önce onları taşıyın.",
    departmentHasMembers:
      "{name} ekibinde {count} kişi var; önce onları çıkarın.",
    departmentKindLocked: "{name} biriminin türü değiştirilemez: {reason}",
    skillNotFound: "Uzmanlık bulunamadı; silinmiş olabilir.",
    skillCodeTaken: "{code} kodu başka bir uzmanlıkta.",
    skillInUse:
      "{name} uzmanlığı {count} personel kartında; önce kartlardan çıkarın.",
    teamNotTeam: "{name} bir ekip değil; kişiler yalnız ekiplere eklenir.",
    teamMemberExists: "{name} bu ekipte zaten var.",
    teamMemberNotFound: "Ekip üyeliği bulunamadı; silinmiş olabilir.",
    salaryNotFound: "Maaş kaydı bulunamadı; silinmiş olabilir.",
    salaryExists:
      "{name} için {month} ayından geçerli bir maaş zaten var; onu açıp değiştirin.",
    ledgerEntryNotFound: "Hesap hareketi bulunamadı; silinmiş olabilir.",
    staffInUse:
      "{name} hesabında maaş ya da hareket var; kart silinmez, “Ayrıldı” yapın.",
    staffHasEntries:
      "{name} hesabında hareket var; kart silinmez, “Ayrıldı” yapın.",
    futurePayment:
      "Bu tarih henüz gelmedi. Bugünün ya da geçmiş bir günün tarihini seçin.",
    commissionEntry:
      "Prim satırı onaylı aylık primden gelir; silinemez ve elle değiştirilmez.",
    postedEntry:
      "Bu hareketi program işledi; kaynağındaki kayıttan düzeltilir, buradan silinmez.",
    reversedEntry:
      "Bu hareket iptal edilmiş; yeniden silinmez ve değiştirilmez.",
    ledgerSourceTaken:
      "Bu kayıt {name} hesabına zaten işlenmiş; aynı kayıt iki kez işlenmez.",
  },
  /** The sentences under a form's fields. */
  fields: {
    required: "Bu alan zorunlu.",
    tooLong: "En çok {max} karakter olabilir.",
    invalidId: "Geçerli bir kayıt seçin.",
    invalidDay: "Geçerli bir tarih girin (GG.AA.YYYY).",
    invalidChoice: "Listeden bir seçenek seçin.",
    invalidColor: "Renk #rrggbb biçiminde olmalı.",
    invalidSkillCode:
      "Kod küçük harf, rakam, tire ve alt çizgiden oluşur (ör. mekanik).",
    invalidLevel: "Düzey 1 ile 5 arasında olmalı.",
    invalidMonths: "Süre 1 ile 600 ay arasında olmalı.",
    leftNeedsDay: "Ayrılan personelin çıkış tarihi girilmeli.",
    leftBeforeHired: "Çıkış tarihi giriş tarihinden önce olamaz.",
    untilBeforeFrom: "Bitiş tarihi başlangıçtan önce olamaz.",
    unknownSkills:
      "Listede olmayan uzmanlık: {codes}. Önce uzmanlık listesine ekleyin.",
    duplicateSkills: "Aynı uzmanlık iki kez seçilmiş: {codes}.",
    tooManySkills: "En çok {max} uzmanlık seçilebilir.",
    documentUnknown: "Bağlanan belge bulunamadı; silinmiş olabilir.",
    departmentUnknown: "Birim bulunamadı; silinmiş olabilir.",
    invalidMonth: "Geçerli bir ay girin (AA.YYYY).",
    invalidAmount: "Tutar sıfırdan büyük olmalı (en çok 1 milyar TL).",
    invalidSalary: "Maaş sıfır ya da daha büyük olmalı (en çok 1 milyar TL).",
    sourceIncomplete: "Kaynak türü ve kaynak numarası birlikte girilir.",
    invalidAdjustment: "Düzeltme tutarı sıfır olamaz (en çok 1 milyar TL).",
    adjustmentNeedsDescription: "Düzeltmenin açıklamasını girin.",
    expenseTypeRequired: "Masraf türünü seçin.",
    paymentMethodRequired: "Ödeme şeklini seçin (Nakit ya da Havale).",
    invalidVersion: "Kayıt bu arada değişmiş olabilir; ekranı yenileyin.",
  },
  /** The kinds a list shows. */
  labels: {
    status: { active: "Çalışıyor", suspended: "Askıda", left: "Ayrıldı" },
    employmentType: {
      employee: "Kadrolu",
      freelancer: "Serbest çalışan",
      subcontractor: "Alt işveren",
      intern: "Stajyer",
      volunteer: "Gönüllü",
    },
    unitKind: { department: "Departman", team: "Ekip" },
    skillKind: { skill: "Uzmanlık", qualification: "Yeterlilik belgesi" },
    validity: {
      valid: "Geçerli",
      expiring: "Süresi doluyor",
      expired: "Süresi doldu",
      missing_document: "Belge yok",
      document_removed: "Belge silinmiş",
      not_started: "Henüz başlamadı",
    },
    ledgerKind: {
      commission: "Usta primi",
      own_expense: "Kendi cebinden masraf",
      business_expense: "İşletme masrafı",
      advance: "Avans / ara ödeme",
      salary_payment: "Maaş ödemesi",
      adjustment: "Düzeltme",
      tip: "Bahşiş",
      rent_charge: "Koltuk kirası",
      rent_payment: "Kira tahsilatı",
    },
    expenseType: {
      meal: "Yemek",
      travel: "Yol",
      social_security: "SGK primi",
      job: "İş masrafı",
      other: "Diğer",
    },
    paymentMethod: { cash: "Nakit", transfer: "Havale" },
    ledgerTotals: {
      salary: "Maaş",
      commission: "Usta primi",
      tips: "Bahşiş",
      ownExpenses: "Personelin masrafları",
      adjustments: "Düzeltmeler",
      entitlement: "Hak ediş",
      rentCharged: "Koltuk kirası",
      rentPaid: "Ödediği kira",
      paid: "Ödenen",
      remaining: "Kalan alacak",
      businessExpenses: "Personel giderleri",
    },
  },
  /** The words the account writes (`createStaffAccount`). */
  account: {
    /** The money movement's category, its note and why it was taken back. */
    category: "Personel",
    movementNote: "{kind} · {name}",
    reversal: "{kind} silindi · {name}",
    /** The row that takes an entry back on a later day. */
    cancelled: "{kind} iptali",
    commissionNote: "{kind} · {period}",
    /** The accrued salary's name among the movements. */
    salary: "Maaş",
    /** The undo steps. */
    hired: "Personel eklendi",
    salarySaved: "Maaş kaydedildi",
    salaryRemoved: "Maaş silindi",
    adjusted: "Düzeltme girildi",
    /** The printed statement. */
    statementTitle: "PERSONEL HESAP DÖKÜMÜ",
    remainingOwed: "Kalan alacak",
    remainingOwing: "Personelin borcu",
  },
  /** Why a unit's kind cannot change (`departmentKindLocked`). */
  kindLocked: {
    hasMembers: "ekipte kişiler var.",
    hasDepartmentChildren: "altında departmanlar var.",
  },
};

/** The module's sentences. */
type EmployeeTexts = typeof EMPLOYEE_TEXTS;

/** A program's words over `EMPLOYEE_TEXTS`, group by group. */
type EmployeeTextOverrides = TextOverrides<EmployeeTexts>;

export { EMPLOYEE_TEXTS };
export type { EmployeeTextOverrides, EmployeeTexts };
