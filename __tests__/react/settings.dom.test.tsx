import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { EmployeeError } from "../../lib/index";
import { StaffDialog, StaffSettings } from "../../lib/react";
import { violationsInBothThemes } from "../support/dom";
import { cells, click, mount, screenWorld, type } from "../support/screens";

test("an empty list, a new person in the plan, then the card changed", async () => {
  const world = screenWorld();
  mount(world, <StaffSettings />);
  await screen.findByText("Henüz personel yok. Ustalar takvimde seçilir.");
  click("Personel ekle");
  expect(screen.getByLabelText(/Görev/)).toHaveProperty("value", "Usta");
  click("Kaydet");
  await screen.findByText("Adını ve soyadını yazın.");
  type(/Ad soyad/, "Ali Yılmaz");
  type(/Telefon/, "0532 111 22 33");
  expect(await violationsInBothThemes()).toEqual([]);
  click("Kaydet");
  await waitFor(() => {
    expect(cells("Personel")).toEqual([
      ["Ali Yılmaz", "Usta", "0532 111 22 33", "Evet", "Çalışıyor"],
    ]);
  });
  await screen.findByText("Ali Yılmaz kaydedildi.");
  expect(world.lastInput("staff.employee:save")).toEqual({
    name: "Ali Yılmaz",
    title: "Usta",
    phone: "0532 111 22 33",
    active: true,
    is_planned: true,
  });

  // The note, which the dialog does not show, stays through its save.
  const [row] = world.records.list("staff.employee").rows;
  world.records.save("staff.employee", {
    id: row?.id,
    version: row?.version,
    note: "Sabahçı",
  });
  fireEvent.click(screen.getByRole("cell", { name: "Ali Yılmaz" }));
  click("Kaydet");
  // Someone else changed the card meanwhile: refused, nothing is written over.
  await waitFor(() => {
    expect(screen.getByTestId("staff-dialog").textContent).toMatch(/değiş/);
  });
  click("Vazgeç");
  expect(screen.queryByTestId("staff-dialog")).toBeNull();
});

test("a person who is not in the plan is put there or leaves", async () => {
  const world = screenWorld();
  world.records.save("staff.employee", { name: "Veli", note: "Sabahçı" });
  mount(world, <StaffSettings />);
  fireEvent.click(await screen.findByRole("cell", { name: "Veli" }));
  expect(cells("Personel")).toEqual([["Veli", "–", "–", "Hayır", "Çalışıyor"]]);
  fireEvent.click(screen.getByRole("checkbox", { name: "Çalışıyor" }));
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Takvimde usta olarak planlanır" })
  );
  type(/Görev/, " ");
  click("Kaydet");
  await waitFor(() => {
    expect(cells("Personel")).toEqual([["Veli", "–", "–", "Evet", "Ayrıldı"]]);
  });
  expect(world.records.list("staff.employee").rows[0]).toMatchObject({
    note: "Sabahçı",
    left_on: "2026-12-15",
  });
});

test("a program without a plan, its own words, and a list that fails", async () => {
  const world = screenWorld();
  world.fail("staff.employee:list");
  const view = mount(world, <StaffSettings />, {
    hasPlanning: false,
    person: "Eğitmen",
    texts: { settings: { add: "Eğitmen ekle" } },
  });
  await screen.findByText("İşlem yapılamadı. Yeniden deneyin.");
  click("Eğitmen ekle");
  expect(screen.getByLabelText(/Görev/)).toHaveProperty("value", "Eğitmen");
  expect(screen.queryByRole("checkbox")).toBeNull();
  click("Vazgeç");
  view.unmount();
  mount(world, <StaffSettings />, { hasPlanning: false });
  await screen.findByText("Henüz personel yok.");
  expect(screen.queryByText("Takvimde")).toBeNull();
});

test("a phone it cannot format is shown as it is; closing a dirty form asks first", async () => {
  const world = screenWorld();
  const onClose = vi.fn();
  mount(
    world,
    <StaffDialog
      row={{
        id: "x",
        version: 1,
        name: "Ali",
        title: null,
        phone: "dahili 12",
        active: false,
        is_planned: true,
      }}
      onClose={onClose}
      onSaved={vi.fn()}
    />
  );
  expect(screen.getByLabelText(/Telefon/)).toHaveProperty("value", "dahili 12");
  expect(screen.getAllByRole("checkbox")).toHaveLength(1);
  type(/Ad soyad/, "Veli");
  click("Vazgeç");
  expect(onClose).not.toHaveBeenCalled();
  await screen.findByTestId("ui-form-discard");
});

test("a refusal stands under its field, one of another field over the buttons", async () => {
  const world = screenWorld();
  const onSaved = vi.fn();
  mount(world, <StaffDialog onClose={vi.fn()} onSaved={onSaved} />);
  type(/Ad soyad/, "Ali");
  type(/Telefon/, "12");
  click("Kaydet");
  await waitFor(() => {
    expect(screen.getByLabelText(/Telefon/).getAttribute("aria-invalid")).toBe(
      "true"
    );
  });
  type(/Telefon/, "");
  world.fail(
    "staff.employee:save",
    new EmployeeError("Yaka numarası kullanılıyor.", "CONFLICT", {
      fields: [{ field: "code", message: "Yaka numarası kullanılıyor." }],
    })
  );
  click("Kaydet");
  await screen.findByText("Yaka numarası kullanılıyor.");
  expect(onSaved).not.toHaveBeenCalled();
});

test("an answer that comes after the screen closed is dropped", async () => {
  const world = screenWorld();
  for (const fails of [false, true]) {
    if (fails) world.fail("staff.employee:list");
    const view = mount(world, <StaffSettings />);
    view.unmount();
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  }
  expect(world.calls).toHaveLength(2);
});
