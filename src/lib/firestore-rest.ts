// The subset of the firebase-admin Firestore API this app uses, implemented on the Firestore REST API.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { accessToken, googlePost, projectId } from './google-auth';
import { buildWrite, decodeFields, encode, type Value } from './firestore-values';

type Data = Record<string, any>;
type Write = Record<string, any>;
const HOST = 'https://firestore.googleapis.com/v1';
const root = () => `projects/${projectId()}/databases/(default)/documents`;
const OPS = { '==': 'EQUAL', '!=': 'NOT_EQUAL', '<': 'LESS_THAN', '<=': 'LESS_THAN_OR_EQUAL', '>': 'GREATER_THAN', '>=': 'GREATER_THAN_OR_EQUAL', in: 'IN', 'array-contains': 'ARRAY_CONTAINS' } as const;

class FirestoreError extends Error { constructor(readonly status: number, message: string) { super(`Firestore request failed (${status}): ${message}`); } }
async function rpc(method: string, body: unknown): Promise<any> {
  const res = await googlePost(`${HOST}/${root()}:${method}`, body);
  if (!res.ok) throw new FirestoreError(res.status, await res.text());
  return res.json();
}

function autoId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => chars[b % chars.length]).join('');
}

export class DocumentSnapshot {
  constructor(readonly ref: DocumentReference, private readonly doc: { fields?: Record<string, Value> } | null) {}
  get id() { return this.ref.id; }
  get exists() { return this.doc !== null; }
  data(): Data | undefined { return this.doc ? decodeFields(this.doc.fields) : undefined; }
}
export class QueryDocumentSnapshot extends DocumentSnapshot {
  data(): Data { return super.data()!; }
}

export class DocumentReference {
  constructor(readonly collectionId: string, readonly id: string) {
    if (!id || id.includes('/')) throw new Error(`Invalid document id: "${id}"`);
  }
  get name() { return `${root()}/${this.collectionId}/${this.id}`; }
  async get(transaction?: string): Promise<DocumentSnapshot> {
    const path = `${root()}/${encodeURIComponent(this.collectionId)}/${encodeURIComponent(this.id)}`;
    const res = await fetch(`${HOST}/${path}${transaction ? `?transaction=${encodeURIComponent(transaction)}` : ''}`, { cache: 'no-store', headers: { Authorization: `Bearer ${await accessToken()}` } });
    if (res.status === 404) return new DocumentSnapshot(this, null);
    if (!res.ok) throw new FirestoreError(res.status, await res.text());
    return new DocumentSnapshot(this, (await res.json()) as { fields?: Record<string, Value> });
  }
  async set(data: object, options?: { merge?: boolean }) { await rpc('commit', { writes: [buildWrite(this.name, data as Data, options?.merge ? 'merge' : 'set')] }); }
  async update(data: object) { await rpc('commit', { writes: [buildWrite(this.name, data as Data, 'update')] }); }
  async delete() { await rpc('commit', { writes: [{ delete: this.name }] }); }
}

export class Query {
  constructor(readonly collectionId: string, private readonly filters: object[] = [], private readonly orders: object[] = [], private readonly max?: number) {}
  where(field: string, op: keyof typeof OPS, value: unknown) {
    return new Query(this.collectionId, [...this.filters, { fieldFilter: { field: { fieldPath: field }, op: OPS[op], value: encode(value) } }], this.orders, this.max);
  }
  orderBy(field: string, direction: 'asc' | 'desc' = 'asc') {
    return new Query(this.collectionId, this.filters, [...this.orders, { field: { fieldPath: field }, direction: direction === 'desc' ? 'DESCENDING' : 'ASCENDING' }], this.max);
  }
  limit(n: number) { return new Query(this.collectionId, this.filters, this.orders, n); }
  async get() {
    const where = this.filters.length > 1 ? { compositeFilter: { op: 'AND', filters: this.filters } } : this.filters[0];
    const rows = (await rpc('runQuery', { structuredQuery: { from: [{ collectionId: this.collectionId }], ...(where ? { where } : {}), ...(this.orders.length ? { orderBy: this.orders } : {}), ...(this.max !== undefined ? { limit: this.max } : {}) } })) as Array<{ document?: { name: string; fields?: Record<string, Value> } }>;
    const docs = rows.flatMap((r) => (r.document ? [new QueryDocumentSnapshot(new DocumentReference(this.collectionId, r.document.name.split('/').pop()!), r.document)] : []));
    return { docs, size: docs.length, empty: docs.length === 0 };
  }
}

export class CollectionReference extends Query {
  doc(id: string = autoId()) { return new DocumentReference(this.collectionId, id); }
  async add(data: object) { const ref = this.doc(); await rpc('commit', { writes: [buildWrite(ref.name, data as Data, 'create')] }); return ref; }
}

export class WriteBatch {
  protected writes: Write[] = [];
  set(ref: DocumentReference, data: object, options?: { merge?: boolean }) { this.writes.push(buildWrite(ref.name, data as Data, options?.merge ? 'merge' : 'set')); return this; }
  update(ref: DocumentReference, data: object) { this.writes.push(buildWrite(ref.name, data as Data, 'update')); return this; }
  delete(ref: DocumentReference) { this.writes.push({ delete: ref.name }); return this; }
  async commit() { if (this.writes.length) await rpc('commit', { writes: this.writes }); }
}

export class Transaction extends WriteBatch {
  constructor(private readonly token: string) { super(); }
  get(ref: DocumentReference) { return ref.get(this.token); }
  async finish() { await rpc('commit', { writes: this.writes, transaction: this.token }); }
}

export class Firestore {
  collection(id: string) { return new CollectionReference(id); }
  batch() { return new WriteBatch(); }
  async getAll(...refs: DocumentReference[]) {
    if (!refs.length) return [];
    const rows = (await rpc('batchGet', { documents: refs.map((r) => r.name) })) as Array<{ found?: { name: string; fields?: Record<string, Value> } }>;
    const found = new Map(rows.flatMap((r) => (r.found ? [[r.found.name, r.found] as const] : [])));
    return refs.map((r) => new DocumentSnapshot(r, found.get(r.name) ?? null));
  }
  /** Retries when another writer got there first (ABORTED / HTTP 409). */
  async runTransaction<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
    let previous: string | undefined;
    for (let attempt = 1; ; attempt++) {
      const { transaction } = await rpc('beginTransaction', { options: { readWrite: previous ? { retryTransaction: previous } : {} } });
      try {
        const tx = new Transaction(transaction);
        const result = await fn(tx);
        await tx.finish();
        return result;
      } catch (e) {
        await rpc('rollback', { transaction }).catch(() => {});
        if (!(e instanceof FirestoreError && e.status === 409) || attempt >= 5) throw e;
        previous = transaction;
        await new Promise((r) => setTimeout(r, attempt * 100 + Math.random() * 100));
      }
    }
  }
}
