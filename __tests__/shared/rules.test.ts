import { describe, expect, test } from "vitest";

import {
  addMonths,
  holdsSkill,
  isPlannable,
  staffLabel,
  validityOf,
} from "../../lib/index";

describe("addMonths", () => {
  test("keeps the day of the month and clamps it to the month's length", () => {
    expect(addMonths("2026-01-15", 60)).toBe("2031-01-15");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-12-31", 2)).toBe("2027-02-28");
    expect(addMonths("2026-11-30", 0)).toBe("2026-11-30");
    expect(addMonths("0999-12-01", 1)).toBe("1000-01-01");
  });
});

describe("validityOf", () => {
  const base = {
    validFrom: null,
    validUntil: null,
    documentRequired: false,
    documentId: null,
  };
  const status = (
    input: Partial<Parameters<typeof validityOf>[0]>,
    on = "2026-06-01",
    within = 30
  ) => validityOf({ ...base, ...input }, on, within);

  test("each status in its order of precedence", () => {
    expect(status({})).toEqual({
      status: "valid",
      validUntil: null,
      daysLeft: null,
    });
    expect(
      status({
        documentId: "d",
        document: { expiresOn: null, removed: true },
        documentRequired: true,
      }).status
    ).toBe("document_removed");
    expect(status({ documentRequired: true }).status).toBe("missing_document");
    expect(status({ validFrom: "2026-06-02" }).status).toBe("not_started");
    expect(status({ validUntil: "2026-05-31" })).toEqual({
      status: "expired",
      validUntil: "2026-05-31",
      daysLeft: -1,
    });
    expect(status({ validUntil: "2026-06-01" }).status).toBe("expiring");
    expect(status({ validUntil: "2026-07-01" }).status).toBe("expiring");
    expect(status({ validUntil: "2026-07-02" }).status).toBe("valid");
    expect(status({ validUntil: "2026-06-01" }, "2026-06-01", 0).status).toBe(
      "expiring"
    );
  });

  test("the document's expiry counts when earlier; a removed or unknown one does not", () => {
    expect(
      status({
        validUntil: "2027-01-01",
        documentId: "d",
        document: { expiresOn: "2026-06-10", removed: false },
      }).validUntil
    ).toBe("2026-06-10");
    expect(
      status({
        validUntil: "2026-06-05",
        documentId: "d",
        document: { expiresOn: "2026-06-10", removed: false },
      }).validUntil
    ).toBe("2026-06-05");
    expect(
      status({
        documentId: "d",
        document: { expiresOn: "2026-06-10", removed: false },
      }).validUntil
    ).toBe("2026-06-10");
    expect(
      status({
        validUntil: "2026-09-01",
        documentId: "d",
        document: { expiresOn: "2026-06-10", removed: true },
      })
    ).toMatchObject({ status: "document_removed", validUntil: "2026-09-01" });
    expect(status({ documentId: "d" }).status).toBe("valid");
  });
});

describe("small rules", () => {
  test("holdsSkill, staffLabel, isPlannable", () => {
    expect(
      [
        "valid",
        "expiring",
        "expired",
        "missing_document",
        "document_removed",
        "not_started",
      ].map((s) => holdsSkill(s as never))
    ).toEqual([true, true, false, false, false, false]);
    expect(staffLabel("Ali", "")).toBe("Ali");
    expect(staffLabel("Ali", "Usta")).toBe("Ali — Usta");
    expect(
      ["active", "suspended", "left"].map((s) => isPlannable(s as never))
    ).toEqual([true, false, false]);
  });
});
