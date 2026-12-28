import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, test, vi } from "vitest";

import {
  StaffAccountsPage,
  StaffAccountTab,
  StaffAdjustDialog,
  StaffExpenseDialog,
  StaffPaymentDialog,
  StaffProvider,
  StaffRentDialog,
  StaffSalariesCard,
  useStaffAccount,
} from "../../lib/react";
import { tl } from "../support/account";
import { violationsInBothThemes } from "../support/dom";
import {
  cells,
  choose,
  click,
  mount,
  press,
  screenWorld,
  type,
} from "../support/screens";
import type { ScreenWorld } from "../support/screens";

const hire = (world: ScreenWorld, name: string, salary = tl(30_000)): string =>
  world.account.hire({ name, hiredOn: "2026-11-01", salary, isPlanned: false });

/** A person's page as an engine puts it together. */
const Page = ({
  staffId,
  onChanged,
}: {
  staffId: string;
  onChanged?: () => void;
}) => {
  const account = useStaffAccount(staffId);
  return (
    <>
      <h1>{account.person?.card.name ?? "Personel"}</h1>
      {account.isLoading ? <p>Yükleniyor</p> : null}
      {account.error === null ? null : <p role="alert">{account.error}</p>}
      <StaffAccountTab
        account={account}
        {...(onChanged === undefined ? {} : { onChanged })}
      />
      <StaffSalariesCard account={account} />
    </>
  );
};

const openMenu = async (item: string): Promise<void> => {
  fireEvent.click(
    screen.getByRole("button", { name: /Diğer işlemler|Daha fazla/ })
  );
  fireEvent.click(await screen.findByRole("menuitem", { name: item }));
};

test("the list of a month: figures, those who left, a search and the person's page", async () => {
  const world = screenWorld();
  const ali = hire(world, "Ali Yılmaz");
  const bare = world.service.staff.save({ contactId: world.contact("Banu") });
  world.account.adjust({
    staffId: bare.id,
    month: "2026-12",
    amount: -tl(100),
    description: "Fazla ödeme",
  });
  const onOpen = vi.fn();
  const onTabChange = vi.fn();
  mount(
    world,
    <StaffAccountsPage
      onOpen={onOpen}
      onTabChange={onTabChange}
      moreActions={[{ id: "prim", label: "Primi hesapla", onSelect: vi.fn() }]}
    />
  );
  await screen.findByText("Ali Yılmaz");
  expect(cells("Personel")).toEqual([
    [
      "Ali Yılmaz",
      "–",
      "30.000,00 TL",
      "30.000,00 TL",
      "0,00 TL",
      "60.000,00 TL",
    ],
    ["Banu", "–", "–", "−100,00 TL", "0,00 TL", "100,00 TL borç"],
  ]);
  expect(
    screen.getByText("2 kişi · kalan alacak toplamı 59.900,00 TL")
  ).toBeTruthy();
  expect(await violationsInBothThemes()).toEqual([]);
  fireEvent.click(screen.getByRole("cell", { name: "Ali Yılmaz" }));
  expect(onOpen).toHaveBeenCalledWith(ali);

  await choose("Ay", "Kasım 2026");
  await screen.findByText(/^Kasım 2026:/);
  await waitFor(() => {
    expect(world.lastInput("personnel.summary")).toEqual({
      month: "2026-11",
      status: "active",
    });
  });
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "zzz" },
  });
  fireEvent.click(await screen.findByRole("button", { name: /emizle/ }));
  await screen.findByText("Ali Yılmaz");
  fireEvent.click(screen.getByRole("tab", { name: /Ayrılanlar/ }));
  await screen.findByText("Ayrılan personel yok.");
  expect(onTabChange).toHaveBeenCalledWith("left");
});

