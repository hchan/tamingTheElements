import { describe, expect, it } from 'vitest';
import { FlowState } from './flow-ctx';

describe('FlowState defaults', () => {
  it('starts empty with no pending match, report or save error', () => {
    const s = new FlowState();
    expect(s.pending).toBeUndefined();
    expect(s.report).toBeUndefined();
    expect(s.opponentName).toBeUndefined();
    expect(s.lastReplay).toBeUndefined();
    expect([s.owed.has(false), s.owed.has(true)]).toEqual([false, false]);
    expect(s.objectivesChapter).toBeUndefined();
    expect(s.saveError).toBe('');
    expect(s.failedOnce).toBe(false);
    expect(s.watching).toEqual([]);
  });

  it('gives each instance its own watching queue', () => {
    const a = new FlowState();
    const b = new FlowState();
    expect(a.watching).not.toBe(b.watching);
  });
});
