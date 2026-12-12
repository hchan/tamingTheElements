import { afterEach, describe, expect, it, vi } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { lessonBridge, simEventBridge } from './sim-event-bridge';

let tickBase = 10_000;
const ev = (kind: number, extra: Record<string, number> = {}): SimEvent =>
  ({ tick: tickBase, sourceId: 1, seq: 0, kind, ...extra }) as unknown as SimEvent;

function hostSpy(): { details: unknown[] } {
  const details: unknown[] = [];
  vi.stubGlobal('dispatchEvent', (e: { detail: unknown }) => (details.push(e.detail), true));
  vi.stubGlobal('CustomEvent', class { constructor(public type: string, init: { detail: unknown }) { this.detail = init.detail; } detail: unknown; });
  return { details };
}

afterEach(() => {
  vi.unstubAllGlobals();
  tickBase += 10_000;
});

describe('simEventBridge', () => {
  it('bridges superStarted as a super detail with the caster', () => {
    const { details } = hostSpy();
    simEventBridge(ev(SimEventKind.superStarted, { caster: 1 }));
    expect(details).toEqual([{ kind: 'super', caster: 1 }]);
  });

  it('bridges anything else as a hit, defaulting missing fields', () => {
    const { details } = hostSpy();
    simEventBridge(ev(SimEventKind.cleanse, { ability: 4, amount: 9 }));
    expect(details).toEqual([{ kind: 'hit', ability: 4, strength: 0, amount: 9, attacker: -1, target: -1 }]);
  });

  it('builds no CustomEvent without a host dispatcher', () => {
    let constructed = 0;
    vi.stubGlobal('dispatchEvent', undefined);
    vi.stubGlobal('CustomEvent', class { readonly built = ++constructed; });
    simEventBridge(ev(SimEventKind.superStarted));
    expect(constructed).toBe(0);
  });

  it('does not dispatch without a host CustomEvent', () => {
    const dispatch = vi.fn(() => true);
    vi.stubGlobal('dispatchEvent', dispatch);
    vi.stubGlobal('CustomEvent', undefined);
    simEventBridge(ev(SimEventKind.superStarted));
    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe('lessonBridge', () => {
  it('maps lesson kinds to their names with the stage', () => {
    const { details } = hostSpy();
    lessonBridge(ev(SimEventKind.weatherChanged, { stage: 2 }));
    lessonBridge(ev(SimEventKind.projectileBlocked));
    lessonBridge(ev(SimEventKind.blastBlocked));
    expect(details).toEqual([{ kind: 'weather', stage: 2 }, { kind: 'blocked', stage: 0 }, { kind: 'blocked', stage: 0 }]);
  });

  it('ignores other kinds and non-player-1 teams', () => {
    const { details } = hostSpy();
    lessonBridge(ev(SimEventKind.superStarted));
    lessonBridge(ev(SimEventKind.patchHeal, { team: 1 }));
    expect(details).toEqual([]);
  });

  it('drops an exact duplicate event but passes a new seq', () => {
    const { details } = hostSpy();
    lessonBridge(ev(SimEventKind.cleanse));
    lessonBridge(ev(SimEventKind.cleanse));
    lessonBridge(ev(SimEventKind.cleanse, { seq: 1 }));
    expect(details).toHaveLength(2);
  });

  it('bridges projectileDiverted as diverted once and skips a repeat delivery', () => {
    const { details } = hostSpy();
    lessonBridge(ev(SimEventKind.projectileDiverted));
    lessonBridge(ev(SimEventKind.projectileDiverted));
    expect(details).toEqual([{ kind: 'diverted', stage: 0 }]);
  });
});
