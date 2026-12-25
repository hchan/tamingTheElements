import { describe, expect, it } from 'vitest';
import { SimEventKind, type SimEvent } from '../../core';
import { detectMatchEnd, scheduleMatchEnd } from './arena-match-end';
import { STAGE_FADE_MS } from './scene-wipe';

const ended = { kind: SimEventKind.matchEnded } as unknown as SimEvent;
const other = { kind: SimEventKind.matchEnded + 1 } as unknown as SimEvent;

describe('arena-match-end audit 1218ab', () => {
  it('detectMatchEnd: sim event, session timeout, or nothing', () => {
    expect(detectMatchEnd([other, ended], undefined)).toEqual({ over: ended });
    expect(detectMatchEnd([other], { status: 'ended' })).toEqual({ over: undefined });
    expect(detectMatchEnd([other], { status: 'running' })).toBeUndefined();
    expect(detectMatchEnd([], undefined)).toBeUndefined();
    expect(detectMatchEnd([ended], { status: 'ended' })?.over).toBe(ended);
  });
  it('scheduleMatchEnd: records exact delays, handlers and cleanups', () => {
    const set: { fn: () => void; ms: number }[] = [];
    const cleared: unknown[] = [];
    const mk = (stageFade: boolean) => {
      set.length = 0; cleared.length = 0;
      const cleanups: (() => void)[] = [];
      const onEnd = () => undefined; const fadeOut = () => undefined;
      scheduleMatchEnd({ setTimeout: ((fn: () => void, ms: number) => { set.push({ fn, ms }); return set.length; }), clearTimeout: (h) => { cleared.push(h); }, onEnd, fadeOut, stageFade, cleanups });
      return { cleanups, onEnd, fadeOut };
    };
    const a = mk(false);
    expect(set.map((s) => s.ms)).toEqual([1600]);
    expect(set[0]?.fn).toBe(a.onEnd);
    expect(a.cleanups).toHaveLength(1);
    const b = mk(true);
    expect(set.map((s) => s.ms)).toEqual([1600, 1600 - STAGE_FADE_MS]);
    expect(set[1]?.fn).toBe(b.fadeOut);
    for (const c of b.cleanups) c();
    expect(cleared).toEqual([1, 2]);
  });
});
