import { describe, expect, it } from 'vitest';
import { METER_BARS, SimEventKind, StatusId, TrapKind } from '@core/index';
import { ev } from './a11y-event-kit';
import { announcementsFor } from './announcer';

/** Entity 0 is team 0's hero, entity 1 team 1's. */
const teamOf = (id: number): number => id;
const said = (side: 0 | 1 | undefined, ...events: Parameters<typeof announcementsFor>[0]): string[] =>
  announcementsFor(events, teamOf, undefined, undefined, false, side).map((a) => a.text);

describe('announcer lines from the local side', () => {
  const events = [
    ev(SimEventKind.matchEnded, { winner: 1, won0: 1, won1: 2 }),
    ev(SimEventKind.died, { team: 1 }),
    ev(SimEventKind.otPulse, { status: StatusId.burning, heal: 0, id: 1 }),
    ev(SimEventKind.meterLevel, { team: 1, bars: METER_BARS }),
    ev(SimEventKind.trapPlaced, { team: 1, trap: TrapKind.spike }),
    ev(SimEventKind.cleanse, { team: 1, cleared: 1 }),
  ];

  it('tells side 1 about its own things as its own', () => {
    expect(said(1, ...events)).toEqual([
      'Victory. You won the match. Rounds 2 to 1.',
      'Your elemental was defeated.',
      'You are burning.',
      'Super ready.',
      expect.stringMatching(/^Your .* placed\.$/),
      'You cleansed 1 debuff.',
    ]);
  });

  it('keeps side 0 (the default) as before', () => {
    for (const side of [0, undefined] as const) {
      expect(said(side, ...events)).toEqual([
        'Defeat. You lost the match. Rounds 1 to 2.',
        'Enemy elemental defeated.',
        expect.stringMatching(/^Enemy .* placed\.$/),
        'Enemy cleansed 1 debuff.',
      ]);
    }
  });

  it('a trapArmed (no team) is mine when side 1 owns it', () => {
    const armed = { ...ev(SimEventKind.trapArmed, { trap: TrapKind.spike }), sourceId: 1 };
    expect(said(1, armed)[0]).toMatch(/^Your .* is armed\.$/);
    expect(said(0, armed)).toEqual([]);
  });
});

describe('announcementsFor in a local two-player match', () => {
  it('names the match winner instead of telling Player 2 they were defeated', () => {
    const line = (winner: number): string | undefined =>
      announcementsFor([ev(SimEventKind.matchEnded, { winner, won0: 1, won1: 2 })], teamOf, undefined, undefined, false, 0, true)[0]?.text;
    expect(line(1)).toBe('Player 2 wins the match. Rounds 1 to 2.');
    expect(line(0)).toBe('Player 1 wins the match. Rounds 1 to 2.');
    expect(line(-1)).toBe('The match ended in a draw. Rounds 1 to 2.');
  });
});
