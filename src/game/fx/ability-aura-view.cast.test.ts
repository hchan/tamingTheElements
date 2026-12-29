import { describe, expect, it } from 'vitest';
import { StatusId, type RenderCharacter, type RenderView } from '@core/index';
import { fakeScene } from './terrain-view-testkit';
import { abilityFxState, mountAbilityAuraView } from './ability-aura-view';

// Pins what tests/e2e/ability-fx.spec.ts used to check in a browser (ideas/done/e2e-ability-fx-unit-pinned-1222.md).
function setup(reduced: boolean) {
  const chars = [{ id: 0, team: 0, flags: 1, x: 200, y: 300, w: 80, h: 80, dir: 1 } as RenderCharacter];
  const statuses: Record<number, number[]> = { 0: [] };
  let ready = 100;
  const view = {
    tick: 100,
    arcade: () => undefined,
    actionBar: (team: number) => (team === 0 ? { abilities: [{ sprite: 'fireHeal', readyTick: ready }] } : undefined),
    forEachCharacter: (visit: (c: RenderCharacter) => void) => { chars.forEach(visit); },
    forEachStatus: (id: number, visit: (s: { id: number }) => void) => { (statuses[id] ?? []).forEach((s) => { visit({ id: s }); }); },
  } as unknown as RenderView;
  const arena = fakeScene();
  mountAbilityAuraView(arena.scene, view, () => reduced);
  return {
    scene: arena.scene,
    frame: () => { arena.events.emit('postupdate', 0, 16); },
    setStatus: (s: number[]) => { statuses[0] = s; },
    cast: () => { ready += 300; },
    /** An online correction that puts the same cast a few ticks later. */
    shift: () => { ready += 3; },
  };
}

describe('ability aura view: cast fx the e2e spec used to check', () => {
  it('reduced motion still draws the Rock Armour aura', () => {
    const t = setup(true);
    t.setStatus([StatusId.rockArmour]);
    t.frame();
    expect(abilityFxState(t.scene)?.auras.map((a) => a.kind)).toContain('rockArmour');
  });

  it('a HEAL word pops over the caster when the Fire Heal slot goes on cooldown, even at full HP', () => {
    const t = setup(false);
    t.frame();
    expect(abilityFxState(t.scene)?.pops).toEqual([]);
    t.cast();
    t.frame();
    expect(abilityFxState(t.scene)?.pops.map((p) => p.word)).toContain('HEAL');
  });

  it('a cast an online rollback moves a few ticks pops once', () => {
    const t = setup(false);
    t.frame();
    t.cast();
    t.frame();
    t.shift();
    t.frame();
    expect(abilityFxState(t.scene)?.pops.map((p) => p.word)).toEqual(['HEAL']);
  });
});
