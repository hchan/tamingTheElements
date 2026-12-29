// Scripted lock attempts under the live Arcade rules (tools/sim/lock-run.ts; ideas new-moves-endless-lock-check-1227, super-chain-damage-cap-1227).
// Nothing found locks a victim or shields an attacker for ever; repeated Supers do take most of a life in one lock.
import { describe, expect, it } from 'vitest';

import { arcadeLifePm } from '../../src/core/sim/arcade-numbers';
import { runLock, type LockSetup } from '../../tools/sim/lock-run';

const base = { where: 'mid', delay: 0, mash: false, victim: 'passive', ticks: 260 } as const;
const solo: LockSetup = { ...base, team0: ['fiara'], team1: ['pax'], loop: ['super'] };
/** An Orbs Ember between the Supers. */
const soloEmber: LockSetup = { ...solo, loop: ['super', 'elem'] };
/** The team Super chain (delayed hyper): a second Super queued while the first runs. */
const chain: LockSetup = { ...base, team0: ['brazgor', 'echo'], team1: ['pax', 'rokcore'], where: 'wall', loop: ['super'], delay: 6, mash: true, assist: 0 };

describe('scripted locks', () => {
  // The longest found by tools/sim/lock-search.ts were 72 locked and 83 untouchable game ticks (1.44 s and 1.66 s).
  it('the longest lock and untouchable stretch found stay short in game time', () => {
    const lock = runLock({ team0: ['hyalia'], team1: ['pax'], where: 'wall', loop: ['b', 'af', 'super'], delay: 10, mash: true, victim: 'block' });
    expect(lock.lockGame).toBeGreaterThan(40);
    expect(lock.lockGame).toBeLessThanOrEqual(80);
    const safe = runLock({ team0: ['sindarosa', 'echo'], team1: ['pax', 'rokcore'], where: 'wall', loop: ['bf', 'super', 'assist'], delay: 0, mash: false, victim: 'passive' });
    expect(safe.safeGame).toBeLessThan(100); // under the 150 ticks of one fade
  });

  it('a repeated Super lands in each of these setups', () => {
    for (const setup of [solo, soloEmber, chain]) expect(runLock(setup).lockDamagePct).toBeGreaterThan(20);
  });

  // Flag experimentalRunStunBreak, live since SIM_VERSION 192, so the comparison turns it off by hand: a victim that taps Run in a stun gets out of a plain loop, not out of Supers.
  it('with the stun break on, tapping Run shortens a plain lock and changes nothing under repeated Supers', () => {
    const off = { experimentalRunStunBreak: false };
    const simFlags = { experimentalRunStunBreak: true };
    const plain: LockSetup = { ...base, team0: ['hyalia'], team1: ['pax'], where: 'wall', loop: ['a', 'b'], victim: 'runTap', ticks: 400, meter: 0 };
    expect(runLock({ ...plain, simFlags: off }).lockGame).toBeGreaterThanOrEqual(20);
    expect(runLock({ ...plain, simFlags }).lockGame).toBeLessThanOrEqual(11);
    for (const setup of [solo, soloEmber, chain]) {
      const tapping: LockSetup = { ...setup, victim: 'runTap' };
      expect(runLock({ ...tapping, simFlags })).toEqual(runLock({ ...tapping, simFlags: off }));
    }
  });

  // The next Super still starts while the victim is stunned by the last one, so all of them land in one combo. In team
  // fights the Super combo life limit stops the damage (96 % without it). The percentage is of the smaller 2v2 bar: at most
  // 90 % of it, which is under 70 % of the victim's 1v1 life.
  it('the team Super chain takes no more than 90 % of a 2v2 life in one lock', () => {
    const chainPct = runLock(chain).lockDamagePct;
    expect(chainPct).toBeLessThanOrEqual(90);
    expect((chainPct * arcadeLifePm(1_000_000, 2, 'pax')) / 1_000_000).toBeLessThanOrEqual(70);
  });

  // On purpose: a limit in 1v1 put Sindarosa above 60 % wins (super-chain-damage-cap-1227), so 1v1 has none.
  it('1v1 has no limit: repeated Supers take 85 % and, with an Ember between them, 95 % of a life', () => {
    expect([solo, soloEmber].map((setup) => Math.round(runLock(setup).lockDamagePct))).toEqual([85, 95]);
  });

  // The values measured without the limit: the one-bar locks must not be reduced by it.
  it('one Super on one bar is not reduced by the limit', () => {
    expect([solo, soloEmber, chain].map((setup) => Math.round(runLock({ ...setup, meter: 1000 }).lockDamagePct))).toEqual([43, 43, 60]);
  });
});
