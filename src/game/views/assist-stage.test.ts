import { describe, expect, it } from 'vitest';
import { Cmd, DEFAULT_SIM_FLAGS, EntityFlag, assistView, characterId, createMatch, createRenderView, step, type RenderCharacter, type RenderView } from '@core/index';
import { assistStageView } from './assist-stage';

// The sim keeps a called partner `benched` (FUN-DESIGN 2.31b), and the body layers hide a benched hero: without the stage view
// the assist was invisible for its whole time on screen.
function fight() {
  const world = createMatch({
    simVersion: 183,
    seed: 5,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: true },
    chapter: 1,
    difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }, { character: characterId('pax'), xp: 1 }],
    p2: [{ character: characterId('curomo'), xp: 1 }, { character: characterId('echo'), xp: 1 }],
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
