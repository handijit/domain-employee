import { newId } from "@handijitcom/data";

// In-memory stand-ins for the service's optional ports, for a program's own tests: the
// documents of `domain-attachment` (only what the validity reads) and the users of `access`.

/** A document as the stand-in keeps it. */
type MemoryDocument = {
  id: string;
  expiresOn: string | null;
  deletedAt: string | null;
};

/** The documents port over a list kept in memory. */
type MemoryDocuments = {
  /** The port's read (`EmployeeServiceOptions.documents`). */
  getDocument: (id: string) => MemoryDocument | null;
  /** Adds a document with its expiry day (or none); answers its id. */
  add: (expiresOn?: string | null) => string;
  /** Changes a document's expiry day. */
  expire: (id: string, expiresOn: string | null) => void;
  /** Moves a document to the bin, as a user removing it does. */
  remove: (id: string) => void;
};

/** A stand-in for `domain-attachment`'s documents. */
const createMemoryDocuments = (): MemoryDocuments => {
  const documents = new Map<string, MemoryDocument>();
  const need = (id: string): MemoryDocument => {
    const document = documents.get(id);
    if (document === undefined)
      throw new TypeError(`createMemoryDocuments: no document ${id}`);
    return document;
  };
  return {
    getDocument: (id) => {
      const document = documents.get(id);
      return document === undefined ? null : { ...document };
    },
    add: (expiresOn = null) => {
      const id = newId();
      documents.set(id, { id, expiresOn, deletedAt: null });
      return id;
    },
    expire: (id, expiresOn) => {
      need(id).expiresOn = expiresOn;
    },
    remove: (id) => {
      need(id).deletedAt = new Date(0).toISOString();
    },
  };
};

/** The users port over a list kept in memory. */
type MemoryUsers = {
  /** The port's read (`EmployeeServiceOptions.users`). */
  get: (id: string) => { id: string } | null;
  /** Adds a user; answers its id. */
  add: () => string;
};

/** A stand-in for `access`'s users. */
const createMemoryUsers = (): MemoryUsers => {
  const users = new Set<string>();
  return {
    get: (id) => (users.has(id) ? { id } : null),
    add: () => {
      const id = newId();
      users.add(id);
      return id;
    },
  };
};

export { createMemoryDocuments, createMemoryUsers };
export type { MemoryDocument, MemoryDocuments, MemoryUsers };
