import { describe, expect, it } from 'vitest';
import type { RenderCharacter, RenderView } from '@core/index';
import { EntityFlag } from '@core/index';
import {
  BAR_LINE,
  BAR_LINE_MAX,
  BAR_TOP_PADDING,
  BENCH_LINE,
  BENCH_LINE_MAX,
  BENCH_SPRITE,
  CRITICAL_AT,
  HURT_BELOW,
  collectSide,
} from './bars';

function ch(id: number, team: number, flags = 0, hp = 50): RenderCharacter {
  return { id, team, flags, hp, maxHp: 100, restCap: 80, sprite: 's' + String(id), element: 'fire' } as unknown as RenderCharacter;
}
function fakeView(list: RenderCharacter[]): RenderView {
  return { forEachCharacter: (fn: (c: RenderCharacter) => void) => { list.forEach(fn); } } as unknown as RenderView;
}

describe('collectSide', () => {
  it('picks the first live unbenched character as active and the rest as bench in order', () => {
    const view = fakeView([
      ch(0, 0),
      ch(1, 0, EntityFlag.benched),
      ch(2, 0, EntityFlag.dead),
      ch(3, 1),
      ch(4, 0),
    ]);
    const side = collectSide(view, 0);
    expect(side.team).toBe(0);
    expect(side.active?.id).toBe(0);
    expect(side.bench.map((b) => b.id)).toEqual([1, 2]);
    expect(side.bench.map((b) => [b.benched, b.dead])).toEqual([[true, false], [false, true]]);
  });

  it('ignores other teams and returns no active when nobody is live', () => {
    const side = collectSide(fakeView([ch(0, 1), ch(1, 0, EntityFlag.dead)]), 0);
    expect(side.active).toBeUndefined();
    expect(side.bench).toHaveLength(1);
  });

  it('copies the display fields', () => {
    const a = collectSide(fakeView([ch(7, 0, 0, 33)]), 0).active;
    expect(a).toEqual({ id: 7, sprite: 's7', element: 'fire', hp: 33, maxHp: 100, restCap: 80, dead: false, benched: false });
  });
});

describe('bars constants', () => {
  it('keeps the bar line geometry consistent', () => {
    expect(BAR_LINE_MAX).toBe(BAR_LINE + 1);
    expect(BENCH_LINE).toBe(BENCH_LINE_MAX - 1);
    expect(BENCH_LINE_MAX).toBe(BAR_LINE_MAX - 4);
    expect(BENCH_SPRITE).toBe((100 - BAR_LINE - BAR_TOP_PADDING) / 2);
    expect(CRITICAL_AT).toBeLessThan(HURT_BELOW);
  });
});
