import { describe, expect, it } from 'vitest';
import { GEM_T, GEM_TEAM_BASE, GEMS_LENGTH, GemT, type RenderView } from '@core/index';
import { GEM_BUFF_TICKS, GEM_POWERUPS } from '../app/gem-powerups';
import { GEM_CHIP_WORD, gemBuffChip } from './gem-buff-chip';
import { collectStatusChips } from './status-icons';

const FIRE = 1;
const block = (team: number, kind: number, until: number): Int32Array => {
  const g = new Int32Array(GEMS_LENGTH);
  g[GEM_TEAM_BASE + team * GEM_T + GemT.active] = kind + 1;
  g[GEM_TEAM_BASE + team * GEM_T + GemT.until] = until;
  return g;
};

describe('gemBuffChip', () => {
  it('shows the active buff with a word and ticks left', () => {
    expect(gemBuffChip(block(0, 2, 600), 0, FIRE, 0)).toMatchObject({ key: 'gem', label: 'GIANT', hostile: false, ticksLeft: 600, remaining: 1 });
  });
  it('drains the fraction as the clock runs', () => {
    expect(gemBuffChip(block(0, 2, 600), 0, FIRE, 300)?.remaining).toBe(0.5);
    expect(gemBuffChip(block(0, 2, 600), 0, FIRE, 599)?.remaining).toBeCloseTo(1 / GEM_BUFF_TICKS);
  });
  it('reports the steady flag under reduced motion', () => {
    expect(gemBuffChip(block(0, 2, 600), 0, FIRE, 0, true)?.steady).toBe(true);
    expect(gemBuffChip(block(0, 2, 600), 0, FIRE, 0)?.steady).toBe(false);
  });
  it('is hidden with no buff, an ended buff, the other team, no block or no element', () => {
    expect(gemBuffChip(new Int32Array(GEMS_LENGTH), 0, FIRE, 0)).toBeNull();
    expect(gemBuffChip(block(0, 2, 600), 0, FIRE, 600)).toBeNull();
    expect(gemBuffChip(block(0, 2, 600), 1, FIRE, 0)).toBeNull();
    expect(gemBuffChip(undefined, 0, FIRE, 0)).toBeNull();
    expect(gemBuffChip(block(0, 2, 600), 0, 0, 0)).toBeNull();
  });
  it('has a chip word for every power-up', () => {
    for (const list of Object.values(GEM_POWERUPS)) for (const p of list) expect(GEM_CHIP_WORD[p.id], p.id).toMatch(/^[A-Z]{4,}$/);
  });
});

describe('gem chip in collectStatusChips', () => {
  const view = (tick: number): RenderView =>
    ({ tick, forEachStatus: () => undefined, actionBar: () => ({ tick }), arcade: () => ({ stage: FIRE, rooted: () => false, stunned: () => false, rootLeft: () => 0, rootImmuneLeft: () => 0, stunLeft: () => 0, mireLeft: () => 0, guarding: () => false, invulnerable: () => false, weather: 0, weatherLeft: 0 }) }) as unknown as RenderView;
  const run = (tick: number, gems?: Int32Array) => collectStatusChips(view(tick), 0, 1, 'fire', 0, false, undefined, 0, undefined, gems);
  it('adds a word-and-seconds chip that drains, and nothing without the block', () => {
    const g = block(0, 2, 600);
    expect(run(0, g).map((c) => c.text)).toEqual(['▲ GIANT 12s']);
    expect(run(300, g)[0]?.remaining).toBe(0.5);
    expect(run(600, g)).toEqual([]);
    expect(run(0)).toEqual([]);
  });
  it('leaves the chip off a partner of another element, whom the team power-up does nothing for', () => {
    const chips = collectStatusChips(view(0), 0, 2, 'water', 0, false, undefined, 0, undefined, block(0, 2, 600));
    expect(chips).toEqual([]);
  });
});