test("the page's dialogs: a payment, an expense, a rent and a new person", async () => {
  const world = screenWorld();
  const onOpen = vi.fn();
  mount(world, <StaffAccountsPage onOpen={onOpen} />, { hasRent: true });
  await screen.findByText("Personel yok.");
  fireEvent.click(
    screen.getAllByRole("button", { name: "Yeni personel" })[0] as HTMLElement
  );
  type(/İşe giriş/, "");
  click("Personeli ekle");
  await screen.findByText("Adını ve soyadını yazın.");
  expect(screen.getByText("Günü seçin.")).toBeTruthy();
  type(/Ad soyad/, "Ali Yılmaz");
  type(/Telefon/, "0532 111 22 33");
  type(/Aylık net maaş/, "30.000,00");
  type(/İşe giriş/, "2026-12-01");
  click("Personeli ekle");
  await waitFor(() => {
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
  expect(world.lastInput("personnel.staff.create")).toEqual({
    name: "Ali Yılmaz",
    phone: "0532 111 22 33",
    title: "Usta",
    hiredOn: "2026-12-01",
    salary: tl(30_000),
    isPlanned: true,
  });

  // The primary action stands in the page; who is paid is asked there.
  click("Ödeme yap");
  click("Ödemeyi kaydet");
  await screen.findByText("Ödeme yapılacak kişiyi seçin.");
  expect(screen.getByText("Tutarı yazın.")).toBeTruthy();
  await choose(/^Personel/, "Ali Yılmaz");
  press("Maaş ödemesi");
  await screen.findByText("Kalan alacak 30.000,00 TL.");
  type(/Tutar/, "5.000,00");
  click("Ödemeyi kaydet");
  await screen.findByText("5.000,00 TL ödendi; Kasa'dan çıktı.");
  await waitFor(() => {
    expect(cells("Personel")[0]?.slice(4)).toEqual([
      "0,00 TL",
      "5.000,00 TL",
      "25.000,00 TL",
    ]);
  });

  await openMenu("Masraf ekle");
  click("Masrafı kaydet");
  await screen.findByText("Masrafın kimin için yapıldığını seçin.");
  click("Vazgeç");
  await openMenu("Kira al");
  await choose(/^Personel/, "Ali Yılmaz");
  type(/Tutar/, "1.000,00");
  press("Havale");
  click("Kirayı kaydet");
  await screen.findByText("1.000,00 TL kira alındı; Banka'ya girdi.");
  expect(world.money.posted.at(-1)).toMatchObject({
    direction: "in",
    method: "transfer",
  });
  await openMenu("Yeni personel");
  expect(await violationsInBothThemes()).toEqual([]);
  type(/Görev/, " ");
  type(/Ad soyad/, "Veli");
  fireEvent.click(screen.getByRole("checkbox"));
  click("Personeli ekle");
  await waitFor(() => {
    expect(world.lastInput("personnel.staff.create")).toEqual({
      name: "Veli",
      hiredOn: "2026-12-15",
      salary: 0,
      isPlanned: false,
    });
  });
});

test("a list that cannot be read says so and is tried again", async () => {
  const world = screenWorld();
  hire(world, "Ali");
  world.fail("personnel.summary");
  mount(world, <StaffAccountsPage onOpen={vi.fn()} tab="active" />, {
    hasPlanning: false,
  });
  await screen.findByText("İşlem yapılamadı. Yeniden deneyin.");
  fireEvent.click(screen.getByRole("button", { name: /dene/i }));
  await screen.findByText("Ali");
  await openMenu("Yeni personel");
  expect(screen.queryByRole("checkbox")).toBeNull();
});

test("a person's month: figures, movements, a removal and the salary", async () => {
  const world = screenWorld();
  const ali = hire(world, "Ali Yılmaz");
  world.account.pay({
    staffId: ali,
    kind: "advance",
    amount: tl(1_000),
    date: "2026-12-10",
    method: "cash",
  });
  world.account.expense({
    staffId: ali,
    paidBy: "business",
    expenseType: "meal",
    amount: tl(200),
    date: "2026-12-11",
    method: "transfer",
  });
  world.account.adjust({
    staffId: ali,
    month: "2026-12",
    amount: -tl(500),
    description: "Kıst maaş",
  });
  const onChanged = vi.fn();
  mount(world, <Page staffId={ali} onChanged={onChanged} />);
  expect(screen.getByText("Yükleniyor")).toBeTruthy();
  await screen.findByRole("heading", { name: "Ali Yılmaz" });
  // It opens with every movement there is; the figures are this month's.
  await waitFor(() => {
    expect(cells("Hareketler")).toHaveLength(5);
  });
  expect(world.lastInput("personnel.ledger")).toEqual({
    staff: ali,
    from: null,
    to: null,
  });
  await choose("Dönem", "Bu ay");
  await screen.findByText("Önceki aylardan devreden 30.000,00 TL");
  expect(cells("Hareketler").map((row) => row.slice(1, 5))).toEqual([
    ["Maaş", "–", "30.000,00 TL", "60.000,00 TL"],
    ["Avans / ara ödeme", "Nakit", "1.000,00 TL", "59.000,00 TL"],
    [
      "İşletme masrafı",
      "Yemek · Havale · kalanı değiştirmez",
      "200,00 TL",
      "59.000,00 TL",
    ],
    ["Düzeltme", "Kıst maaş", "500,00 TL", "58.500,00 TL"],
  ]);
  expect(screen.queryByText("Koltuk kirası")).toBeNull();
  expect(await violationsInBothThemes()).toEqual([]);

  const removals = screen.getAllByRole("button", { name: "Sil" });
  expect(removals).toHaveLength(3);
  fireEvent.click(removals[0] as HTMLElement);
  await screen.findByText(
    "Hareket kendi gününde kalır, bugüne iptal satırı yazılır; Kasa'ya ters kayıtla geri döner."
  );
  const confirm = (): void => {
    fireEvent.click(
      within(screen.getByTestId("staff-entry-remove")).getByRole("button", {
        name: "Sil",
      })
    );
  };
  world.fail("personnel.entry.remove");
  confirm();
  await screen.findByText("İşlem yapılamadı. Yeniden deneyin.");
  expect(onChanged).not.toHaveBeenCalled();
  confirm();
  await screen.findByText("Avans / ara ödeme iptal edildi.");
  await waitFor(() => {
    expect(cells("Hareketler").map((row) => row.slice(1, 5))).toEqual([
      ["Maaş", "–", "30.000,00 TL", "60.000,00 TL"],
      ["Avans / ara ödeme", "Nakit", "1.000,00 TL", "59.000,00 TL"],
      [
        "İşletme masrafı",
        "Yemek · Havale · kalanı değiştirmez",
        "200,00 TL",
        "59.000,00 TL",
      ],
      ["Düzeltme", "Kıst maaş", "500,00 TL", "58.500,00 TL"],
      ["Avans / ara ödeme iptali", "Nakit", "1.000,00 TL", "59.500,00 TL"],
    ]);
  });
  // What was taken back is not taken back again.
  expect(screen.getAllByRole("button", { name: "Sil" })).toHaveLength(2);
  expect(onChanged).toHaveBeenCalledTimes(1);
  fireEvent.click(
    screen.getAllByRole("button", { name: "Sil" })[1] as HTMLElement
  );
  await screen.findByText(
    "Hareket hesaptan çıkar; kalan alacak buna göre değişir."
  );
  fireEvent.click(
    within(screen.getByTestId("staff-entry-remove")).getByRole("button", {
      name: "Vazgeç",
    })
  );
  expect(screen.queryByTestId("staff-entry-remove")).toBeNull();

  click("Tümünü göster");
  await waitFor(() => {
    expect(cells("Hareketler")).toHaveLength(6);
  });
  // One of today goes without a trace.
  fireEvent.click(
    screen.getAllByRole("button", { name: "Sil" })[1] as HTMLElement
  );
  confirm();
  await screen.findByText("Düzeltme silindi.");
  await waitFor(() => {
    expect(cells("Hareketler")).toHaveLength(5);
  });

  click("Maaşı değiştir");
  click("Maaşı kaydet");
  await screen.findByText("Aylık net maaşı yazın.");
  type(/Aylık net maaş/, "32.000,00");
  click("Maaşı kaydet");
  await screen.findByText("Maaş kaydedildi; başladığı ay Aralık 2026.");
  await waitFor(() => {
    expect(cells("Aylık net maaş")).toEqual([
      ["Aralık 2026", "32.000,00 TL"],
      ["Kasım 2026", "30.000,00 TL"],
    ]);
  });
  // The same month again replaces it under its version.
  click("Maaşı değiştir");
  type(/Aylık net maaş/, "33.000,00");
  click("Maaşı kaydet");
  await waitFor(() => {
    expect(cells("Aylık net maaş")[0]).toEqual(["Aralık 2026", "33.000,00 TL"]);
  });
  expect(world.lastInput("personnel.pay.set")).toMatchObject({ version: 1 });
  click("Maaşı değiştir");
  click("Vazgeç");
  expect(screen.queryByTestId("staff-salary")).toBeNull();
});

test("a rented place: the rent's figures, the debt in words and a rent taken back", async () => {
  const world = screenWorld();
  const ali = hire(world, "Ali", 0);
  const empty = mount(world, <Page staffId={ali} />, { hasRent: true });
  await screen.findByText("Henüz hareket yok.");
  await choose("Dönem", "Geçen ay");
  await screen.findByText("Bu dönemde hareket yok.");
  empty.unmount();
  world.account.post({
    staffId: ali,
    kind: "rent_charge",
    amount: tl(8_000),
    date: "2026-12-01",
    sourceType: "salon.rent_charge",
    sourceId: "2026-12",
  });
  world.account.receiveRent({
    staffId: ali,
    amount: tl(3_000),
    date: "2026-12-05",
    method: "transfer",
  });
  mount(world, <Page staffId={ali} />, { hasRent: true });
  await waitFor(() => {
    expect(cells("Hareketler").map((row) => row.slice(1, 5))).toEqual([
      ["Koltuk kirası", "–", "8.000,00 TL", "8.000,00 TL borç"],
      ["Kira tahsilatı", "Havale", "3.000,00 TL", "5.000,00 TL borç"],
    ]);
  });
  expect(screen.getAllByText("Personelin borcu")).toHaveLength(2);
  expect(screen.getByText("Ödediği kira")).toBeTruthy();
  // The rent the program charged goes with its period, not from here.
  click("Sil");
  await screen.findByText(
    "Hareket kendi gününde kalır, bugüne iptal satırı yazılır; para Banka'dan ters kayıtla çıkar."
  );
});

test("a movement of today says it goes, one of an earlier day that it stays", async () => {
  const world = screenWorld();
  const ali = hire(world, "Ali");
  world.account.expense({
    staffId: ali,
    paidBy: "staff",
    expenseType: "job",
    amount: tl(300),
    date: "2026-12-10",
  });
  for (const [kind, method] of [
    ["advance", "cash"],
    ["rent", "transfer"],
  ] as const) {
    const payment = {
      staffId: ali,
      amount: tl(100),
      date: "2026-12-15",
      method,
    };
    if (kind === "rent") world.account.receiveRent(payment);
    else world.account.pay({ ...payment, kind });
  }
  mount(world, <Page staffId={ali} />, { hasRent: true });
  await waitFor(() => {
    expect(screen.getAllByRole("button", { name: "Sil" })).toHaveLength(3);
  });
  for (const [at, warning] of [
    "Hareket kendi gününde kalır; bugüne iptal satırı yazılır ve kalan alacak buna göre değişir.",
    "Hareket hesaptan çıkar; Kasa'ya ters kayıtla geri döner.",
    "Hareket hesaptan çıkar; para Banka'dan ters kayıtla çıkar.",
  ].entries()) {
    fireEvent.click(
      screen.getAllByRole("button", { name: "Sil" })[at] as HTMLElement
    );
    await screen.findByText(warning);
    click("Vazgeç");
  }
});

test("a payment suggests what is left of the day's month; a late answer is dropped", async () => {
  const world = screenWorld();
  const ali = hire(world, "Ali");
  const onSaved = vi.fn();
  mount(
    world,
    <StaffPaymentDialog staffId={ali} onClose={vi.fn()} onSaved={onSaved} />
  );
  expect(screen.queryByRole("combobox")).toBeNull();
  press("Maaş ödemesi");
  // Asked again at once: only November's answer counts.
  type(/Gün/, "2026-11-30");
  await screen.findByText("Kalan alacak 30.000,00 TL.");
  expect(screen.getByLabelText(/Tutar/)).toHaveProperty("value", "30.000,00");
  type(/Gün/, "");
  click("Ödemeyi kaydet");
  await screen.findByText("Günü seçin.");
  world.fail("personnel.person");
  world.fail("personnel.person");
  type(/Gün/, "2026-12-15");
  await waitFor(() => {
    expect(screen.queryByText(/Kalan alacak/)).toBeNull();
  });
  type(/Tutar/, "30.000,00");
  // A refusal of the whole payment stands over the buttons, one of a field under it.
  world.fail(
    "personnel.payment.record",
    Object.assign(new Error("x"), { name: "Other" })
  );
  click("Ödemeyi kaydet");
  await screen.findByText("İşlem yapılamadı. Yeniden deneyin.");
  type(/Gün/, "1500-01-01");
  click("Ödemeyi kaydet");
  await waitFor(() => {
    expect(world.lastInput("personnel.payment.record")).toMatchObject({
      date: "1500-01-01",
    });
  });
  expect(await violationsInBothThemes()).toEqual([]);
});

test("a till that is short asks: Düzelt leads back to the amount, yes writes it", async () => {
  const world = screenWorld();
  const ali = hire(world, "Ali");
  world.money.state.holds = tl(100);
  for (const [Dialog, submit, channel] of [
    [StaffPaymentDialog, "Ödemeyi kaydet", "personnel.payment.record"],
    [StaffExpenseDialog, /asrafı kaydet/, "personnel.expense.record"],
    [StaffRentDialog, "Kirayı kaydet", "personnel.rent.receive"],
  ] as const) {
    const onSaved = vi.fn();
    const shown = mount(
      world,
      <Dialog staffId={ali} onClose={vi.fn()} onSaved={onSaved} />
    );
    type(/Tutar/, "500,00");
    click(submit);
    await screen.findByText("Kasada o kadar para yok.");
    fireEvent.click(await screen.findByRole("button", { name: "Düzelt" }));
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText(/Tutar/));
    });
    expect(screen.queryByText("Kasada o kadar para yok.")).toBeNull();
    expect(onSaved).not.toHaveBeenCalled();
    click(submit);
    fireEvent.click(
      await screen.findByRole("button", { name: "Evet, yine de" })
    );
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledTimes(1);
    });
    expect(world.lastInput(channel)).toMatchObject({
      amount: tl(500),
      accept: ["shortBalance"],
    });
    shown.unmount();
  }
});

