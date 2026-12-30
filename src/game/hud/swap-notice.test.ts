import { CHARACTERS, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, SIM_VERSION, SwapBlock, type CharacterId } from '@core/index';
import { MAGIC_SPELLS, MagicSpell } from '@core/lazy-index';
import { describe, expect, it } from 'vitest';
import { arcadeAvatar, AVATAR_SIZE, mainBar, sideOffset } from './bars';
import { NOTICE_INSET_X, NOTICE_MS, NOTICE_SPOT, chargeNotice, elementalNotice, noticeAlpha, playerLine, swapRefusalLine, swapSeconds, swapSlotOf, SWAP_BUSY_LINE, SWAP_BUSY_TICKS, busySwapDue, twoPlayerSpot, twoPlayerStunY, cleanseNotice, orbsLine } from './swap-notice';

describe('notice spots', () => {
  it('a single player keeps the line where it was', () => {
    expect(NOTICE_SPOT).toEqual({ x: NOTICE_INSET_X, y: 604, originX: 0 });
  });

  it('local two-player puts each line on its own side, clear of Player 2\'s readout', () => {
    expect(twoPlayerSpot(0, 565)).toEqual({ x: NOTICE_INSET_X, y: 555, originX: 0 });
    expect(twoPlayerSpot(1, 565)).toEqual({ x: 1280 - NOTICE_INSET_X, y: 555, originX: 1 });
    expect(playerLine(0, 'Hold Super')).toBe('Player 1: Hold Super');
    expect(playerLine(1, 'Hold Super')).toBe('Player 2: Hold Super');
  });

  it('local two-player gives the stun line its own row above the refusal lines', () => {
    expect(twoPlayerStunY(565)).toBe(517);
  });
});

describe('swapRefusalLine', () => {
  const B = SwapBlock;
  it('never prints NaN or Infinity for a non-finite or negative time', () => {
    expect(swapSeconds(NaN)).toBe('0.0s');
    expect(swapSeconds(-5)).toBe('0.0s');
    expect(swapSeconds(Infinity)).toBe('0.0s');
    expect(swapRefusalLine(B.cooldown, NaN)).not.toContain('NaN');
    expect(swapRefusalLine(B.cooldown, Infinity)).not.toContain('Infinity');
  });

  it('says nothing when only busy (or nothing) refuses the swap', () => {
    expect(swapRefusalLine(0, 0)).toBeUndefined();
    expect(swapRefusalLine(B.busy, 0)).toBeUndefined();
  });

  it('names the cooldown left, rounded up to a tenth', () => {
    expect(swapRefusalLine(B.cooldown, 150)).toBe('Swap ready in 3.0s');
    expect(swapRefusalLine(B.cooldown, 1)).toBe('Swap ready in 0.1s');
    expect(swapRefusalLine(B.cooldown, 0)).toBe('Swap ready in 0.1s');
    expect(swapSeconds(48)).toBe('1.0s');
    expect(swapRefusalLine(B.busy | B.cooldown, 90)).toBe('Swap ready in 1.8s');
  });

  it('names a running assist call, ahead of the cooldown', () => {
    expect(swapRefusalLine(B.assisting, 0)).toBe("Can't swap: assist running");
    expect(swapRefusalLine(B.assisting | B.cooldown, 90)).toBe("Can't swap: assist running");
    expect(swapRefusalLine(B.assisting | B.frozen, 0)).toBe("Can't swap: assist running");
  });

  it('prefers the harder refusals over the cooldown', () => {
    expect(swapRefusalLine(B.frozen | B.cooldown, 90)).toBe('Swap ready in 1.8s');
    expect(swapRefusalLine(B.stun | B.cooldown, 90)).toBe("Can't swap: stunned");
    expect(swapRefusalLine(B.wait | B.frozen, 0)).toBe("Can't swap: round not started");
    expect(swapRefusalLine(B.noTarget | B.wait, 0)).toBe("Can't swap: no partner to tag in");
    expect(swapRefusalLine(B.noActive, 0)).toBe("Can't swap: no partner to tag in");
  });

  it('finds the pressed slot', () => {
    expect(swapSlotOf(Cmd.swap3 | Cmd.up)).toBe(2);
    expect(swapSlotOf(Cmd.up)).toBe(-1);
    expect(swapSlotOf(Cmd.swap1 | Cmd.swap2)).toBe(0);
  });
});

