import { buildEnvelope, encodeEnvelopeText, revisionDigest, utf8 } from '../domain/canonical';
import { EnvelopeSchema, MAX_ENVELOPE_BYTES, type Envelope, type Revision } from '../domain/schema';

export type EncodeResult = { ok: true; text: string; bytes: number; envelope: Envelope } | { ok: false; error: string; bytes: number };

/** Build the canonical envelope text; reject (never truncate) when over the byte budget. */
export async function encodeRevision(r: Revision): Promise<EncodeResult> {
  const envelope = await buildEnvelope(r);
  const text = encodeEnvelopeText(envelope);
  const bytes = utf8(text).length;
  if (bytes > MAX_ENVELOPE_BYTES)
    return { ok: false, bytes, error: `Handover is ${bytes} bytes; the QR limit is ${MAX_ENVELOPE_BYTES}. Shorten the description or location and try again.` };
  return { ok: true, text, bytes, envelope };
}

export type DecodeResult = { ok: true; envelope: Envelope } | { ok: false; error: string };

/** Parse untrusted QR text: size bound before parsing, strict schema, then digest verification. */
export async function decodeEnvelope(raw: string): Promise<DecodeResult> {
  if (typeof raw !== 'string' || raw.length === 0) return { ok: false, error: 'QR code is empty.' };
  // String length in UTF-16 units is <= UTF-8 byte length, so check cheaply first.
  if (raw.length > MAX_ENVELOPE_BYTES || utf8(raw).length > MAX_ENVELOPE_BYTES)
    return { ok: false, error: `QR payload exceeds ${MAX_ENVELOPE_BYTES} bytes; not a Lantern handover.` };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'QR does not contain a Lantern handover (not JSON).' };
  }
  if (json && typeof json === 'object' && 'type' in json && (json as { type: unknown }).type === 'lantern.handoff' && 'v' in json && (json as { v: unknown }).v !== 1)
    return { ok: false, error: `Unsupported handover version ${String((json as { v: unknown }).v)}. Update Lantern Handoff.` };
  const parsed = EnvelopeSchema.safeParse(json);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { ok: false, error: `Invalid handover: ${i.path.join('.') || 'envelope'} — ${i.message}.` };
  }
  const digest = await revisionDigest(parsed.data.revision);
  if (digest !== parsed.data.digest) return { ok: false, error: 'Digest mismatch: the QR content is corrupted or was altered. Ask the sender to show it again.' };
  return { ok: true, envelope: { ...parsed.data, revision: { ...parsed.data.revision, parentIds: [...parsed.data.revision.parentIds].sort() } } };
}
