import fc from 'fast-check';
import type { Revision, Snapshot } from '../src/domain/schema';
import { PRIORITIES, STATUSES } from '../src/domain/schema';

export const snap = (over: Partial<Snapshot> = {}): Snapshot => ({
  title: 'Restore stage B power feed',
  description: 'Generator 2 tripped at 18:40. Spare cable in container 4.',
  location: 'Stage B',
  priority: 'high',
  status: 'blocked',
  operator: 'Crew-Amber',
  shift: 'Night',
  ...over,
});

export const rev = (taskId: string, parentIds: string[] = [], over: Partial<Snapshot> = {}, t = '2026-12-01T10:00:00.000Z'): Revision => ({
  taskId,
  revisionId: crypto.randomUUID(),
  parentIds,
  snapshot: snap(over),
  createdAt: t,
  author: 'Crew-Amber',
});

const safeText = (min: number, max: number) =>
  fc.string({ minLength: min, maxLength: max, unit: 'grapheme-ascii' }).filter((s) => s.trim().length >= min && !/[\u0000-\u001F\u007F]/.test(s));

export const arbSnapshot: fc.Arbitrary<Snapshot> = fc.record({
  title: safeText(1, 40),
  description: safeText(0, 120),
  location: safeText(0, 30),
  priority: fc.constantFrom(...PRIORITIES),
  status: fc.constantFrom(...STATUSES),
  operator: safeText(1, 16),
  shift: safeText(0, 20),
});