test("a suggestion that fails after a newer one was asked changes nothing", async () => {
  const world = screenWorld();
  const ali = hire(world, "Ali");
  const rejects: (() => void)[] = [];
  const call = <T,>(channel: string, input?: unknown): Promise<T> =>
    channel === "personnel.person" && rejects.length === 0
      ? new Promise<T>((_resolve, reject) => {
          rejects.push(() => {
            reject(new Error("late"));
          });
        })
      : world.bridge<T>(channel, input);
  mount(
    world,
    <StaffPaymentDialog staffId={ali} onClose={vi.fn()} onSaved={vi.fn()} />,
    { call }
  );
  press("Maaş ödemesi");
  type(/Gün/, "2026-11-30");
  await screen.findByText("Kalan alacak 30.000,00 TL.");
  rejects[0]?.();
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
  expect(screen.getByText("Kalan alacak 30.000,00 TL.")).toBeTruthy();
});

test("without a clock of the program's the day is the system's", () => {
  const world = screenWorld();
  render(
    <StaffProvider call={world.bridge}>
      <StaffPaymentDialog staffId="x" onClose={vi.fn()} onSaved={vi.fn()} />
    </StaffProvider>
  );
  expect(screen.getByLabelText(/Gün/)).toHaveProperty(
    "value",
    expect.stringMatching(/^20\d\d-\d\d-\d\d$/)
  );
});

