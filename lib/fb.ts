/**
 * Firestore عبر REST بمفتاح الويب العام — كل العمليات من المتصفح مباشرة.
 * مفيش أي مفاتيح سرية. القواعد المفتوحة (test mode) للتجربة فقط ولازم تتقفل قبل الاستخدام الحقيقي.
 */
export const FB_PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '';
export const FB_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '';

type FSValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null };

type FSDoc = { name?: string; fields?: Record<string, FSValue> };

const base = () =>
  `https://firestore.googleapis.com/v1/projects/${FB_PROJECT}/databases/(default)/documents`;

function enc(v: unknown): FSValue {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  return { stringValue: String(v) };
}

function dec(v: FSValue | undefined): any {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  return null;
}

function toFields(obj: Record<string, unknown>): Record<string, FSValue> {
  const out: Record<string, FSValue> = {};
  for (const [k, v] of Object.entries(obj)) out[k] = enc(v);
  return out;
}

function fromDoc(d: FSDoc): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(d.fields || {})) out[k] = dec(v);
  return out;
}

function docId(d: FSDoc): string {
  const n = d.name || '';
  return n.slice(n.lastIndexOf('/') + 1);
}

async function req(path: string, init?: RequestInit): Promise<any> {
  const url = `${base()}${path}${path.includes('?') ? '&' : '?'}key=${FB_KEY}`;
  const res = await fetch(url, { ...init, cache: 'no-store' });
  const text = await res.text();
  const json = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`firestore_${res.status}: ${text.slice(0, 240)}`);
  return json;
}

export async function fsGet(collectionId: string, id: string): Promise<Record<string, any> | null> {
  try {
    return fromDoc(await req(`/${collectionId}/${encodeURIComponent(id)}`));
  } catch (err: any) {
    if (String(err?.message || '').includes('404')) return null;
    throw err;
  }
}

export async function fsSet(collectionId: string, id: string, data: Record<string, unknown>) {
  await req(`/${collectionId}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: toFields(data) }),
  });
}

export async function fsDelete(collectionId: string, id: string) {
  await req(`/${collectionId}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export const fsEq = (field: string, value: string) => ({
  fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } },
});

export async function fsQuery(body: any): Promise<Record<string, any>[]> {
  const res = await req(':runQuery', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const rows: any[] = Array.isArray(res) ? res : [];
  return rows
    .filter((r) => r && r.document)
    .map((r) => ({ id: docId(r.document), ...fromDoc(r.document) }));
}
