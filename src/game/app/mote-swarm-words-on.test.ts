import { describe, expect, it, vi } from 'vitest';
import { Cmd, MINION_HERO_ROWS, MINION_ROWS, SIGNATURE_TRAP_TEXT, SimEventKind, TrapKind, TrapReason, type RenderActionBar, type SimEvent } from '@core/index';
import { announcementsFor } from '../a11y/announcer';
import { TRAP_WORDS } from '../fx/trap-fx';
import { buildSlots, DEFAULT_KEY_LABELS, slotTip, type ArcadeBar } from '../hud/action-bar';
import { DEFAULT_BINDINGS } from '../platform/input/bindings';
import { commonAbilities } from '@ui/screens/guide-data';
import { heroProfile } from '@ui/screens/hero-info';

/** The same places with the sim's minion flag on (mocked in this file only; the shipped flag stays false): all say Mote Swarm. */
vi.mock('../../core/data/arcade-minions', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  MINIONS_ENABLED: true,
}));

const bar: RenderActionBar = {
  tick: 100, abilities: [], capture: undefined, swaps: [], swapReadyTick: 0, swapCooldownTicks: 250,
  trap: { readyTick: 0, cooldownTicks: 500, count: 0, max: 2 },
  elemental: { name: 'Gale', kind: 4, readyTick: 0, cooldownTicks: 100, activeUntil: 0 },
};
const arc: ArcadeBar = { meter: 0, weatherCharge: 0, guard: 0, guarding: false, dashIn: 0, chargeIn: -1, cleanseIn: 0, keepCharge: false, hero: 'wispera' };
const effect = SIGNATURE_TRAP_TEXT.wispera?.effect;