test("someone in debt: the payment says it, the rent dialog offers it", async () => {
  const world = screenWorld();
  const ali = hire(world, "Ali", 0);
  world.account.adjust({
    staffId: ali,
    month: "2026-12",
    amount: -tl(700),
    description: "Devir",
  });
  const payment = mount(
    world,
    <StaffPaymentDialog staffId={ali} onClose={vi.fn()} onSaved={vi.fn()} />
  );
  press("Maaş ödemesi");
  await screen.findByText("Personelin borcu 700,00 TL.");
  expect(screen.getByLabelText(/Tutar/)).toHaveProperty("value", "");
  payment.unmount();
  const onSaved = vi.fn();
  mount(
    world,
    <StaffRentDialog staffId={ali} onClose={vi.fn()} onSaved={onSaved} />
  );
  await waitFor(() => {
    expect(screen.getByLabelText(/Tutar/)).toHaveProperty("value", "700,00");
  });
  type(/Gün/, "");
  click("Kirayı kaydet");
  await screen.findByText("Günü seçin.");
  type(/Gün/, "2026-12-14");
  expect(await violationsInBothThemes()).toEqual([]);
  click("Kirayı kaydet");
  await waitFor(() => {
    expect(onSaved).toHaveBeenCalledTimes(1);
  });
  expect(world.account.person(ali).figures.remaining).toBe(0);
});

