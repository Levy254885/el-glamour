// Conversion between plain JavaScript values and Firestore REST "typed values", plus FieldValue sentinels.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Value = Record<string, any>;

export class FieldValue {
  private constructor(readonly kind: 'increment' | 'union' | 'remove' | 'delete' | 'serverTimestamp', readonly args: unknown[] = []) {}
  static increment(n: number) { return new FieldValue('increment', [n]); }
  static arrayUnion(...items: unknown[]) { return new FieldValue('union', items); }
  static arrayRemove(...items: unknown[]) { return new FieldValue('remove', items); }
  static delete() { return new FieldValue('delete'); }
  static serverTimestamp() { return new FieldValue('serverTimestamp'); }
}

export function encode(v: unknown): Value {
  if (v === null || v === undefined) return { nullValue: null };
  if (v instanceof FieldValue) throw new Error('FieldValue cannot be used inside an array');
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isSafeInteger(v) ? { integerValue: String(v) } : { doubleValue: Number.isFinite(v) ? v : String(v) };
  if (typeof v === 'string') return { stringValue: v };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  return { mapValue: { fields: encodeFields(v as Record<string, unknown>) } };
}
export const encodeFields = (o: Record<string, unknown>): Record<string, Value> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, encode(v)]));

export function decode(v: Value): any {
  if ('nullValue' in v) return null;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return new Date(v.timestampValue);
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(decode);
  if ('mapValue' in v) return decodeFields(v.mapValue.fields);
  return v.booleanValue ?? v.stringValue ?? v.referenceValue ?? v.bytesValue ?? v.geoPointValue;
}
export const decodeFields = (f: Record<string, Value> = {}): Record<string, any> =>
  Object.fromEntries(Object.entries(f).map(([k, v]) => [k, decode(v)]));

export const fieldPath = (segments: string[]) =>
  segments.map((s) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(s) ? s : '`' + s.replace(/\\/g, '\\\\').replace(/`/g, '\\`') + '`')).join('.');

/** Builds one REST write. 'set' replaces the document, 'merge' deep-merges, 'update' replaces the named (dot-path) fields of an existing document. */
export function buildWrite(name: string, data: Record<string, unknown>, mode: 'set' | 'merge' | 'update' | 'create') {
  const fields: Record<string, unknown> = {}; const mask: string[] = []; const transforms: Value[] = [];
  const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) && !(v instanceof FieldValue);
  const walk = (obj: Record<string, unknown>, out: Record<string, any>, path: string[]) => {
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined) continue;
      const segs = mode === 'update' && !path.length ? k.split('.') : [k];
      const full = [...path, ...segs]; const p = fieldPath(full);
      let target = out; segs.slice(0, -1).forEach((s) => { target = target[s] ??= {}; });
      const leaf = segs[segs.length - 1];
      if (v instanceof FieldValue) {
        if (v.kind === 'delete') mask.push(p);
        else if (v.kind === 'increment') transforms.push({ fieldPath: p, increment: encode(v.args[0]) });
        else if (v.kind === 'serverTimestamp') transforms.push({ fieldPath: p, setToServerValue: 'REQUEST_TIME' });
        else transforms.push({ fieldPath: p, [v.kind === 'union' ? 'appendMissingElements' : 'removeAllFromArray']: { values: v.args.map(encode) } });
      } else if (isMap(v) && Object.keys(v).length && mode !== 'update') {
        walk(v, (target[leaf] = {}), full);
      } else {
        target[leaf] = v; mask.push(p);
      }
    }
  };
  walk(data, fields, []);
  return {
    update: { name, fields: encodeFields(fields) },
    // An empty mask must still be sent for merge/update, otherwise Firestore replaces the whole document.
    ...(mode === 'merge' || mode === 'update' ? { updateMask: { fieldPaths: mask } } : {}),
    ...(transforms.length ? { updateTransforms: transforms } : {}),
    ...(mode === 'update' ? { currentDocument: { exists: true } } : mode === 'create' ? { currentDocument: { exists: false } } : {}),
  };
}