describe('Mote Swarm words once it is switched on', () => {
  const trapSlot = buildSlots(bar, DEFAULT_KEY_LABELS, arc).find((s) => s.kind === 'trap');

  it('the action bar box and its tip say Mote Swarm and what it does', () => {
    expect(trapSlot?.note).toMatch(/^Mote Swarm /);
    expect(slotTip({ kind: 'trap', cmd: Cmd.trap, element: 4, ...(trapSlot?.trapName ? { trapName: trapSlot.trapName } : {}), ...(trapSlot?.trapText ? { trapText: trapSlot.trapText } : {}) })).toEqual({ title: 'Mote Swarm', text: effect });
  });

  it('the box counts against her own cap, the sim constant, not the two of a planted trap', () => {
    const cap = MINION_ROWS[MINION_HERO_ROWS.wispera ?? 0]?.cap;
    expect(cap).toBe(1);
    expect(trapSlot?.note).toBe(`Mote Swarm 0/${String(cap)}`);
    const out = { ...bar, trap: { readyTick: 0, cooldownTicks: 500, count: 1, max: 2 } };
    expect(buildSlots(out, DEFAULT_KEY_LABELS, arc).find((s) => s.kind === 'trap')?.note).toBe('Mote Swarm full');
    expect(buildSlots(out, DEFAULT_KEY_LABELS, { ...arc, hero: 'zephra' }).find((s) => s.kind === 'trap')?.note).toBe('Gust 1/2');
  });

  it('the hero panel and Help say it too', () => {
    const trap = heroProfile('wispera' as Parameters<typeof heroProfile>[0]).trap;
    expect([trap?.name, trap?.description]).toEqual(['Mote Swarm', effect]);
    const help = JSON.stringify(commonAbilities(DEFAULT_BINDINGS));
    expect(help).toContain('Mote Swarm');
    expect(help).not.toContain('Familiar');
  });

  it('the marker word says Mote Swarm', () => {
    expect(TRAP_WORDS[6]).toBe('Mote Swarm');
  });

  /** The swarm moves and never "arms", so it has its own words for coming out and for each way of ending. */
  const spoken = (kind: number, team: number, reason?: number): string[] => {
    const e = { kind, sourceId: team, trap: TrapKind.minion, team, ...(reason === undefined ? {} : { reason }) } as unknown as SimEvent;
    return announcementsFor([e], (id) => (id === team ? team : 0), () => undefined, () => 'wispera').map((l) => l.text);
  };

  it.each([[0, 'Your'], [1, 'Enemy']])('says the swarm of team %i is loose, was scattered or faded', (team, who) => {
    expect(spoken(SimEventKind.trapPlaced, team)).toEqual([`${who} Mote Swarm is loose.`]);
    expect(spoken(SimEventKind.trapTriggered, team, TrapReason.broken)).toEqual([`${who} Mote Swarm was scattered.`]);
    expect(spoken(SimEventKind.trapTriggered, team, TrapReason.doused)).toEqual([`${who} Mote Swarm faded.`]);
  });

  it('says your own swarm ran out, and nothing for the foe running out or for arming', () => {
    expect(spoken(SimEventKind.trapTriggered, 0, TrapReason.timeout)).toEqual(['Your Mote Swarm ran out.']);
    expect(spoken(SimEventKind.trapTriggered, 1, TrapReason.timeout)).toEqual([]);
    expect(announcementsFor([{ kind: SimEventKind.trapArmed, sourceId: 0, trap: TrapKind.minion } as unknown as SimEvent], () => 0, () => undefined, () => 'wispera')).toEqual([]);
  });

  /** The sim scatters the swarm before it emits the Cleanse, both in one tick's batch. `by` cleanses, the other team owns the swarm. */
  const cleansed = (by: 0 | 1, cleared: number, side: 0 | 1 = 0): string[] => {
    const owner = 1 - by;
    const events = [
      { kind: SimEventKind.trapTriggered, sourceId: owner, trap: TrapKind.minion, team: owner, reason: TrapReason.broken },
      { kind: SimEventKind.cleanse, sourceId: by, team: by, cleared },
    ] as unknown as SimEvent[];
    return announcementsFor(events, (id) => id, () => undefined, () => 'wispera', false, side).map((l) => l.text);
  };

  it('a Cleanse that scatters the swarm says so, once, instead of "nothing was on you"', () => {
    expect(cleansed(0, 0)).toEqual(['You cleansed and scattered the enemy Mote Swarm.']);
    expect(cleansed(0, 2)).toEqual(['You cleansed 2 debuffs and scattered the enemy Mote Swarm.']);
    expect(cleansed(1, 0)).toEqual(['Enemy cleansed and scattered your Mote Swarm.']);
    expect(cleansed(1, 1)).toEqual(['Enemy cleansed 1 debuff and scattered your Mote Swarm.']);
    expect(cleansed(1, 0, 1)).toEqual(['You cleansed and scattered the enemy Mote Swarm.']);
  });

  it('a Cleanse keeps its own words when the swarm that ended was not scattered by it', () => {
    const cleanse = { kind: SimEventKind.cleanse, sourceId: 0, team: 0, cleared: 0 } as unknown as SimEvent;
    const gone = (team: number, reason: number): SimEvent => ({ kind: SimEventKind.trapTriggered, sourceId: team, trap: TrapKind.minion, team, reason }) as unknown as SimEvent;
    for (const other of [gone(1, TrapReason.timeout), gone(0, TrapReason.broken)]) {
      expect(announcementsFor([other, cleanse], (id) => id, () => undefined, () => 'wispera').map((l) => l.text)).toContain('You cleansed, nothing was on you.');
    }
  });

  it('another air hero keeps the Gust words', () => {
    const slot = buildSlots(bar, DEFAULT_KEY_LABELS, { ...arc, hero: 'zephra' }).find((s) => s.kind === 'trap');
    expect(slot?.note).toBe('Gust 0/2');
    expect(slotTip({ kind: 'trap', cmd: Cmd.trap, element: 4 }).title).toBe('Gust');
  });
});