const amountField = (): string =>
  screen.getByLabelText<HTMLInputElement>(/Tutar/).value;

test("a payment's suggestion goes with its person, day and kind; a typed amount stays", async () => {
  const world = screenWorld();
  hire(world, "Ali Alacaklı");
  hire(world, "Veli Yok", 0);
  mount(world, <StaffPaymentDialog onClose={vi.fn()} onSaved={vi.fn()} />);
  press("Maaş ödemesi");
  await choose(/^Personel/, "Ali Alacaklı");
  await waitFor(() => {
    expect(amountField()).toBe("60.000,00");
  });
  // Another person who is owed nothing: the first one's amount is not paid to them.
  await choose(/^Personel/, "Veli Yok");
  expect(amountField()).toBe("");
  await screen.findByText("Kalan alacak 0,00 TL.");
  expect(amountField()).toBe("");
  click("Ödemeyi kaydet");
  await screen.findByText("Tutarı yazın.");
  expect(world.lastInput("personnel.payment.record")).toBeUndefined();
  // One whose account cannot be read: nothing is suggested.
  await choose(/^Personel/, "Ali Alacaklı");
  await waitFor(() => {
    expect(amountField()).toBe("60.000,00");
  });
  world.fail("personnel.person");
  await choose(/^Personel/, "Veli Yok");
  await waitFor(() => {
    expect(screen.queryByText(/Kalan alacak/)).toBeNull();
  });
  expect(amountField()).toBe("");
  // An advance is not a salary: neither the shown suggestion nor a late answer fills it.
  await choose(/^Personel/, "Ali Alacaklı");
  await waitFor(() => {
    expect(amountField()).toBe("60.000,00");
  });
  press("Avans / ara ödeme");
  expect(amountField()).toBe("");
  press("Maaş ödemesi");
  press("Avans / ara ödeme");
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
  expect(amountField()).toBe("");
  // What was typed is the user's own.
  type(/Tutar/, "500,00");
  press("Maaş ödemesi");
  await screen.findByText("Kalan alacak 60.000,00 TL.");
  expect(amountField()).toBe("500,00");
  await choose(/^Personel/, "Veli Yok");
  await screen.findByText("Kalan alacak 0,00 TL.");
  expect(amountField()).toBe("500,00");
  // Emptied, it follows the next choice again.
  type(/Tutar/, "");
  expect(amountField()).toBe("");
  await choose(/^Personel/, "Ali Alacaklı");
  await waitFor(() => {
    expect(amountField()).toBe("60.000,00");
  });
});

