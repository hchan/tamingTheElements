import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { lessonBridge, simEventBridge } from './sim-event-bridge';

class FakeCustomEvent {
  constructor(readonly type: string, readonly init: { detail: unknown }) {}
}

let sent: FakeCustomEvent[];

function ev(kind: number, tick: number, extra: Record<string, number> = {}): SimEvent {
  return { tick, sourceId: 1, kind, seq: 0, ...extra } as SimEvent;
}

beforeEach(() => {
  sent = [];
  vi.stubGlobal('CustomEvent', FakeCustomEvent);
  vi.stubGlobal('dispatchEvent', (e: FakeCustomEvent) => { sent.push(e); return true; });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('simEventBridge', () => {
  it('bridges a super start as {kind: super, caster}', () => {
    simEventBridge(ev(SimEventKind.superStarted, 1, { caster: 1 }));
    expect(sent).toHaveLength(1);
    expect(sent[0]?.type).toBe('tte:sim-event');
    expect(sent[0]?.init.detail).toEqual({ kind: 'super', caster: 1 });
  });
  it('bridges any other event as a hit with -1 / 0 defaults', () => {
    simEventBridge(ev(SimEventKind.superStarted + 1000, 1, { ability: 3, amount: 7 }));
    expect(sent[0]?.init.detail).toEqual({ kind: 'hit', ability: 3, strength: 0, amount: 7, attacker: -1, target: -1 });
  });
  it('does nothing without a host dispatcher', () => {
    vi.stubGlobal('dispatchEvent', undefined);
    expect(() => { simEventBridge(ev(SimEventKind.superStarted, 1)); }).not.toThrow();
    expect(sent).toHaveLength(0);
  });
});

describe('lessonBridge', () => {
  it('maps weatherChanged to {kind: weather, stage}', () => {
    lessonBridge(ev(SimEventKind.weatherChanged, 1000, { team: 0, stage: 2 }));
    expect(sent[0]?.init.detail).toEqual({ kind: 'weather', stage: 2 });
  });
  it('ignores kinds outside the lesson set', () => {
    lessonBridge(ev(SimEventKind.superStarted, 2000));
    expect(sent).toHaveLength(0);
  });
  it('ignores events from team 1 but accepts a missing team', () => {
    lessonBridge(ev(SimEventKind.cleanse, 3000, { team: 1 }));
    expect(sent).toHaveLength(0);
    lessonBridge(ev(SimEventKind.cleanse, 3001));
    expect(sent[0]?.init.detail).toEqual({ kind: 'cleanse', stage: 0 });
  });
  it('drops a duplicate stable id, and resets after the tick runs backwards', () => {
    const e = ev(SimEventKind.patchHeal, 5000, { team: 0 });
    lessonBridge(e);
    lessonBridge(e);
    expect(sent).toHaveLength(1);
    lessonBridge(ev(SimEventKind.patchHeal, 10, { team: 0 }));
    lessonBridge(ev(SimEventKind.patchHeal, 10, { team: 0 }));
    expect(sent).toHaveLength(2);
  });
});
