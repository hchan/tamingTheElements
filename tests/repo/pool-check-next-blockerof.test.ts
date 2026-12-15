import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { blockerOf } from '../../tools/ci/pool-check-next';

const ctx = (o: Partial<Parameters<typeof blockerOf>[1]> = {}): Parameters<typeof blockerOf>[1] =>
  ({ isDone: () => false, running: new Set<string>(), simHold: false, ...o });
const idea = (text: string, slug = 'some-idea') => ({ slug, text });

describe('blockerOf', () => {
  let saved: string | undefined;
  beforeEach(() => { saved = process.env.TTE_FROZEN_OFF; delete process.env.TTE_FROZEN_OFF; });
  afterEach(() => { if (saved === undefined) delete process.env.TTE_FROZEN_OFF; else process.env.TTE_FROZEN_OFF = saved; });

  it('returns undefined for a plain idea', () => {
    expect(blockerOf(idea('---\nstatus: idea\n---\nAdd a test.'), ctx())).toBeUndefined();
  });
  it('unmerged', () => {
    expect(blockerOf(idea('x'), ctx({ isDone: () => 'unmerged' }))).toBe('done on unmerged branch');
  });
  it('done via isDone or status line', () => {
    expect(blockerOf(idea('x'), ctx({ isDone: () => true }))).toBe('done');
    expect(blockerOf(idea('---\nstatus: done\n---\n'), ctx())).toBe('done');
  });
  it('running', () => {
    expect(blockerOf(idea('x', 'a'), ctx({ running: new Set(['a']) }))).toBe('running');
  });
  it('owner via slug, status and blocked-by', () => {
    expect(blockerOf(idea('x', 'roster24-foo'), ctx())).toBe('owner');
    expect(blockerOf(idea('---\nstatus: held\n---\n'), ctx())).toBe('owner');
    expect(blockerOf(idea('---\nblocked-by: owner\n---\n'), ctx())).toBe('owner');
  });
  it('itch via slug and blocked-by', () => {
    expect(blockerOf(idea('x', 'itch-page'), ctx())).toBe('itch');
    expect(blockerOf(idea('---\nblocked-by: itch\n---\n'), ctx())).toBe('itch');
  });
  it('frozen names the path', () => {
    expect(blockerOf(idea('files: tools/ci/merge-queue.ts'), ctx())).toBe('frozen (tools/ci/merge-queue.ts)');
  });
  it('sim-held only with simHold on, and not when sim: no', () => {
    const t = '---\nfiles: src/core/sim.ts\n---\n';
    expect(blockerOf(idea(t), ctx())).toBeUndefined();
    expect(blockerOf(idea(t), ctx({ simHold: true }))).toBe('sim-held');
    expect(blockerOf(idea('sim: no\n' + t), ctx({ simHold: true }))).toBeUndefined();
  });
  it('backend', () => {
    expect(blockerOf(idea('This needs the backend to change.'), ctx())).toBe('backend');
  });
  it('art', () => {
    expect(blockerOf(idea('Ask the art session for new hero art.', 'hero-art'), ctx())).toBe('art');
  });
  it('precedence: unmerged beats done beats running beats owner beats itch beats frozen beats sim-held', () => {
    const t = 'status: done\nblocked-by: owner\nitch tools/ci/merge-queue.ts src/core needs backend';
    const run = new Set(['itch-x']);
    expect(blockerOf(idea(t, 'itch-x'), ctx({ isDone: () => 'unmerged', running: run, simHold: true }))).toBe('done on unmerged branch');
    expect(blockerOf(idea(t, 'itch-x'), ctx({ running: run, simHold: true }))).toBe('done');
    const t2 = 'blocked-by: owner\nitch tools/ci/merge-queue.ts src/core needs backend';
    expect(blockerOf(idea(t2, 'itch-x'), ctx({ running: run, simHold: true }))).toBe('running');
    expect(blockerOf(idea(t2, 'itch-x'), ctx({ simHold: true }))).toBe('owner');
    const t3 = 'itch tools/ci/merge-queue.ts src/core needs backend';
    expect(blockerOf(idea(t3, 'itch-x'), ctx({ simHold: true }))).toBe('itch');
    const t4 = 'tools/ci/merge-queue.ts src/core needs backend';
    expect(blockerOf(idea(t4), ctx({ simHold: true }))).toMatch(/^frozen/);
    expect(blockerOf(idea('src/core needs backend'), ctx({ simHold: true }))).toBe('sim-held');
  });
});