test("a rent's suggestion goes with its person and its day", async () => {
  const world = screenWorld();
  const ali = hire(world, "Ali Borçlu", 0);
  hire(world, "Veli Yok", 0);
  world.account.adjust({
    staffId: ali,
    month: "2026-12",
    amount: -tl(700),
    description: "Devir",
  });
  mount(world, <StaffRentDialog onClose={vi.fn()} onSaved={vi.fn()} />);
  await choose(/^Personel/, "Ali Borçlu");
  await waitFor(() => {
    expect(amountField()).toBe("700,00");
  });
  await choose(/^Personel/, "Veli Yok");
  expect(amountField()).toBe("");
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
  expect(amountField()).toBe("");
  await choose(/^Personel/, "Ali Borçlu");
  await waitFor(() => {
    expect(amountField()).toBe("700,00");
  });
  // Nothing was owed at the end of November yet.
  type(/Gün/, "2026-11-30");
  await waitFor(() => {
    expect(world.lastInput("personnel.person")).toEqual({
      staff: ali,
      month: "2026-11",
    });
  });
  expect(amountField()).toBe("");
});

test("a rent dialog without a person or an amount", async () => {
  const world = screenWorld();
  mount(world, <StaffRentDialog onClose={vi.fn()} onSaved={vi.fn()} />);
  click("Kirayı kaydet");
  await screen.findByText("Kirayı ödeyen kişiyi seçin.");
  expect(screen.getByText("Tutarı yazın.")).toBeTruthy();
});

