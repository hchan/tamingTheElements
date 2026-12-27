import { describe, expect, it } from 'vitest';
import { CLEANSE_MINION_DAMAGE, MINION_HERO_ROWS, MINION_ROWS, MINIONS_ENABLED } from './arcade-minions';
import { TrapKind } from './arcade-traps';
import { MOTE_SWARM_NAME, MOTE_SWARM_OWNER, MOTE_SWARM_SHOWN, SIGNATURE_TRAP_TEXT, TRAP_DESCRIPTIONS, TRAP_NAMES } from './text-ids';

/** The Mote Swarm words, held to the sim's own numbers (trap-minion.ts, cleanse.ts). */
describe('Mote Swarm text', () => {
  const row = MINION_ROWS[MINION_HERO_ROWS[MOTE_SWARM_OWNER] ?? 0];

  it('is named Mote Swarm, in the trap table and on its owner', () => {
    expect(MOTE_SWARM_NAME).toBe('Mote Swarm');
    expect(TRAP_NAMES[TrapKind.minion]).toBe(MOTE_SWARM_NAME);
    expect(SIGNATURE_TRAP_TEXT[MOTE_SWARM_OWNER]?.name).toBe(MOTE_SWARM_NAME);
    expect(TRAP_DESCRIPTIONS[TrapKind.minion]).toBe(SIGNATURE_TRAP_TEXT[MOTE_SWARM_OWNER]?.effect);
  });

  it('belongs to the one minion hero and is shown only with the sim flag', () => {
    expect(Object.keys(MINION_HERO_ROWS)).toEqual([MOTE_SWARM_OWNER]);
    expect(MOTE_SWARM_SHOWN).toBe(MINIONS_ENABLED);
  });

  it('says the sim numbers: cost, lifetime, drain and the damage that ends it', () => {
    if (!row) throw new Error('no Mote Swarm row');
    // It drains on every strikeEvery-th tick after arming; the tick its life runs out ends it before any strike.
    const drain = Math.floor((row.life - 1) / row.strikeEvery) * row.damage;
    expect([row.steal, row.chase]).toEqual([1, 1]);
    expect(SIGNATURE_TRAP_TEXT[MOTE_SWARM_OWNER]?.effect).toBe(
      `Costs ${String(row.tithe)} health: a swarm chases the foe for ${String(row.life / 50)} s and drains up to ${String(drain)} of their health into you, ending early if attacks deal it ${String(row.hp)} damage (a Tidal Wave and most traps pass over it), they Cleanse while it is on them, or you are knocked out.`,
    );
  });

  it('a Cleanse does remove it: one cast takes all its hit points', () => {
    expect(CLEANSE_MINION_DAMAGE).toBeGreaterThanOrEqual(row?.hp ?? Infinity);
  });

  it('uses no banned player-facing words', () => {
    expect(`${MOTE_SWARM_NAME} ${SIGNATURE_TRAP_TEXT[MOTE_SWARM_OWNER]?.effect ?? ''}`).not.toMatch(/\b(classic|arcade|ruleset|capture)\b/i);
  });
});
