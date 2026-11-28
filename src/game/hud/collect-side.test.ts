import { describe, expect, it } from 'vitest';
import { EntityFlag, type RenderCharacter, type RenderView } from '@core/index';
import { collectSide } from './bars';

function ch(id: number, team: number, flags: number, hp = 50): RenderCharacter {
  return { id, team, flags, sprite: `s${String(id)}`, element: 'fire', hp, maxHp: 100, restCap: 80 } as unknown as RenderCharacter;
}
const viewOf = (list: RenderCharacter[]): RenderView => ({ forEachCharacter: (fn: (c: RenderCharacter) => void) => { list.forEach(fn); } }) as unknown as RenderView;

describe('collectSide', () => {
  const view = viewOf([
    ch(0, 0, 0), ch(1, 0, EntityFlag.benched), ch(2, 0, EntityFlag.dead, 0),
    ch(3, 1, 0), ch(4, 1, EntityFlag.benched | EntityFlag.dead, 0),
  ]);

  it('picks the one unbenched, living fighter as active', () => {
    expect(collectSide(view, 0).active?.id).toBe(0);
    expect(collectSide(view, 1).active?.id).toBe(3);
  });

  it('puts benched and dead teammates on the bench in entity order', () => {
    expect(collectSide(view, 0).bench.map((c) => c.id)).toEqual([1, 2]);
    expect(collectSide(view, 1).bench.map((c) => c.id)).toEqual([4]);
  });

  it('decodes the dead and benched flags into booleans', () => {
    const [b, d] = collectSide(view, 0).bench;
    expect([b?.benched, b?.dead, d?.benched, d?.dead]).toEqual([true, false, false, true]);
  });

  it('has no active fighter when the whole team is benched, and none for an empty team', () => {
    const allOut = viewOf([ch(0, 0, EntityFlag.benched)]);
    expect(collectSide(allOut, 0).active).toBeUndefined();
    expect(collectSide(allOut, 1)).toEqual({ team: 1, active: undefined, bench: [] });
  });

  it('keeps the first of two unbenched fighters as active and benches nothing', () => {
    const s = collectSide(viewOf([ch(7, 0, 0), ch(8, 0, 0)]), 0);
    expect(s.active?.id).toBe(7);
    expect(s.bench).toEqual([]);
  });
});