test("an expense: its type follows who paid until it is chosen", async () => {
  const world = screenWorld();
  const ali = hire(world, "Ali");
  const onSaved = vi.fn();
  const dialog = (
    <StaffExpenseDialog staffId={ali} onClose={vi.fn()} onSaved={onSaved} />
  );
  const first = mount(world, dialog);
  type(/Tutar/, "250,00");
  type(/Gün/, "");
  click("Masrafı kaydet");
  await screen.findByText("Günü seçin.");
  type(/Gün/, "2026-12-14");
  press("Havale");
  expect(await violationsInBothThemes()).toEqual([]);
  click("Masrafı kaydet");
  await screen.findByText("250,00 TL masraf yazıldı; kalan alacak değişmedi.");
  expect(world.lastInput("personnel.expense.record")).toEqual({
    staff: ali,
    paidBy: "business",
    expenseType: "meal",
    amount: tl(250),
    date: "2026-12-14",
    method: "transfer",
  });
  first.unmount();
  mount(world, dialog);
  press("Personel kendi cebinden");
  // Pressing the chosen one again keeps it.
  press("Personel kendi cebinden");
  expect(screen.queryByRole("radio", { name: "Nakit" })).toBeNull();
  type(/Tutar/, "40,00");
  type(/Açıklama/, " Conta ");
  click("Masrafı kaydet");
  await screen.findByText("40,00 TL kalan alacağa eklendi.");
  expect(world.lastInput("personnel.expense.record")).toMatchObject({
    paidBy: "staff",
    expenseType: "job",
    description: "Conta",
  });
  await choose(/Masraf türü/, "Yol");
  press("İşletme");
  click("Masrafı kaydet");
  await waitFor(() => {
    expect(world.lastInput("personnel.expense.record")).toMatchObject({
      expenseType: "travel",
    });
  });
});

