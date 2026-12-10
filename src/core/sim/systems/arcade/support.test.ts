import { describe, expect, it } from 'vitest';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { createMatch, type MatchSetup } from '../../match';
import { EntityFlag } from '../../state';
import type { SimWorld } from '../../world';
import { partnerId } from '../swap';
import { skipIntro } from './round-testkit';
import { SupportResult, startSupport, supportReadyAt } from './support';

function arcade(p1: string[]): SimWorld {
  const setup: MatchSetup = {
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: p1.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: ['pax'].map((c) => ({ character: characterId(c), xp: 1 })),
  };
  return skipIntro(createMatch(setup));
}

describe('support partner target (slice A)', () => {
  it('partnerId is the living bench partner, -1 in 1v1 or once the partner is down', () => {
    const w2 = arcade(['sindarosa', 'cyclonius']);
    expect(partnerId(w2, 0)).toBe(1);
    expect(partnerId(w2, 1)).toBe(-1);
    w2.state.flags[1] = (w2.state.flags[1] ?? 0) | EntityFlag.dead;
    expect(partnerId(w2, 0)).toBe(-1);
    expect(partnerId(arcade(['sindarosa']), 0)).toBe(-1);
  });

  it('a 1v1 support start is refused and refunded: the pool is not stamped', () => {
    const w = arcade(['sindarosa']);
    expect(startSupport(w, 0, 300)).toBe(SupportResult.noPartner);
    expect(supportReadyAt(w.state, 0)).toBe(0);
  });

  it('with a partner the pool is stamped, then refuses until it is ready; the pool is per team', () => {
    const w = arcade(['sindarosa', 'cyclonius']);
    expect(startSupport(w, 0, 300)).toBe(SupportResult.ok);
    expect(supportReadyAt(w.state, 0)).toBe(now(w.state) + 300);
    expect(supportReadyAt(w.state, 1)).toBe(0);
    expect(startSupport(w, 0, 300)).toBe(SupportResult.cooldown);
    expect(supportReadyAt(w.state, 0)).toBe(now(w.state) + 300);
  });
});
