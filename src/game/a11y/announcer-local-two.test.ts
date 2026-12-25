import { describe, expect, it } from 'vitest';
import { METER_BARS, SimEventKind, StatusId, TrapKind, TrapReason } from '@core/index';
import { ev } from './a11y-event-kit';
import { LOW_HEALTH, LowHealthWatch, announcementsFor, lowHealthOf } from './announcer';

/** Entity 0 is Player 1's hero, entity 1 Player 2's. */
const teamOf = (id: number): number => id;
const nameOf = (id: number): string => (id === 0 ? 'Pax' : 'Fiara');
const said = (localTwo: boolean, magic: boolean, ...events: Parameters<typeof announcementsFor>[0]): string[] =>
  announcementsFor(events, teamOf, nameOf, undefined, magic, 0, localTwo).map((a) => a.text);
/** Every line of one event told for each team in turn, with two players at one screen. */
const both = (make: (team: number) => ReturnType<typeof ev>, magic = false): string[] => [0, 1].flatMap((team) => said(true, magic, make(team)));

describe('announcer lines with two players at one screen', () => {
  it('names the player for tags, defeats and supers', () => {
    expect(both((team) => ev(SimEventKind.swapped, { team, to: team }))).toEqual(['Player 1 tagged in Pax.', 'Player 2 tagged in Fiara.']);
    expect(both((team) => ev(SimEventKind.died, { team }))).toEqual(["Player 1's elemental was defeated.", "Player 2's elemental was defeated."]);
    expect(both((team) => ev(SimEventKind.superStarted, { caster: team, superId: 0 }))).toEqual([
      expect.stringMatching(/^Player 1's super: /), expect.stringMatching(/^Player 2's super: /),
    ]);
  });

  it('names who sends in the next hero after a defeat', () => {
    const lines = said(true, false, ev(SimEventKind.died, { team: 1 }), ev(SimEventKind.swapped, { team: 1, to: 1 }));
    expect(lines[1]).toBe('Player 2 sends in Fiara.');
  });

  it('says Super ready and burning for both players, each under its own key', () => {
    const full = (team: number): ReturnType<typeof ev> => ev(SimEventKind.meterLevel, { team, bars: METER_BARS });
    expect(both(full)).toEqual(['Player 1: super ready.', 'Player 2: super ready.']);
    const burn = (id: number): ReturnType<typeof ev> => ev(SimEventKind.otPulse, { status: StatusId.burning, heal: 0, id });
    expect(both(burn)).toEqual(['Player 1 is burning.', 'Player 2 is burning.']);
    for (const make of [full, burn]) {
      const keys = [0, 1].flatMap((t) => announcementsFor([make(t)], teamOf, nameOf, undefined, false, 0, true).map((a) => a.key));
      expect(new Set(keys).size).toBe(2);
    }
  });

  it('names the owner of a trap at every step, armed and expired included', () => {
    const trap = (kind: ReturnType<typeof ev>['kind'], extra: Record<string, number> = {}) => (team: number): ReturnType<typeof ev> =>
      ev(kind, { team, trap: TrapKind.spike, ...extra });
    for (const make of [trap(SimEventKind.trapPlaced), trap(SimEventKind.trapArmed), trap(SimEventKind.trapTriggered, { reason: TrapReason.timeout })]) {
      expect(both(make)).toEqual([expect.stringMatching(/^Player 1's /), expect.stringMatching(/^Player 2's /)]);
    }
    expect(both(trap(SimEventKind.trapTriggered, { trap: TrapKind.minion, reason: TrapReason.timeout }))).toEqual([
      expect.stringMatching(/^Player 1's .* ran out\.$/), expect.stringMatching(/^Player 2's .* ran out\.$/),
    ]);
  });

  it('names the player for Cleanse, gems and elementals', () => {
    expect(both((team) => ev(SimEventKind.cleanse, { team, cleared: 0 }))).toEqual([
      'Player 1 cleansed, nothing was on them.', 'Player 2 cleansed, nothing was on them.',
    ]);
    const scatter = said(true, false,
      ev(SimEventKind.trapTriggered, { team: 0, trap: TrapKind.minion, reason: TrapReason.broken }),
      ev(SimEventKind.cleanse, { team: 1, cleared: 1 }));
    expect(scatter).toEqual([expect.stringMatching(/^Player 2 cleansed 1 debuff and scattered Player 1's /)]);
    expect(both((team) => ev(SimEventKind.gemTaken, { team, element: 1, power: -1 }))).toEqual([
      expect.stringMatching(/^Player 1's .* gem fizzled\.$/), expect.stringMatching(/^Player 2's .* gem fizzled\.$/),
    ]);
    expect(both((team) => ev(SimEventKind.elementalCast, { team, element: 2 }), true)).toEqual([
      expect.stringMatching(/^Player 1's .*: Player 2 is rooted\.$/), expect.stringMatching(/^Player 2's .*: Player 1 is rooted\.$/),
    ]);
  });

  it('keeps the one-player words', () => {
    const lines = said(false, false,
      ev(SimEventKind.died, { team: 1 }),
      ev(SimEventKind.meterLevel, { team: 1, bars: METER_BARS }),
      ev(SimEventKind.otPulse, { status: StatusId.burning, heal: 0, id: 1 }),
      ev(SimEventKind.trapArmed, { team: 1, trap: TrapKind.spike }),
      ev(SimEventKind.cleanse, { team: 0, cleared: 0 }));
    expect(lines).toEqual(['Enemy elemental defeated.', 'You cleansed, nothing was on you.']);
  });
});

describe('low health for two players', () => {
  it('names the player, under a key each', () => {
    expect([lowHealthOf(0).text, lowHealthOf(1).text]).toEqual(['Player 1: low health.', 'Player 2: low health.']);
    expect(lowHealthOf(1).key).not.toBe(lowHealthOf(0).key);
    expect(lowHealthOf(0).important).toBe(LOW_HEALTH.important);
  });

  it('gives Player 2 a watch of its own with the same thresholds', () => {
    const watch = new LowHealthWatch(0.5, 0.6);
    expect(watch.update(0.4)).toBe(true);
    expect(watch.playerTwo.update(0.4)).toBe(true);
    expect(watch.playerTwo.update(0.4)).toBe(false);
    expect(watch.playerTwo).toBe(watch.playerTwo);
  });
});
