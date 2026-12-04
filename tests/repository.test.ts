// Scope: Dexie over fake-indexeddb (Node). Real browser IndexedDB is covered by e2e/handover.spec.ts.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { LanternDB, Repository } from '../src/data/repository';
import { buildEnvelope } from '../src/domain/canonical';
import { deriveTaskState } from '../src/domain/revisionGraph';
import type { Revision } from '../src/domain/schema';
import { rev } from './fixtures';

let n = 0;
let repo: Repository;
beforeEach(() => {
  repo = new Repository(new LanternDB(`t-${n++}`));
});
const T = () => crypto.randomUUID();

describe('dedup & collision (R6)', () => {
  it('importing same envelope twice stores one revision', async () => {
    const e = await buildEnvelope(rev(T()));
    expect((await repo.importEnvelope(e)).kind).toBe('created');
    expect((await repo.importEnvelope(e)).kind).toBe('duplicate');
    expect(await repo.count()).toBe(1);
  });
  it('concurrent imports do not multiply records', async () => {
    const e = await buildEnvelope(rev(T()));
    const results = await Promise.all(Array.from({ length: 8 }, () => repo.importEnvelope(e)));
    expect(results.filter((r) => r.kind === 'created')).toHaveLength(1);
    expect(await repo.count()).toBe(1);
  });
  it('same ID with different content is a collision and does not overwrite', async () => {
    const r = rev(T());
    await repo.saveLocal(r);
    const evil = await buildEnvelope({ ...r, snapshot: { ...r.snapshot, status: 'done' } });
    expect((await repo.importEnvelope(evil)).kind).toBe('collision');
    expect((await repo.db.revisions.get(r.revisionId))!.snapshot.status).toBe(r.snapshot.status);
  });
  it('repeated import is idempotent (property)', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 5 }), async (k) => {
        const local = new Repository(new LanternDB(`p-${n++}`));
        const e = await buildEnvelope(rev(T()));
        for (let i = 0; i < k; i++) await local.importEnvelope(e);
        expect(await local.count()).toBe(1);
      }),
      { numRuns: 10 },
    );
  });
});

describe('revision graph (R3, R7)', () => {
  it('linear edit yields single current tip', async () => {
    const t = T();
    const a = rev(t);
    const b = rev(t, [a.revisionId], { status: 'in-progress' });
    await repo.saveLocal(a);
    await repo.saveLocal(b);
    const s = await repo.taskState(t);
    expect(s.current?.revisionId).toBe(b.revisionId);
    expect(s.conflict).toBe(false);
  });
  it('concurrent siblings flag a conflict, merge resolves it, history kept', async () => {
    const t = T();
    const a = rev(t);
    const b = rev(t, [a.revisionId], { status: 'done' });
    const c = rev(t, [a.revisionId], { priority: 'critical' });
    for (const r of [a, b, c]) await repo.saveLocal(r);
    let s = await repo.taskState(t);
    expect(s.conflict).toBe(true);
    expect(s.tips).toHaveLength(2);
    const m = rev(t, [b.revisionId, c.revisionId], { status: 'done', priority: 'critical' });
    await repo.saveLocal(m);
    s = await repo.taskState(t);
    expect(s.conflict).toBe(false);
    expect(s.current?.revisionId).toBe(m.revisionId);
    expect(s.revisions).toHaveLength(4);
  });
  it('three branches: pairwise merge leaves remaining conflict visible', async () => {
    const t = T();
    const a = rev(t);
    const [b, c, d] = [rev(t, [a.revisionId]), rev(t, [a.revisionId]), rev(t, [a.revisionId])];
    for (const r of [a, b, c, d]) await repo.saveLocal(r);
    await repo.saveLocal(rev(t, [b.revisionId, c.revisionId]));
    const s = await repo.taskState(t);
    expect(s.tips).toHaveLength(2);
    expect(s.conflict).toBe(true);
  });
  it('out-of-order: descendant first flags incomplete; late ancestor does not regress', async () => {
    const t = T();
    const a = rev(t);
    const b = rev(t, [a.revisionId], { status: 'done' });
    await repo.importEnvelope(await buildEnvelope(b));
    let s = await repo.taskState(t);
    expect(s.incomplete).toBe(true);
    expect(s.missingParents).toEqual([a.revisionId]);
    await repo.importEnvelope(await buildEnvelope(a));
    s = await repo.taskState(t);
    expect(s.incomplete).toBe(false);
    expect(s.current?.revisionId).toBe(b.revisionId);
  });
  it('rejects cross-task links in both directions', async () => {
    const a = rev(T());
    await repo.saveLocal(a);
    expect((await repo.saveLocal(rev(T(), [a.revisionId]))).kind).toBe('rejected');
    // reverse: known child of task X references unknown id; that id arrives claiming task Y
    const missing = crypto.randomUUID();
    const tx = T();
    await repo.saveLocal({ ...rev(tx), parentIds: [missing] });
    const intruder: Revision = { ...rev(T()), revisionId: missing };
    expect((await repo.saveLocal(intruder)).kind).toBe('rejected');
  });
  it('rejects a cycle completed by a late import and leaves store unchanged', async () => {
    const t = T();
    const xId = crypto.randomUUID();
    const y = rev(t, [xId]); // y -> x (x unknown)
    await repo.saveLocal(y);
    const x: Revision = { ...rev(t, [y.revisionId]), revisionId: xId }; // x -> y closes cycle
    const before = await repo.count();
    expect((await repo.importEnvelope(await buildEnvelope(x))).kind).toBe('rejected');
    expect(await repo.count()).toBe(before);
  });
});

describe('convergence (property, R7)', () => {
  it('tips are independent of import order and no revision is lost', async () => {
    const t = '0b6f1c1e-1111-4222-8333-444455556666';
    const a = rev(t);
    const b = rev(t, [a.revisionId], { status: 'done' });
    const c = rev(t, [a.revisionId], { status: 'in-progress' });
    const d = rev(t, [b.revisionId]);
    const m = rev(t, [c.revisionId, d.revisionId]);
    const e = rev(t, [a.revisionId]);
    const all = [a, b, c, d, m, e];
    const expected = deriveTaskState(t, all).tips.map((r) => r.revisionId);
    await fc.assert(
      fc.asyncProperty(fc.shuffledSubarray(all, { minLength: all.length, maxLength: all.length }), async (order) => {
        const local = new Repository(new LanternDB(`c-${n++}`));
        for (const r of order) expect((await local.importEnvelope(await buildEnvelope(r))).kind).toBe('created');
        const s = await local.taskState(t);
        expect(s.tips.map((r) => r.revisionId)).toEqual(expected);
        expect(s.revisions).toHaveLength(all.length);
        expect(s.incomplete).toBe(false);
      }),
      { numRuns: 25 },
    );
  });
  it('rejected payloads leave the store unchanged (property)', async () => {
    await fc.assert(
      fc.asyncProperty(fc.string({ maxLength: 50 }), async (junk) => {
        const local = new Repository(new LanternDB(`r-${n++}`));
        await local.saveLocal(rev(T()));
        const res = await local.saveLocal({ ...rev(T()), revisionId: junk } as Revision);
        expect(res.kind).toBe('rejected');
        expect(await local.count()).toBe(1);
      }),
      { numRuns: 20 },
    );
  });
});