describe('noticeAlpha', () => {
  it('holds steady, then fades, then ends', () => {
    expect(noticeAlpha(0, false)).toBe(1);
    const mid = noticeAlpha(NOTICE_MS - 150, false);
    expect(mid).toBe(0.5);
    expect(mid).toBeLessThan(1);
    expect(noticeAlpha(NOTICE_MS, false)).toBe(0);
  });

  it('does not fade with reduced motion', () => {
    expect(noticeAlpha(NOTICE_MS - 50, true)).toBe(1);
    expect(noticeAlpha(NOTICE_MS, true)).toBe(0);
  });
});

describe('arcadeAvatar', () => {
  it('sits at the outer end of each main bar with the same gap, level with its top edge', () => {
    const a0 = arcadeAvatar(0);
    const a1 = arcadeAvatar(1);
    const b0 = mainBar(sideOffset(0));
    const b1 = mainBar(sideOffset(1));
    expect(b0.minX - (a0.x + AVATAR_SIZE)).toBe(a1.x - b1.maxX);
    expect(a0.y).toBe(a1.y);
    expect(a0.y).toBe(b0.y - b0.line / 2);
    expect(a0.size).toBe(AVATAR_SIZE);
  });
});

describe('chargeNotice', () => {
  const go = { fighting: true, chargeIn: 0, blocked: undefined };

  it('says nothing when the charge would start', () => {
    expect(chargeNotice(go)).toBeUndefined();
  });

  it('names why a charge does nothing, hardest reason first', () => {
    expect(chargeNotice({ ...go, fighting: false, chargeIn: -1 })).toBe("Can't charge: round not started");
    expect(chargeNotice({ ...go, chargeIn: -1 })).toBe("Can't charge: ranged hero");
    expect(chargeNotice({ ...go, chargeIn: 120, blocked: 'stunned' })).toBe("Can't charge: stunned");
    expect(chargeNotice({ ...go, chargeIn: 120 })).toBe('Charge ready in 2.4s');
  });
});

describe('elementalNotice', () => {
  it('names the ability and the seconds left while it cools, and says nothing when it would cast', () => {
    const gale = { name: 'Gale', kind: 4, readyTick: 220 };
    expect(elementalNotice(true, 100, gale)).toBe('Gale ready in 2.4s');
    expect(elementalNotice(true, 220, gale)).toBeUndefined();
    expect(elementalNotice(false, 100, gale)).toBeUndefined();
    expect(elementalNotice(true, 100, undefined)).toBe('No element ability for this hero');
  });

  // Kinds: 1 fire (Ember, 1 orb), 2 water (Freeze, 2), 3 earth (Stoneskin, 1), 4 air (Gale, 1).
  const ready = (name: string, kind: number) => ({ name, kind, readyTick: 0 });

  it('with magic on, says how many orbs a press short of them needs; water is Freeze', () => {
    expect(elementalNotice(true, 0, ready('Ember', 1), 999)).toBe('Ember needs 1 orb');
    expect(elementalNotice(true, 0, ready('Cleanse', 2), 1999)).toBe('Freeze needs 2 orbs');
    expect(elementalNotice(true, 0, ready('Stoneskin', 3), 0)).toBe('Stoneskin needs 1 orb');
    expect(elementalNotice(true, 0, ready('Gale', 4), 999)).toBe('Gale needs 1 orb');
  });

  it('with magic on, says nothing when the pool pays the cost', () => {
    expect(elementalNotice(true, 0, ready('Ember', 1), 1000)).toBeUndefined();
    expect(elementalNotice(true, 0, ready('Cleanse', 2), 2000)).toBeUndefined();
    expect(elementalNotice(true, 0, ready('Stoneskin', 3), 1000)).toBeUndefined();
    expect(elementalNotice(true, 0, ready('Gale', 4), 1000)).toBeUndefined();
  });

  it('names the cooldown before the orbs, as the sim checks them, and calls water Freeze only with magic on', () => {
    const water = { name: 'Cleanse', kind: 2, readyTick: 100 };
    expect(elementalNotice(true, 0, water, 0)).toBe('Freeze ready in 2.0s');
    expect(elementalNotice(true, 0, water, 3000)).toBe('Freeze ready in 2.0s');
    expect(elementalNotice(true, 0, water)).toBe('Tidecall ready in 2.0s');
    expect(elementalNotice(true, 100, water)).toBeUndefined();
  });

  it('keeps the round and no-ability answers with magic on', () => {
    expect(elementalNotice(false, 0, ready('Gale', 4), 0)).toBeUndefined();
    expect(elementalNotice(true, 0, undefined, 0)).toBe('No element ability for this hero');
  });

  it.each([
    [true, 1000, undefined],
    [true, 0, 'Remove needs 1 orb'],
    [false, undefined, 'No element ability for this hero'],
  ] as const)('answers a void hero from the real view (magic on: %s, pool %s)', (withMagic, magic, line) => {
    const hero = CHARACTERS.find((c) => c.element === 'void')?.id as CharacterId;
    const view = createRenderView(createMatch({
      simVersion: SIM_VERSION, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
      p1: [{ character: hero, xp: 1 }], p2: [{ character: hero, xp: 1 }],
    }));
    expect(elementalNotice(true, 0, view.actionBar(0)?.elemental, magic)).toBe(line);
  });

  it('never shows a banned word', () => {
    for (const [i, name] of ['Ember', 'Cleanse', 'Stoneskin', 'Gale'].entries()) {
      expect(elementalNotice(true, 0, ready(name, i + 1), 0)).not.toMatch(/classic|arcade|ruleset|capture/i);
    }
  });
});

