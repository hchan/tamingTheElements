import { afterEach, describe, expect, it, vi } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { lessonBridge, simEventBridge } from './sim-event-bridge';

// Ticks far from the sibling test file's range so the module-level dedupe state cannot collide.
let base = 5_000_000;
const ev = (kind: number, tick: number, extra: Record<string, number> = {}): SimEvent =>
  ({ tick, sourceId: 1, seq: 0, kind, ...extra }) as unknown as SimEvent;

function hostSpy(): { details: unknown[]; types: string[] } {
  const details: unknown[] = [];
  const types: string[] = [];
  vi.stubGlobal('dispatchEvent', (e: { detail: unknown; type: string }) => {
    details.push(e.detail);
    types.push(e.type);
    return true;
  });
  vi.stubGlobal('CustomEvent', class { detail: unknown; constructor(public type: string, init: { detail: unknown }) { this.detail = init.detail; } });
  return { details, types };
}

/** Leaves exactly one key in the seen set (tick `base`) by running the tick back past the 50 window; sends 2 events. */
function resetSeen(): void {
  lessonBridge(ev(SimEventKind.cleanse, base + 1000));
  lessonBridge(ev(SimEventKind.cleanse, base));
}

afterEach(() => {
  vi.unstubAllGlobals();
  base += 1_000_000;
});

