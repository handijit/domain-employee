import { describe, expect, test } from "vitest";

import { createMemoryDocuments, createMemoryUsers } from "../../lib/testing";

describe("memory ports", () => {
  test("documents: add, expire, remove, unknown", () => {
    const documents = createMemoryDocuments();
    const id = documents.add();
    expect(documents.getDocument(id)).toEqual({
      id,
      expiresOn: null,
      deletedAt: null,
    });
    documents.expire(id, "2027-01-01");
    documents.remove(id);
    expect(documents.getDocument(id)).toMatchObject({
      expiresOn: "2027-01-01",
      deletedAt: "1970-01-01T00:00:00.000Z",
    });
    expect(documents.getDocument("x")).toBeNull();
    expect(() => documents.expire("x", null)).toThrow(TypeError);
    expect(() => documents.remove("x")).toThrow(TypeError);
  });

  test("users: add and get", () => {
    const users = createMemoryUsers();
    const id = users.add();
    expect(users.get(id)).toEqual({ id });
    expect(users.get("x")).toBeNull();
  });
});