test("a correction takes an amount below zero and its reason", async () => {
  const world = screenWorld();
  const ali = hire(world, "Ali");
  const onSaved = vi.fn();
  mount(
    world,
    <StaffAdjustDialog staffId={ali} onClose={vi.fn()} onSaved={onSaved} />
  );
  click("Düzeltmeyi kaydet");
  await screen.findByText("Tutarı yazın; eksi tutar kalan alacaktan düşer.");
  expect(screen.getByText("Düzeltmenin nedenini yazın.")).toBeTruthy();
  type(/Tutar/, "-2.500,00");
  type(/Açıklama/, "Kıst maaş");
  await choose(/^Ay/, "Kasım 2026");
  expect(await violationsInBothThemes()).toEqual([]);
  click("Düzeltmeyi kaydet");
  await waitFor(() => {
    expect(onSaved).toHaveBeenCalledTimes(1);
  });
  expect(world.lastInput("personnel.adjust")).toEqual({
    staff: ali,
    month: "2026-11",
    amount: -tl(2_500),
    description: "Kıst maaş",
  });
});

test("a page that asks for a month gets its days, and is told the month they are", async () => {
  const world = screenWorld();
  const ali = hire(world, "Ali Yılmaz");
  const today = "2026-12-15";
  const thisMonth = "2026-12";
  const Months = () => {
    const { month, setMonth, setRange } = useStaffAccount(ali);
    const days = (from: string | null, to: string | null) => (
      <button type="button" onClick={() => setRange({ from, to })}>
        {`${from ?? ""}/${to ?? ""}`}
      </button>
    );
    return (
      <>
        <output aria-label="Ay">{month ?? "ay değil"}</output>
        <button type="button" onClick={() => setMonth("2026-11")}>
          Kasım
        </button>
        <button type="button" onClick={() => setMonth(null)}>
          Hepsi
        </button>
        {days(`${thisMonth}-01`, today)}
        {days("2026-11-01", today)}
        {days("2026-11-01", "2026-11-10")}
        {days("2026-11-02", "2026-11-30")}
        {days("2026-11-01", null)}
      </>
    );
  };
  mount(world, <Months />);
  const shown = async (
    name: string,
    month: string,
    ledger: { from: string | null; to: string | null }
  ): Promise<void> => {
    fireEvent.click(screen.getByRole("button", { name }));
    await waitFor(() => {
      expect(world.lastInput("personnel.ledger")).toEqual({
        staff: ali,
        ...ledger,
      });
    });
    expect(screen.getByLabelText("Ay").textContent).toBe(month);
  };
  await shown("Kasım", "2026-11", { from: "2026-11-01", to: "2026-11-30" });
  await shown("Hepsi", "ay değil", { from: null, to: null });
  for (const [from, to, month] of [
    [`${thisMonth}-01`, today, thisMonth],
    ["2026-11-01", today, "ay değil"],
    ["2026-11-01", "2026-11-10", "ay değil"],
    ["2026-11-02", "2026-11-30", "ay değil"],
    ["2026-11-01", null, "ay değil"],
  ] as const)
    await shown(`${from}/${to ?? ""}`, month, { from, to });
});

test("outside a StaffProvider a screen says what is missing", () => {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
  expect(() =>
    render(<StaffRentDialog onClose={vi.fn()} onSaved={vi.fn()} />)
  ).toThrow("The staff screens must be inside a StaffProvider");
  quiet.mockRestore();
});
