import { describe, expect, it, vi } from 'vitest';
import { Cmd, SimEventKind, type RenderActionBar, type SimEvent } from '@core/index';
import { announcementsFor } from '../a11y/announcer';
import { buildSlots, DEFAULT_KEY_LABELS, slotTip, type ArcadeBar } from '../hud/action-bar';
import { REAL_TRAP_FLAGS, signatureTrapName, trapTextOfElement } from '../hud/kit-names';
import { DEFAULT_BINDINGS } from '../platform/input/bindings';
import { commonAbilities } from '@ui/screens/guide-data';
import { heroProfile } from '@ui/screens/hero-info';
import { enabledSignatureHeroes, REAL_SIGNATURE_FLAGS, signatureTrapVariants } from '@ui/screens/signature-traps';

/**
 * Wispera's Mote Swarm in words with the sim's minion flag mocked off (it ships on since SIM_VERSION 184), so the switch stays safe
 * to turn back: every place a player reads about her ability says Gust, her element's trap, and nothing says Mote Swarm. The
 * shipped words are in mote-swarm-words-on.test.ts.
 */
vi.mock('../../core/data/arcade-minions', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  MINIONS_ENABLED: false,
}));

const bar: RenderActionBar = {
  tick: 100, abilities: [], capture: undefined, swaps: [], swapReadyTick: 0, swapCooldownTicks: 250,
  trap: { readyTick: 0, cooldownTicks: 500, count: 0, max: 2 },
  elemental: { name: 'Gale', kind: 4, readyTick: 0, cooldownTicks: 100, activeUntil: 0 },
};
const arc: ArcadeBar = { meter: 0, weatherCharge: 0, guard: 0, guarding: false, dashIn: 0, chargeIn: -1, cleanseIn: 0, keepCharge: false, hero: 'wispera' };

describe('Mote Swarm words while it is switched off', () => {
  const trapSlot = buildSlots(bar, DEFAULT_KEY_LABELS, arc).find((s) => s.kind === 'trap');

  it('the action bar box and its tip still say Gust', () => {
    expect(trapSlot?.note).toBe('Gust 0/2');
    expect(trapSlot?.trapName).toBeUndefined();
    expect(slotTip({ kind: 'trap', cmd: Cmd.trap, element: 4 })).toEqual({ title: 'Gust', text: trapTextOfElement(4) });
    expect(signatureTrapName('wispera')).toBeUndefined();
  });

  it('the box still counts to two', () => {
    const out = { ...bar, trap: { readyTick: 0, cooldownTicks: 500, count: 1, max: 2 } };
    expect(buildSlots(out, DEFAULT_KEY_LABELS, arc).find((s) => s.kind === 'trap')?.note).toBe('Gust 1/2');
  });

  it('the hero panel still says Gust and Help lists no swarm', () => {
    expect(heroProfile('wispera' as Parameters<typeof heroProfile>[0]).trap?.name).toBe('Gust');
    expect(enabledSignatureHeroes()).not.toContain('wispera');
    expect(JSON.stringify(commonAbilities(DEFAULT_BINDINGS))).not.toMatch(/Mote Swarm|Familiar/);
    expect(JSON.stringify(signatureTrapVariants(enabledSignatureHeroes()))).not.toContain('Mote Swarm');
  });

  it('both flag maps carry the switch, off', () => {
    expect(REAL_TRAP_FLAGS.motes).toBe(false);
    expect(REAL_SIGNATURE_FLAGS.motes).toBe(false);
  });

  it('a spoken line about her element trap says Gust', () => {
    const e = { kind: SimEventKind.trapPlaced, sourceId: 0, trap: 4, team: 0 } as unknown as SimEvent;
    expect(announcementsFor([e], () => 0, () => undefined, () => 'wispera').map((l) => l.text)).toEqual(['Your Gust placed.']);
  });
});
