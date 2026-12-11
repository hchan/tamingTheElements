import { describe, expect, it } from 'vitest';
import { Cmd } from '../../src/core/sim/commands';
import { SimEventKind, type SimEvent } from '../../src/core/sim/events';
import { classifyTick, emptyTally, formatTally, notePress, planOf, PARRY_MAX_TICKS, parseLevels, parseSeedStart, reactionOf, strongest, tallyTick, threatens, type Bucket, type Box, type Shot } from '../../tools/sim/hard-target-avoidance';

const target: Box = { x: 100, y: 100, w: 20, h: 40 };
const toward: Shot = { x: 0, y: 110, w: 10, h: 10, vx: 5, vy: 0 };

describe('reaction buckets', () => {
  it('ranks guard over dash over move over none', () => {
    expect(reactionOf(Cmd.guard | Cmd.dash | Cmd.left)).toBe('guard');
    expect(reactionOf(Cmd.dash | Cmd.up)).toBe('dash');
    expect(reactionOf(Cmd.right | Cmd.primary)).toBe('move');
    expect(reactionOf(Cmd.primary)).toBe('none');
    expect(strongest('dash', 'move')).toBe('dash');
    expect(strongest('none', 'guard')).toBe('guard');
  });

  it('only counts a moving shot heading at the target', () => {
    expect(classifyTick(Cmd.dash, [toward], target)).toBe('dash');
    expect(classifyTick(Cmd.dash, [{ ...toward, vx: 0 }], target)).toBeUndefined();
    expect(classifyTick(Cmd.dash, [{ ...toward, vx: -5 }], target)).toBeUndefined();
    expect(classifyTick(Cmd.guard, [{ ...toward, y: 500 }], target)).toBeUndefined();
    expect(classifyTick(0, [], target)).toBeUndefined();
    expect(threatens(toward, target)).toBe(true);
  });
});

describe('arguments and table', () => {
  it('parses level pairs and the seed', () => {
    expect(parseLevels(undefined)).toEqual([[3, 3], [3, 5]]);
    expect(parseLevels('2:4')).toEqual([[2, 4]]);
    expect(() => parseLevels('3:9')).toThrow('--levels');
    expect(parseSeedStart(undefined)).toBe(3001);
    expect(() => parseSeedStart('x')).toThrow('--seed');
  });

  it('formats an empty tally without dividing by zero', () => {
    expect(formatTally('x', emptyTally()).join('\n')).toContain('all shots 0, hit rate -%');
  });
});

const ev = (kind: number, sourceId: number, tgt: number): SimEvent => ({ tick: 1, sourceId, kind, seq: 0, target: tgt } as SimEvent);

describe('tallyTick fixture traces', () => {
  it('counts a hit on a never-seen shot and reports a hit rate that includes it', () => {
    const tally = emptyTally();
    tally.shots.move.hit = 1;
    tally.shots.move.miss = 1;
    const shots = new Map<number, Shot>([[7, { ...toward, owner: 1 }]]);
    const over = tallyTick(new Map(), shots, new Map(), [ev(SimEventKind.hitConfirmed, 7, 3)], 3, tally);
    expect(over).toBe(false);
    expect(tally.unseenHits).toBe(1);
    const text = formatTally('x', tally).join('\n');
    expect(text).toContain('hit rate 50.0%');
    expect(text).toContain('incl. unseen hits: shots 3, hit rate 66.7%');
  });

  it('splits parried out of blocked per bucket and prints a parry% column', () => {
    const tally = emptyTally();
    const seen = new Map<number, Bucket>([[4, 'guard'], [5, 'guard']]);
    const prev = new Map<number, Shot>([[4, toward], [5, toward]]);
    tallyTick(seen, prev, prev, [ev(SimEventKind.parried, 4, 3), ev(SimEventKind.guarded, 5, 3)], 3, tally);
    expect(tally.shots.guard).toEqual({ hit: 0, blocked: 2, parried: 1, miss: 0 });
    const lines = formatTally('x', tally);
    expect(lines[1]).toContain('parry%');
    expect(lines.find((l) => l.startsWith('guard'))).toContain('100.0   50.0');
  });

  it('treats an id freed and respawned in one tick as reuse and inherits no old bucket', () => {
    const tally = emptyTally();
    const seen = new Map<number, Bucket>([[4, 'guard']]);
    const prev = new Map<number, Shot>([[4, { ...toward, owner: 1 }]]);
    const now = new Map<number, Shot>([[4, { ...toward, owner: 2 }]]);
    tallyTick(seen, prev, now, [], 3, tally);
    expect(tally.idReuse).toBe(1);
    expect(seen.has(4)).toBe(false);
    expect(tally.shots.guard).toEqual({ hit: 0, blocked: 0, parried: 0, miss: 0 });
    // The respawned shot later hits unseen instead of landing in the guard bucket.
    tallyTick(seen, now, new Map(), [ev(SimEventKind.hitConfirmed, 4, 3)], 3, tally);
    expect(tally.unseenHits).toBe(1);
    expect(tally.shots.guard.hit).toBe(0);
  });

  it('reuse is also a position jump beyond the speed; normal flight is not', () => {
    const tally = emptyTally();
    const prev = new Map<number, Shot>([[4, toward]]);
    tallyTick(new Map([[4, 'move']]), prev, new Map([[4, { ...toward, x: toward.x + 5 }]]), [], 3, tally);
    expect(tally.idReuse).toBe(0);
    tallyTick(new Map([[4, 'move']]), prev, new Map([[4, { ...toward, x: 400 }]]), [], 3, tally);
    expect(tally.idReuse).toBe(1);
  });
});

describe('guard presses by inferred plan', () => {
  it('counts one press per window in its own plan and leaves bucket totals alone', () => {
    const tally = emptyTally();
    const pressed = new Set<number>();
    const tgt: Box = { x: 100, y: 100, w: 20, h: 40 };
    // Shot speed 1: ticks to impact is about the gap to the target's left edge.
    const at = (gap: number): Shot => ({ x: 100 - 10 - gap, y: 110, w: 10, h: 10, vx: 1, vy: 0 });
    const gaps = [2, PARRY_MAX_TICKS - 1, 15, 40];
    gaps.forEach((g, i) => { notePress(pressed, i, at(g), tgt, Cmd.guard, tally); });
    notePress(pressed, 0, at(2), tgt, Cmd.guard, tally); // same shot again: not counted twice
    notePress(pressed, 9, at(2), tgt, Cmd.dash, tally); // no guard: ignored
    expect(tally.guardPlans).toEqual({ reflex: 1, parry: 1, guard: 1, early: 1 });
    expect(planOf(3)).toBe('reflex');
    expect(tally.shots).toEqual(emptyTally().shots);
    expect(tally.ticks).toEqual(emptyTally().ticks);
    expect(formatTally('x', tally).join('\n')).toContain('plan (inferred from ticks to impact): reflex 1, parry 1, guard 1, early 1');
  });
});
