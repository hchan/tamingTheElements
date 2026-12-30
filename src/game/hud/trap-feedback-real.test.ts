import {
  characterId, CHARACTERS, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, SIM_VERSION, SimEventKind, TrapReason, step,
  type SimEvent,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { announcementsFor } from '../a11y/announcer';
import { ev, fakeScene } from '../fx/terrain-view-testkit';
import { mountResultView } from './round-result-view';

/** A real match: `hero` plants their signature trap and Pax stands on it until it has done everything it does. */
function springTrap(hero: string) {
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(hero), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
  for (let i = 0; i < ROUND_INTRO_TICKS + 600; i++) step(world, [0, 0]);
  const hud = fakeScene();
  (hud.scene.scale as unknown as { height: number }).height = 720;
  const view = createRenderView(world);
  const { result } = mountResultView(hud.scene, view, () => ({ reduceMotion: false }));
  const s = world.state;
  const heroOf = (id: number): string | undefined => CHARACTERS[s.defId[id] ?? -1]?.id;
  const events: SimEvent[] = [];
  const said: string[] = [];
  const tick = (p1: number): void => {
    const batch = [...step(world, [p1, 0])];
    result.consume(batch);
    events.push(...batch);
    said.push(...announcementsFor(batch, (id) => s.team[id] ?? 0, () => undefined, heroOf).map((a) => a.text));
  };
  let spot: number | undefined;
  for (let i = 0; i < 400; i++) {
    s.y[0] = 300; s.y[1] = 300;
    // The planter stands far off once the trap is down; the foe stays on it.
    s.x[0] = spot === undefined ? 300 : 80;
    s.x[1] = spot ?? 600;
    tick(i === 0 ? Cmd.trap : 0);
    const placed = events.find((e) => e.kind === SimEventKind.trapPlaced);
    if (placed) spot ??= (placed['x'] ?? 0) + 8;
  }
  result.consume([ev(SimEventKind.roundEnded, view.tick, { winner: 0, won0: 1, won1: 0 })]);
  return { events, said, card: result.state().lines.join('\n') };
}

describe('trap feedback on a real fight', () => {
  it('Ashen Maw bite is a sprung trap, not a Snag, on the result card', () => {
    const f = springTrap('sindarosa');
    expect(f.events.some((e) => e.kind === SimEventKind.snag)).toBe(true);
    expect(f.card).toContain('TRAPS 1');
    expect(f.card).not.toContain('SNAGS');
  });

  it('Resonance Chime is not said to have expired after it rang on the foe', () => {
    const f = springTrap('echo');
    const rings = f.events.filter((e) => e.kind === SimEventKind.trapTriggered);
    expect(rings.map((e) => e['reason'])).toEqual([TrapReason.overlap, TrapReason.timeout]);
    expect(f.said.filter((t) => /triggered/.test(t))).toHaveLength(1);
    expect(f.said.filter((t) => /expired/.test(t))).toEqual([]);
  });
});
