import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { canonicalStringify, buildEnvelope, encodeEnvelopeText } from '../src/domain/canonical';
import { decodeEnvelope, encodeRevision } from '../src/transfer/codec';
import { MAX_ENVELOPE_BYTES, RevisionSchema } from '../src/domain/schema';
import { QR_OPTIONS } from '../src/transfer/qr';
import { arbSnapshot, rev, snap } from './fixtures';

const T = '7d1f6a3e-1c2b-4d5e-8f90-123456789abc';

describe('canonical serialization (R4)', () => {
  it('is independent of key insertion order (property)', () => {
    fc.assert(
      fc.property(fc.dictionary(fc.string(), fc.oneof(fc.integer(), fc.string(), fc.array(fc.integer()))), (obj) => {
        const reversed = Object.fromEntries(Object.entries(obj).reverse());
        expect(canonicalStringify(reversed)).toBe(canonicalStringify(obj));
      }),
    );
  });
  it('normalizes parent order so digests match', async () => {
    const a = rev(T, [crypto.randomUUID(), crypto.randomUUID()]);
    const b = { ...a, parentIds: [...a.parentIds].reverse() };
    expect((await buildEnvelope(a)).digest).toBe((await buildEnvelope(b)).digest);
  });
});

describe('envelope roundtrip & rejection (R4, R5)', () => {
  it('valid bounded payload roundtrips (property)', async () => {
    await fc.assert(
      fc.asyncProperty(arbSnapshot, async (s) => {
        const r = { ...rev(T), snapshot: s, author: s.operator };
        const enc = await encodeRevision(r);
        if (!enc.ok) return; // over budget is a legitimate rejection
        const dec = await decodeEnvelope(enc.text);
        expect(dec.ok).toBe(true);
        if (dec.ok) expect(dec.envelope.revision).toEqual({ ...r, parentIds: [...r.parentIds].sort() });
      }),
      { numRuns: 60 },
    );
  });
  it('rejects digest mismatch', async () => {
    const enc = await encodeRevision(rev(T));
    if (!enc.ok) throw new Error('setup');
    const tampered = enc.text.replace('Stage B', 'Stage C');
    const d = await decodeEnvelope(tampered);
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.error).toMatch(/Digest mismatch/);
  });
  it('rejects malformed, oversize, wrong version, extra fields, bad ids, self-parent', async () => {
    const good = (await buildEnvelope(rev(T))) as unknown as Record<string, any>;
    const cases: unknown[] = [
      'not json',
      'x'.repeat(MAX_ENVELOPE_BYTES + 1),
      JSON.stringify({ ...good, v: 2 }),
      JSON.stringify({ ...good, type: 'other' }),
      JSON.stringify({ ...good, extra: 1 }),
      JSON.stringify({ ...good, revision: { ...good.revision, revisionId: 'nope' } }),
      JSON.stringify({ ...good, revision: { ...good.revision, parentIds: [good.revision.revisionId] } }),
      JSON.stringify({ ...good, revision: { ...good.revision, parentIds: [T.replace('7', '8'), T.replace('7', '9'), T.replace('7', 'a')] } }),
      JSON.stringify({ ...good, revision: { ...good.revision, snapshot: { ...good.revision.snapshot, priority: 'urgent' } } }),
      JSON.stringify({ ...good, revision: { ...good.revision, snapshot: { ...good.revision.snapshot, title: '' } } }),
      '',
    ];
    for (const c of cases) expect((await decodeEnvelope(c as string)).ok, String(c).slice(0, 60)).toBe(false);
  });
  it('GHSA-mrhx-c7xc-m3w5 regression: huge invalid arrays are rejected without exhausting memory', async () => {
    const good = (await buildEnvelope(rev(T))) as unknown as Record<string, any>;
    const huge = Array.from({ length: 200_000 }, () => 'not-a-uuid');
    // Layer 1: byte bound rejects before JSON.parse.
    const raw = JSON.stringify({ ...good, revision: { ...good.revision, parentIds: huge } });
    const d = await decodeEnvelope(raw);
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.error).toMatch(/exceeds 900 bytes/);
    // Layer 2: schema alone (patched Zod >= 4.6.6) fails fast and stays bounded.
    const t0 = Date.now();
    const r = RevisionSchema.safeParse({ ...good.revision, parentIds: huge });
    expect(r.success).toBe(false);
    expect(Date.now() - t0).toBeLessThan(5000);
  });
  it('rejects over-limit content at encode time without truncation', async () => {
    const r = { ...rev(T), snapshot: snap({ title: 'é'.repeat(80), description: '漢'.repeat(240), location: 'ü'.repeat(60) }) };
    const enc = await encodeRevision(r);
    expect(enc.ok).toBe(false);
    if (!enc.ok) expect(enc.bytes).toBeGreaterThan(MAX_ENVELOPE_BYTES);
  });
});

describe('real QR pixel decoding (R4/R5)', () => {
  const pngRoundtrip = async (text: string) => {
    const buf = await QRCode.toBuffer(text, { ...QR_OPTIONS, type: 'png' });
    const png = PNG.sync.read(buf);
    return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data ?? null;
  };
  it('decodes a typical handover from PNG pixels', async () => {
    const enc = await encodeRevision(rev(T, [crypto.randomUUID()]));
    if (!enc.ok) throw new Error('setup');
    expect(await pngRoundtrip(enc.text)).toBe(enc.text);
  });
  it('decodes a payload at the 900-byte limit', async () => {
    let desc = '';
    let text = '';
    for (let n = 0; n <= 240; n++) {
      const r = { ...rev(T, [crypto.randomUUID(), crypto.randomUUID()]), snapshot: snap({ description: 'x'.repeat(n), title: 'T'.repeat(80), location: 'L'.repeat(60), shift: 'S'.repeat(40) }) };
      const t = encodeEnvelopeText(await buildEnvelope(r));
      if (new TextEncoder().encode(t).length > MAX_ENVELOPE_BYTES) break;
      text = t;
      desc = 'x'.repeat(n);
    }
    expect(desc.length).toBeGreaterThan(0);
    expect(new TextEncoder().encode(text).length).toBeGreaterThan(MAX_ENVELOPE_BYTES - 5);
    expect(await pngRoundtrip(text)).toBe(text);
    expect((await decodeEnvelope(text)).ok).toBe(true);
  });
});
