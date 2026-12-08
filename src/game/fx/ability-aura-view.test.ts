import { describe, expect, it } from 'vitest';
import { StatusId, type RenderCharacter, type RenderView } from '@core/index';
import { fakeScene } from './terrain-view-testkit';
import { abilityFxState, mountAbilityAuraView } from './ability-aura-view';

function setup(statuses: Record<number, number[]>) {
  const chars = Object.keys(statuses).map((id) => ({ id: Number(id), team: Number(id), flags: 1, x: 200 + 300 * Number(id), y: 300, w: 80, h: 80, dir: 1 }) as RenderCharacter);
  const view = {
    tick: 100,
    arcade: () => undefined,
    actionBar: () => undefined,
    forEachCharacter: (visit: (c: RenderCharacter) => void) => { chars.forEach(visit); },
    forEachStatus: (id: number, visit: (s: { id: number }) => void) => { (statuses[id] ?? []).forEach((s) => { visit({ id: s }); }); },
  } as unknown as RenderView;
  const arena = fakeScene();
  return {
    arena,
    mount: () => { mountAbilityAuraView(arena.scene, view, () => false); },
    frame: () => { arena.events.emit('postupdate', 0, 16); },
  };
}

describe('ability aura view probe', () => {
  it('is undefined before mount, defined after mount and a frame, undefined after shutdown', () => {
    const t = setup({ 0: [StatusId.rockArmour] });
    expect(abilityFxState(t.arena.scene)).toBeUndefined();
    t.mount();
    expect(abilityFxState(t.arena.scene)).toEqual(expect.objectContaining({ auras: expect.any(Array) as unknown }));
    t.frame();
    expect(abilityFxState(t.arena.scene)?.auras).toHaveLength(1);
    t.arena.events.emit('shutdown');
    expect(abilityFxState(t.arena.scene)).toBeUndefined();
  });

  it('is undefined after destroy too and stops drawing', () => {
    const t = setup({ 0: [StatusId.adrenaline] });
    t.mount();
    t.arena.events.emit('destroy');
    expect(abilityFxState(t.arena.scene)).toBeUndefined();
    const before = t.arena.made.length;
    t.frame();
    expect(t.arena.made.length).toBe(before);
  });

  it('draws one aura per active ability status', () => {
    const t = setup({ 0: [StatusId.rockArmour, StatusId.fireDance], 1: [StatusId.adrenaline] });
    t.mount();
    t.frame();
    expect(abilityFxState(t.arena.scene)?.auras).toEqual([
      { id: 0, kind: 'rockArmour', shape: 'plates' },
      { id: 0, kind: 'fireDance', shape: 'flames' },
      { id: 1, kind: 'adrenaline', shape: 'chevrons' },
    ]);
  });

  it('draws no aura for a status that has none', () => {
    const t = setup({ 0: [9999] });
    t.mount();
    t.frame();
    expect(abilityFxState(t.arena.scene)?.auras).toEqual([]);
  });

  it('forgets an aura when its status ends', () => {
    const statuses: Record<number, number[]> = { 0: [StatusId.rockArmour] };
    const t = setup(statuses);
    t.mount();
    t.frame();
    expect(abilityFxState(t.arena.scene)?.auras).toHaveLength(1);
    statuses[0] = [];
    t.frame();
    expect(abilityFxState(t.arena.scene)?.auras).toHaveLength(0);
  });
});