describe('busy swap line', () => {
  it('has a busy line for refusals the bits cannot explain', () => {
    expect(SWAP_BUSY_LINE).toBe("Can't tag right now");
    expect(SWAP_BUSY_TICKS).toBe(3);
  });
  it('is due only after more than the grace game ticks', () => {
    expect(busySwapDue(-1, 100, 3)).toBe(false);
    expect(busySwapDue(10, 13, 3)).toBe(false);
    expect(busySwapDue(10, 14, 3)).toBe(true);
    expect(busySwapDue(10, 5, 3)).toBe(false);
  });
});

describe('NOTICE_INSET_X', () => {
  it('keeps the refusal line at least 24 design px off the left screen edge (QA r126)', () => {
    expect(NOTICE_INSET_X).toBeGreaterThanOrEqual(24);
  });
});

describe('cleanseNotice (orbs)', () => {
  const free = { lockLeft: 0, partner: false, supportIn: 0 };
  it('says nothing with magic off, or when the pool pays', () => {
    expect(cleanseNotice(free, undefined)).toBeUndefined();
    expect(cleanseNotice(free, MAGIC_SPELLS[MagicSpell.Cleanse].cost)).toBeUndefined();
  });
  it('names the orbs a press short of them needs, solo and partner Cleanse alike', () => {
    expect(cleanseNotice(free, 0)).toBe(orbsLine('Cleanse', MagicSpell.Cleanse, 0));
    expect(cleanseNotice({ ...free, partner: true }, 0)).toBe(orbsLine('Cleanse', MagicSpell.PartnerCleanse, 0));
    expect(cleanseNotice(free, 0)).toBe('Cleanse needs 1 orb');
  });
  it('names the lock before the orbs, and for a partner Cleanse the longer of the lock and the support wait', () => {
    expect(cleanseNotice({ ...free, lockLeft: 100 }, 0)).toBe('Cleanse ready in 2.0s');
    expect(cleanseNotice({ lockLeft: 50, partner: true, supportIn: 150 }, 0)).toBe('Cleanse ready in 3.0s');
    expect(cleanseNotice({ ...free, supportIn: 150 }, 0)).toBe('Cleanse needs 1 orb');
  });
  it('counts the wait down for a press the pool could pay', () => {
    const paid = MAGIC_SPELLS[MagicSpell.Cleanse].cost;
    expect(cleanseNotice({ ...free, lockLeft: 100 }, paid)).toBe('Cleanse ready in 2.0s');
    expect(cleanseNotice({ lockLeft: 0, partner: true, supportIn: 150 }, paid)).toBe('Cleanse ready in 3.0s');
    expect(cleanseNotice({ ...free, supportIn: 150 }, paid)).toBeUndefined(); // the support pool does not pace a self Cleanse
    expect(cleanseNotice({ ...free, lockLeft: 100 }, undefined)).toBeUndefined();
  });
});
