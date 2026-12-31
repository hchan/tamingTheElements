import { describe, expect, it } from 'vitest';
import { RoundPhase, StatusId, SwapBlock, type RenderActionBar, type RenderArcade, type RenderView } from '@core/index';
import { MagicSpell, elementalSpell } from '@core/lazy-index';
import { FREEZE_MISS_LINE, FreezePresses } from './freeze-refusal';
import { TRAP_ANSWER_TICKS } from './trap-refusal';

const kinds = Array.from({ length: 64 }, (_, k) => k);
const FREEZE = kinds.find((k) => elementalSpell(k) === MagicSpell.Freeze) ?? -1;
const OTHER = kinds.find((k) => elementalSpell(k) !== MagicSpell.Freeze) ?? -1;
const PRESSED = 100;
const MAGIC = 2000;
const LATE = TRAP_ANSWER_TICKS + 1;

function fight(kind = FREEZE) {
  const now = { tick: PRESSED, hero: 0, phase: RoundPhase.fight as number, block: 0, readyTick: 0, silenced: false };
  const arcade = {
    get gameTick() { return now.tick; },
    get phase() { return now.phase; },
    active: () => now.hero,
    swapBlock: () => now.block,
  } as unknown as RenderArcade;
  const bar = () => ({ tick: now.tick, elemental: { name: 'Cleanse', kind, readyTick: now.readyTick } }) as unknown as RenderActionBar;
  const view = {
    actionBar: bar,
    forEachStatus: (_: number, f: (s: { id: number }) => void) => { if (now.silenced) f({ id: StatusId.silenced }); },
  } as unknown as RenderView;
  const presses = new FreezePresses();
  const press = (magic: number | undefined): void => { presses.watch(arcade, bar(), 0, magic); };
  /** The answer `ticks` after the press. */
  const after = (ticks: number, inputDelay = 0): string | undefined => {
    now.tick = PRESSED + ticks;
    return presses.due(view, arcade, 0, MAGIC, inputDelay);
  };
  return { now, press, after };
}

describe('FreezePresses', () => {
  it('says the foe cannot be frozen, once, after the sim has had its ticks', () => {
    const f = fight();
    f.press(MAGIC);
    expect(f.after(TRAP_ANSWER_TICKS)).toBeUndefined();
    expect(f.after(LATE)).toBe(FREEZE_MISS_LINE);
    expect(f.after(LATE + 1)).toBeUndefined();
  });

  it('waits out the input delay online', () => {
    const f = fight();
    f.press(MAGIC);
    expect(f.after(LATE, 4)).toBeUndefined();
    expect(f.after(LATE + 4, 4)).toBe(FREEZE_MISS_LINE);
  });

  it.each([
    ['the Freeze was cast', { readyTick: 500 }],
    ['the hero tagged out', { hero: 1 }],
    ['the fight stopped', { phase: -1 }],
    ['the hero is stunned', { block: SwapBlock.stun }],
    ['the hero is mid attack', { block: SwapBlock.busy }],
    ['the hero is silenced', { silenced: true }],
  ])('says nothing when %s', (_why, change) => {
    const f = fight();
    f.press(MAGIC);
    Object.assign(f.now, change);
    expect(f.after(LATE)).toBeUndefined();
  });

  it('a press lost to a stun does not swallow the next one', () => {
    const f = fight();
    f.press(MAGIC);
    f.now.block = SwapBlock.stun;
    f.after(1);
    f.now.block = 0;
    f.now.tick = PRESSED;
    f.press(MAGIC);
    expect(f.after(LATE)).toBe(FREEZE_MISS_LINE);
  });

  it('does not watch a Cleanse, or a press with magic off', () => {
    const cleanse = fight(OTHER);
    cleanse.press(MAGIC);
    expect(cleanse.after(LATE)).toBeUndefined();
    const off = fight();
    off.press(undefined);
    expect(off.after(LATE)).toBeUndefined();
  });
});
