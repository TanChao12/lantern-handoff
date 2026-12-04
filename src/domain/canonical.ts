import type { Envelope, Revision } from './schema';

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

/** Deterministic JSON: object keys sorted recursively (code-unit order), arrays preserved. */
export function canonicalStringify(value: unknown): string {
  return JSON.stringify(sortKeys(value as Json));
}

function sortKeys(v: Json): Json {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') {
    const out: { [k: string]: Json } = {};
    for (const k of Object.keys(v).sort()) {
      const child = (v as Record<string, Json>)[k];
      if (child !== undefined) out[k] = sortKeys(child);
    }
    return out;
  }
  return v;
}

/** Parent IDs are a set: normalize by sorting so equal graphs give equal bytes. */
export function normalizeRevision(r: Revision): Revision {
  return { ...r, parentIds: [...r.parentIds].sort() };
}

export const utf8 = (s: string) => new TextEncoder().encode(s);

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function revisionDigest(r: Revision): Promise<string> {
  return sha256Hex(utf8(canonicalStringify(normalizeRevision(r))));
}

export async function buildEnvelope(r: Revision): Promise<Envelope> {
  const revision = normalizeRevision(r);
  return { type: 'lantern.handoff', v: 1, revision, digest: await revisionDigest(revision) };
}

export function encodeEnvelopeText(e: Envelope): string {
  return canonicalStringify(e);
}
