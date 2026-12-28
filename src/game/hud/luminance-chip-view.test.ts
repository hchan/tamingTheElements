import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { RoundPhase, luminancePhaseIndexAt, type RenderView } from '@core/index';
import { HUD_AVOID_KEY, type HudRect } from './arcade-hud';
import { BAND_KEY } from './banner-lanes';
import { mountLuminanceChip, type ChipText } from './luminance-chip-view';

/** The Arena's event emitter, as much of it as the chip uses. */
function arenaFake() {
  const listeners = new Map<string, Set<() => void>>();
  const events = {
    on(name: string, f: () => void) {
      listeners.set(name, (listeners.get(name) ?? new Set()).add(f));
      return events;
    },
    once(name: string, f: () => void) {
      return events.on(name, f);
    },
    off(name: string, f: () => void) {
      listeners.get(name)?.delete(f);
      return events;
    },
  };
  return {
    scene: { events } as unknown as Phaser.Scene,
    emit: (name: string): void => { [...(listeners.get(name) ?? [])].forEach((f) => { f(); }); },
    count: (): number => [...listeners.values()].reduce((n, s) => n + s.size, 0),
  };
}

function fake() {
  const texts: { text: string; shown: boolean; destroyed: number; on: Phaser.Scene }[] = [];
  const make = (on: Phaser.Scene): ChipText => {
    const t = { text: '', shown: false, destroyed: 0, on };
    texts.push(t);
    return {
      width: 250,
      height: 24,
      setText: (s) => { t.text = s; },
      setVisible: (v) => { t.shown = v; },
      destroy: () => { t.destroyed++; },
    };
  };
  return { texts, make };
}

/** The first match seed whose day starts at phase `phase`: 0 is dawn (game tick 1400 is then the morning). */
const seedStartingAt = (phase: number): number => {
  for (let seed = 0; seed < 1000; seed++) if (luminancePhaseIndexAt(0, seed) === phase) return seed;
  throw new Error(`no seed starts at phase ${String(phase)}`);
};
const DAWN_SEED = seedStartingAt(0);

const registry = new Map<string, unknown>();
const hud = { registry } as unknown as Phaser.Scene;
const clock: { tick: number; gameTick: number; phase: number } = { tick: 1600, gameTick: 1400, phase: RoundPhase.fight };
const view = { get tick() { return clock.tick; }, arcade: () => ({ gameTick: clock.gameTick, phase: clock.phase }) } as unknown as RenderView;

describe('mountLuminanceChip', () => {
  it('draws by default', () => {
    const a = arenaFake();
    const f = fake();
    mountLuminanceChip(a.scene, hud, view, DAWN_SEED, undefined, f.make);
    a.emit('postupdate');
    expect(f.texts[0]).toMatchObject({ shown: true, text: 'Morning: Air favoured' });
  });

  it('draws nothing when turned off', () => {
    const a = arenaFake();
    const f = fake();
    mountLuminanceChip(a.scene, hud, view, DAWN_SEED, false, f.make);
    expect(f.texts).toHaveLength(0);
    expect(a.count()).toBe(0);
  });

  it('reads the phase from the game clock, not the view tick, on the Hud scene', () => {
    const a = arenaFake();
    const f = fake();
    mountLuminanceChip(a.scene, hud, view, DAWN_SEED, true, f.make);
    a.emit('postupdate');
    expect(f.texts[0]).toMatchObject({ on: hud, shown: true, text: 'Morning: Air favoured' });
  });

  it('starts from the phase of the match seed', () => {
    const a = arenaFake();
    const f = fake();
    mountLuminanceChip(a.scene, hud, view, seedStartingAt(1), true, f.make);
    a.emit('postupdate');
    expect(f.texts[0]?.text).toBe('Noon: Fire favoured');
  });

  it('steps aside while the super banner covers its row', () => {
    const a = arenaFake();
    const f = fake();
    mountLuminanceChip(a.scene, hud, view, DAWN_SEED, true, f.make);
    registry.set(BAND_KEY, true);
    a.emit('postupdate');
    expect(f.texts[0]?.shown).toBe(false);
    registry.set(BAND_KEY, false);
    a.emit('postupdate');
    expect(f.texts[0]?.shown).toBe(true);
  });

  it('waits out the round intro, whose name cards reach into its row', () => {
    const a = arenaFake();
    const f = fake();
    mountLuminanceChip(a.scene, hud, view, DAWN_SEED, true, f.make);
    clock.phase = RoundPhase.intro;
    a.emit('postupdate');
    expect(f.texts[0]?.shown).toBe(false);
    clock.phase = RoundPhase.fight;
    a.emit('postupdate');
    expect(f.texts[0]?.shown).toBe(true);
  });

  it('publishes its box for the combo counter to steer clear of, and takes it back while hidden and on shutdown', () => {
    registry.clear();
    const a = arenaFake();
    const f = fake();
    mountLuminanceChip(a.scene, hud, view, DAWN_SEED, true, f.make);
    // Array.from turns holes into undefined: the counter walks every list, so there must be none.
    const lists = (): (HudRect[] | undefined)[] => Array.from((registry.get(HUD_AVOID_KEY) ?? []) as HudRect[][]);
    const published = (): HudRect[] => lists().flatMap((l) => l ?? []);
    a.emit('postupdate');
    expect(published()).toEqual([{ x: 290, y: 146, w: 250, h: 24 }]);
    expect(lists().every(Array.isArray)).toBe(true);
    clock.phase = RoundPhase.intro;
    a.emit('postupdate');
    expect(published()).toEqual([]);
    clock.phase = RoundPhase.fight;
    a.emit('postupdate');
    expect(published()).toHaveLength(1);
    a.emit('shutdown');
    expect(published()).toEqual([]);
  });

  it.each(['shutdown', 'destroy'])('removes the text and its listeners on %s, and a restart mounts a fresh one', (end) => {
    const a = arenaFake();
    const f = fake();
    mountLuminanceChip(a.scene, hud, view, DAWN_SEED, true, f.make);
    a.emit(end);
    expect(f.texts[0]?.destroyed).toBe(1);
    expect(a.count()).toBe(0);
    mountLuminanceChip(a.scene, hud, view, DAWN_SEED, true, f.make);
    a.emit('postupdate');
    expect(f.texts).toHaveLength(2);
    expect(f.texts[0]?.text).toBe('');
    expect(f.texts[1]?.text).toBe('Morning: Air favoured');
  });
});
