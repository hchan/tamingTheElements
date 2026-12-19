import { describe, expect, it } from 'vitest';
import { SimEventKind, type Element, type SimEvent } from '@core/index';
import { DEBRIS_BY_STRENGTH, DEBRIS_MS, debrisCount, debrisPiece } from './hit-debris';
import { EventFx, type FxSink } from './event-fx';

const ELEMENTS: Element[] = ['fire', 'water', 'earth', 'air', 'void'];

describe('defender debris (QA r40)', () => {
  it('sheds more pieces as the hit gets heavier and clamps bad strengths', () => {
    expect([0, 1, 2, 3].map(debrisCount)).toEqual([...DEBRIS_BY_STRENGTH]);
    expect(debrisCount(99)).toBe(8);
    expect(debrisCount(Number.NaN)).toBe(2);
  });

  it('throws along the blow, rises for fire, falls for earth, and is over on time', () => {
    const fire = debrisPiece('fire', 0, DEBRIS_MS * 0.9, 1);
    const earth = debrisPiece('earth', 3, DEBRIS_MS * 0.9, 1);
    expect(fire?.dx).toBeGreaterThan(10);
    expect(fire?.dy).toBeLessThan(0);
    expect(earth?.dy).toBeCloseTo(110.7069, 3);
    expect(debrisPiece('fire', 0, 100, -1)?.dx).toBeLessThan(0);
    expect(debrisPiece('fire', 0, DEBRIS_MS, 1)).toBeUndefined();
    expect(debrisPiece('fire', 0, -1, 1)).toBeUndefined();
  });

  it('gives each element its own piece shape and body tone, none of them white', () => {
    const pieces = ELEMENTS.map((e) => debrisPiece(e, 1, 100, 1));
    expect(new Set(pieces.map((p) => p?.shape)).size).toBe(5);
    expect(new Set(pieces.map((p) => p?.body)).size).toBe(5);
    for (const p of pieces) expect(p?.body).not.toBe(0xffffff);
  });

  it('is big and far enough to read under the contact mark (visibility tune 2026-11-29)', () => {
    for (const e of ELEMENTS) {
      const mid = debrisPiece(e, 0, DEBRIS_MS * 0.5, 1, 1);
      const late = debrisPiece(e, 0, DEBRIS_MS * 0.69, 1, 1);
      expect(mid?.size).toBeGreaterThanOrEqual(3.5);
      expect(Math.hypot(late?.dx ?? 0, late?.dy ?? 0)).toBeGreaterThan(40);
      expect(late?.alpha).toBe(1);
    }
  });

  it('is deterministic', () => {
    expect(debrisPiece('water', 2, 200, 1, 2)).toEqual(debrisPiece('water', 2, 200, 1, 2));
  });
});

describe('EventFx defender debris', () => {
  const hit: SimEvent = {
    tick: 1, sourceId: 9, kind: SimEventKind.hitConfirmed, seq: 1, target: 3, attacker: 1, ability: 0, strength: 1,
    amount: 12, scalePm: 1000, combo: 1, dir: 0, counter: 0,
  };
  it('sheds the victim element, not the attacker one, and drops it under reduced motion', () => {
    for (const reduced of [false, true]) {
      const calls: string[] = [];
      const sink: FxSink = { flash: () => undefined, burst: () => undefined, spark: () => undefined, shake: () => undefined, jitter: () => undefined, number: () => undefined, superCut: () => undefined };
      sink.debris = (a, t, el, s) => calls.push(`${String(a)}>${String(t)}:${el}:${String(s)}`);
      new EventFx(sink, { reducedMotion: () => reduced, arcade: true, elementOf: (id) => (id === 3 ? 'earth' : 'fire') }).consume([hit]);
      expect(calls).toEqual(reduced ? [] : ['1>3:earth:1']);
    }
  });
});
