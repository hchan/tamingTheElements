import { describe, expect, it } from 'vitest';
import arenaSource from '../scenes/Arena.ts?raw';
import { assistChips } from '../hud/assist-indicator';
import { Cmd, DEFAULT_SIM_FLAGS, EntityFlag, assistView, characterId, createMatch, createRenderView, step, type RenderCharacter, type RenderView } from '@core/index';
import { assistStageView, assistsStillOut } from './assist-stage';

// The sim keeps a called partner `benched` (FUN-DESIGN 2.31b), and the body layers hide a benched hero: without the stage view
// the assist was invisible for its whole time on screen.
function fight(size: 2 | 3 = 2) {
  const team = (names: readonly string[]) => names.slice(0, size).map((n) => ({ character: characterId(n), xp: 1 }));
  const world = createMatch({
    simVersion: 183,
    seed: 5,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: true },
    chapter: 1,
    difficulty: 1,
    p1: team(['fiara', 'pax', 'treenoc']),
    p2: team(['curomo', 'echo', 'cyclonius']),
  });
  for (let i = 0; i < 100; i++) step(world, [0, 0]);
  const view = createRenderView(world);
  return { world, view, stage: assistStageView(view, () => assistView(world.state)) };
}

const onScreen = (view: RenderView): number[] => {
  const ids: number[] = [];
  view.forEachCharacter((c: RenderCharacter) => {
    if ((c.flags & (EntityFlag.benched | EntityFlag.dead)) === 0) ids.push(c.id);
  });
  return ids;
};

describe('assistStageView', () => {
  it('shows the two point heroes before a call', () => {
    const { view, stage } = fight();
    expect(onScreen(stage)).toEqual(onScreen(view));
    expect(onScreen(stage)).toHaveLength(2);
  });

  it('shows a called partner for as long as it is out, then drops it', () => {
    const { world, view, stage } = fight();
    step(world, [Cmd.assist, 0]);
    const partner = assistView(world.state)[0]?.assistant ?? -1;
    expect(partner).toBeGreaterThanOrEqual(0);
    let shownTicks = 0;
    for (let i = 0; i < 200 && (assistView(world.state)[0]?.assistant ?? -1) === partner; i++) {
      expect(onScreen(stage)).toContain(partner);
      expect(onScreen(view)).not.toContain(partner); // the HUD's view still lists it on the bench
      shownTicks++;
      step(world, [0, 0]);
    }
    expect(shownTicks).toBeGreaterThan(12);
    expect(onScreen(stage)).not.toContain(partner);
    expect(onScreen(stage)).toHaveLength(2);
  });

  it('keeps the rest of the view', () => {
    const { view, stage } = fight();
    expect(stage.tick).toBe(view.tick);
    expect(stage.arcade()).toBeDefined();
  });
});

describe('assistsStillOut', () => {
  // Calls the partner, waits, then knocks out the hero in play: the knockout auto-swap brings the called partner in (2v2)
  // while the sim ends the call only after the knockout hit-stop.
  const chips = (size: 2 | 3, wait: number) => {
    const { world, view } = fight(size);
    step(world, [Cmd.assist, 0]);
    const partner = assistView(world.state)[0]?.assistant ?? -1;
    for (let i = 0; i < wait; i++) step(world, [0, 0]);
    world.state.hp[view.arcade()?.active(0) ?? -1] = 0;
    const read = () => ({
      raw: assistChips(assistView(world.state), undefined, [size > 2])[0]?.text,
      shown: assistChips(assistsStillOut(view, assistView(world.state)), undefined, [size > 2])[0]?.text,
      partnerIn: view.arcade()?.active(0) === partner,
    });
    const ticks: ReturnType<typeof read>[] = [];
    for (let i = 0; i < 80; i++) {
      step(world, [0, 0]);
      ticks.push(read());
    }
    return ticks;
  };

  it.each([[2, 2], [2, 20], [3, 2], [3, 20]] as const)('team of %i, KO %i ticks after the call: never ASSIST IN or ON about the hero now in play', (size, wait) => {
    const swapped = chips(size, wait).filter((t) => t.partnerIn);
    expect(swapped.length).toBeGreaterThan(0);
    for (const t of swapped) expect(t.shown).not.toMatch(/ASSIST (IN|ON)/);
  });

  it('the case is real: the sim still lists the call while its assistant fights', () => {
    expect(chips(2, 2).some((t) => t.partnerIn && t.raw === 'ASSIST IN')).toBe(true);
  });

  it('keeps a call that is really out', () => {
    const { world, view } = fight();
    step(world, [Cmd.assist, 0]);
    const teams = assistView(world.state);
    expect(teams[0]?.assistant).toBeGreaterThanOrEqual(0);
    expect(assistsStillOut(view, teams)).toEqual(teams);
  });

  it('is what the Arena hands the HUD', () => {
    expect(arenaSource).toContain('this.arcadeHud.assist = assistsStillOut(view, assistView(this.world.state));');
  });
});
