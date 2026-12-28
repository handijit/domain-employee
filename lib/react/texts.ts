import type { TextOverrides } from "@handijitcom/app-kit";

// Every sentence of the staff screens, Turkish by default; `texts` of `StaffProvider` lays a
// program's words over them. `{name}` marks a value filled in (app-kit's `fillText`); `{person}`
// and `{people}` are what the program calls its staff ("Usta"), `{personLower}` and
// `{peopleLower}` the same inside a sentence.

const STAFF_SCREEN_TEXTS = {
  common: {
    failed: "İşlem yapılamadı. Yeniden deneyin.",
    save: "Kaydet",
    none: "–",
    month: "Ay",
    all: "Tümü",
    staff: "Personel",
    choosePerson: "Kişiyi seçin",
    amount: "Tutar",
    day: "Gün",
    method: "Ödeme şekli",
    description: "Açıklama",
    owes: "{amount} borç",
    currency: "TL",
    amountMissing: "Tutarı yazın.",
    dayMissing: "Günü seçin.",
  },
  methods: { cash: "Nakit", transfer: "Havale" },
  /** Where the money goes through, as a sentence needs it. */
  outOf: { cash: "Kasa'dan", transfer: "Banka'dan" },
  into: { cash: "Kasa'ya", transfer: "Banka'ya" },
  expenseTypes: {
    meal: "Yemek",
    travel: "Yol",
    social_security: "SGK primi",
    job: "İş masrafı",
    other: "Diğer",
  },
  /** Ayarlar › Personel and its dialog. */
  settings: {
    add: "Personel ekle",
    empty: "Henüz personel yok. {people} takvimde seçilir.",
    emptyUnplanned: "Henüz personel yok.",
    name: "Ad soyad",
    title: "Görev",
    phone: "Telefon",
    phoneExample: "0532 123 45 67",
    planned: "Takvimde",
    yes: "Evet",
    no: "Hayır",
    state: "Durum",
    working: "Çalışıyor",
    left: "Ayrıldı",
    plan: "Takvimde {personLower} olarak planlanır",
    nameMissing: "Adını ve soyadını yazın.",
    saved: "{name} kaydedildi.",
  },
  /** The account list. */
  accounts: {
    title: "Personel",
    subtitle: "{month}: her kişinin hak ettiği, aldığı ve kalan alacağı.",
    working: "Çalışanlar",
    left: "Ayrılanlar",
    search: "Ad, görev ya da telefon",
    name: "Ad",
    role: "Görev",
    salary: "Aylık net maaş",
    entitlement: "Bu ay hak edilen",
    rent: "Bu ay koltuk kirası",
    paid: "Bu ay ödenen",
    remaining: "Kalan alacak",
    footer: "{count} kişi · kalan alacak toplamı {total}",
    footerHint: "Satıra tıklayınca kişinin sayfası açılır.",
    empty: "Personel yok.",
    emptyHint:
      "Personelinizi ve aylık net maaşlarını ekleyin; hesapları burada tutulur.",
    emptyLeft: "Ayrılan personel yok.",
    emptyLeftHint:
      "İşten ayrılan kişi Bilgiler'den işaretlenir; kaydı burada kalır.",
  },
  /** A person's account: the month's figures and the movements. */
  account: {
    figures: "Ayın özeti",
    entitlement: "Hak edilen",
    rentCharged: "Koltuk kirası",
    rentPaid: "Ödediği kira",
    paid: "Ödenen",
    remaining: "Kalan alacak",
    owing: "Personelin borcu",
    carried: "Önceki aylardan devreden {amount}",
    movements: "Hareketler",
    movement: "Hareket",
    emptyMonth: "Bu dönemde hareket yok.",
    emptyAll: "Henüz hareket yok.",
    opening: "Devreden",
    businessExpenses: "İşletme masrafı (kalanı değiştirmez)",
    noEffect: "kalanı değiştirmez",
    actions: "İşlem",
    remove: "Sil",
    removeTitle: "{kind} silinsin mi?",
    removeEntry: "Hareket hesaptan çıkar; kalan alacak buna göre değişir.",
    removePaid: "Hareket hesaptan çıkar; {where} ters kayıtla geri döner.",
    removeReceived: "Hareket hesaptan çıkar; para {where} ters kayıtla çıkar.",
    removed: "{kind} silindi.",
    /** The same for an entry of an earlier day: it stays, and is taken back today. */
    cancelEntry:
      "Hareket kendi gününde kalır; bugüne iptal satırı yazılır ve kalan alacak buna göre değişir.",
    cancelPaid:
      "Hareket kendi gününde kalır, bugüne iptal satırı yazılır; {where} ters kayıtla geri döner.",
    cancelReceived:
      "Hareket kendi gününde kalır, bugüne iptal satırı yazılır; para {where} ters kayıtla çıkar.",
    cancelled: "{kind} iptal edildi.",
  },
  salary: {
    title: "Aylık net maaş",
    change: "Maaşı değiştir",
    submit: "Maaşı kaydet",
    amount: "Aylık net maaş",
    from: "Başladığı ay",
    empty: "Maaş girilmedi.",
    missing: "Aylık net maaşı yazın.",
    saved: "Maaş kaydedildi; başladığı ay {month}.",
  },
  payment: {
    title: "Ödeme yap",
    submit: "Ödemeyi kaydet",
    kind: "Tür",
    kinds: { advance: "Avans / ara ödeme", salary_payment: "Maaş ödemesi" },
    personMissing: "Ödeme yapılacak kişiyi seçin.",
    left: "Kalan alacak {amount}.",
    owing: "Personelin borcu {amount}.",
    saved: "{amount} ödendi; {where} çıktı.",
  },
  expense: {
    title: "Masraf ekle",
    submit: "Masrafı kaydet",
    paidBy: "Kim ödedi",
    payers: { business: "İşletme", staff: "Personel kendi cebinden" },
    type: "Masraf türü",
    personMissing: "Masrafın kimin için yapıldığını seçin.",
    businessHint: "Kalan alacağı değiştirmez.",
    staffHint: "Kalan alacağa eklenir.",
    businessSaved: "{amount} masraf yazıldı; kalan alacak değişmedi.",
    staffSaved: "{amount} kalan alacağa eklendi.",
  },
  adjust: {
    title: "Düzelt",
    submit: "Düzeltmeyi kaydet",
    amount: "Tutar (artı ya da eksi)",
    amountMissing: "Tutarı yazın; eksi tutar kalan alacaktan düşer.",
    hint: "Kıst maaş, açılış bakiyesi ya da başka bir düzeltme.",
    descriptionMissing: "Düzeltmenin nedenini yazın.",
    saved: "Düzeltme kaydedildi.",
  },
  rent: {
    title: "Kira al",
    submit: "Kirayı kaydet",
    personMissing: "Kirayı ödeyen kişiyi seçin.",
    owing: "Personelin borcu {amount}.",
    saved: "{amount} kira alındı; {where} girdi.",
  },
  hire: {
    title: "Yeni personel",
    submit: "Personeli ekle",
    hiredOn: "İşe giriş",
    salaryHint:
      "İşe girdiği aydan başlar; ay ortasında girene de tam ay yazılır, fark Düzelt ile girilir.",
    plan: "{person} olarak çalışır (takvimde planlanır)",
    saved: "{name} eklendi.",
  },
};

type StaffScreenTexts = typeof STAFF_SCREEN_TEXTS;

/** A program's words over `STAFF_SCREEN_TEXTS`, group by group. */
type StaffScreenTextOverrides = TextOverrides<StaffScreenTexts>;

export { STAFF_SCREEN_TEXTS };
export type { StaffScreenTextOverrides, StaffScreenTexts };