describe('sim-event-bridge more', () => {
  it('uses the tte:sim-event name for both bridges', () => {
    const { types } = hostSpy();
    simEventBridge(ev(SimEventKind.superStarted, base));
    lessonBridge(ev(SimEventKind.cleanse, base));
    expect(types).toEqual(['tte:sim-event', 'tte:sim-event']);
  });
  it('super defaults the caster to -1; hit carries every field', () => {
    const { details } = hostSpy();
    simEventBridge(ev(SimEventKind.superStarted, base));
    simEventBridge(ev(SimEventKind.cleanse, base, { ability: 1, strength: 2, amount: 3, attacker: 4, target: 5 }));
    expect(details).toEqual([{ kind: 'super', caster: -1 }, { kind: 'hit', ability: 1, strength: 2, amount: 3, attacker: 4, target: 5 }]);
  });
  it('a hit with no ability defaults it to -1', () => {
    const { details } = hostSpy();
    simEventBridge(ev(SimEventKind.cleanse, base));
    expect(details).toEqual([{ kind: 'hit', ability: -1, strength: 0, amount: 0, attacker: -1, target: -1 }]);
  });
  it('keeps a zero caster and zero hit fields instead of defaulting them', () => {
    const { details } = hostSpy();
    simEventBridge(ev(SimEventKind.superStarted, base, { caster: 0 }));
    simEventBridge(ev(SimEventKind.cleanse, base, { ability: 0, attacker: 0, target: 0 }));
    expect(details).toEqual([{ kind: 'super', caster: 0 }, { kind: 'hit', ability: 0, strength: 0, amount: 0, attacker: 0, target: 0 }]);
  });
  it('maps every lesson kind to its name', () => {
    const { details } = hostSpy();
    const kinds = [
      SimEventKind.weatherChanged, SimEventKind.cleanse, SimEventKind.patchEntered, SimEventKind.patchLeft,
      SimEventKind.patchHeal, SimEventKind.projectileBlocked, SimEventKind.blastBlocked, SimEventKind.projectileDiverted,
      SimEventKind.roundStarted,
    ];
    for (const [i, k] of kinds.entries()) lessonBridge(ev(k, base + i, { stage: 3 }));
    expect(details).toEqual(
      ['weather', 'cleanse', 'patch', 'patchLeft', 'heal', 'blocked', 'blocked', 'diverted', 'round'].map((kind) => ({ kind, stage: 3 })),
    );
  });
  it('accepts team 0 and a missing team, rejects team 1 and 2', () => {
    const { details } = hostSpy();
    lessonBridge(ev(SimEventKind.cleanse, base, { team: 0 }));
    lessonBridge(ev(SimEventKind.cleanse, base + 1));
    lessonBridge(ev(SimEventKind.cleanse, base + 2, { team: 1 }));
    lessonBridge(ev(SimEventKind.cleanse, base + 3, { team: 2 }));
    expect(details).toHaveLength(2);
  });
  it('the dedupe key separates tick, source, kind and seq', () => {
    const { details } = hostSpy();
    const mk = (o: Partial<Record<'tick' | 'sourceId' | 'kind' | 'seq', number>>): SimEvent =>
      ({ tick: base, sourceId: 1, seq: 0, kind: SimEventKind.cleanse, ...o }) as unknown as SimEvent;
    lessonBridge(mk({}));
    lessonBridge(mk({ tick: base + 1 }));
    lessonBridge(mk({ sourceId: 2 }));
    lessonBridge(mk({ kind: SimEventKind.patchHeal }));
    lessonBridge(mk({ seq: 1 }));
    expect(details).toHaveLength(5);
    lessonBridge(mk({ seq: 1 }));
    lessonBridge(mk({ sourceId: 2 }));
    expect(details).toHaveLength(5);
  });
  it('clears the seen set when the tick runs back by more than 50, not by exactly 50', () => {
    const { details } = hostSpy();
    lessonBridge(ev(SimEventKind.cleanse, base + 100));
    lessonBridge(ev(SimEventKind.cleanse, base + 50)); // exactly 50 back: not cleared
    lessonBridge(ev(SimEventKind.cleanse, base + 100)); // still a duplicate
    expect(details).toHaveLength(2);
    lessonBridge(ev(SimEventKind.cleanse, base + 200));
    lessonBridge(ev(SimEventKind.cleanse, base + 149)); // 51 back: clears
    lessonBridge(ev(SimEventKind.cleanse, base + 200)); // forgotten, delivered again
    expect(details).toHaveLength(5);
  });
  it('tracks maxTick as the latest tick, so a lower tick moves the reference down', () => {
    const { details } = hostSpy();
    lessonBridge(ev(SimEventKind.cleanse, base + 100));
    lessonBridge(ev(SimEventKind.cleanse, base + 60)); // maxTick becomes base+60
    lessonBridge(ev(SimEventKind.cleanse, base + 20)); // 40 back from 60 (80 from 100): no clear
    lessonBridge(ev(SimEventKind.cleanse, base + 100)); // still known
    expect(details).toHaveLength(3);
  });
  it('clears the seen set only when it already holds more than 256 keys', () => {
    const { details } = hostSpy();
    resetSeen(); // one key (base)
    for (let i = 1; i <= 255; i++) lessonBridge(ev(SimEventKind.cleanse, base + i)); // 256 keys
    lessonBridge(ev(SimEventKind.cleanse, base + 256)); // 256 is not over the cap: no clear, now 257 keys
    lessonBridge(ev(SimEventKind.cleanse, base + 255));
    expect(details).toHaveLength(258); // the repeat is still suppressed
    lessonBridge(ev(SimEventKind.cleanse, base + 257)); // 257 keys: cleared first
    expect(details).toHaveLength(259);
    lessonBridge(ev(SimEventKind.cleanse, base + 255)); // forgotten by the cap clear
    expect(details).toHaveLength(260);
  });
  it('does not dispatch without CustomEvent', () => {
    const dispatch = vi.fn(() => true);
    vi.stubGlobal('dispatchEvent', dispatch);
    vi.stubGlobal('CustomEvent', undefined);
    lessonBridge(ev(SimEventKind.cleanse, base));
    expect(dispatch).not.toHaveBeenCalled();
  });
  it('does not dispatch without a host dispatchEvent', () => {
    let built = 0;
    vi.stubGlobal('dispatchEvent', undefined);
    vi.stubGlobal('CustomEvent', class { readonly n = ++built; });
    lessonBridge(ev(SimEventKind.cleanse, base));
    expect(built).toBe(0);
  });
  it('an event raised with no dispatcher is delivered once one appears, and never twice', () => {
    vi.stubGlobal('dispatchEvent', undefined);
    vi.stubGlobal('CustomEvent', undefined);
    lessonBridge(ev(SimEventKind.cleanse, base));
    const { details } = hostSpy();
    lessonBridge(ev(SimEventKind.cleanse, base));
    lessonBridge(ev(SimEventKind.cleanse, base));
    expect(details).toEqual([{ kind: 'cleanse', stage: 0 }]);
  });
});
