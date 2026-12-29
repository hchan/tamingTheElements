import { LUMINANCE_PHASES, METER_BARS, SimEventKind, StatusId, TrapKind, TrapReason } from '@core/index';
import { describe, expect, it } from 'vitest';
import { luminancePhaseLabel } from '../hud/luminance-chip';
import { ev } from './a11y-event-kit';
import { Announcer, announcementsFor, LOW_HEALTH, MATCH_START, MATCH_START_ONLINE, tagNotReady } from './announcer';

// Mirrors src/ui/forbidden-words-testkit (src/game may not import src/ui: game-layering): CLAUDE.md "Player-facing words".
const FORBIDDEN_WORDS_RE = /\b(classic|arcade|ruleset|capture)\b/i;

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const kinds = Object.values(SimEventKind);
const teams = [0, 1];
const winners = [-1, 0, 1];
const elements = range(1, 5);
const traps = range(1, 5);
const reasons = Object.values(TrapReason);
const bars = range(0, METER_BARS);

/** Every extra-field combination worth trying for one event kind (a superset: unused fields are ignored). */
function variants(): ReturnType<typeof ev>[] {
  const out: ReturnType<typeof ev>[] = [];
  for (const kind of kinds) {
    for (const team of teams) {
      for (const winner of winners) out.push(ev(kind, { team, winner, won0: 1, won1: 2 }), ev(kind, { team, winner }));
      for (const element of elements) out.push(ev(kind, { team, element, caster: 0, to: 1, from: 0 }));
      for (const trap of traps) for (const reason of reasons) out.push(ev(kind, { team, trap, reason }));
      for (const bar of bars) out.push(ev(kind, { team, bars: bar, cleared: bar % 2, superId: 1 }));
      for (const phase of range(0, LUMINANCE_PHASES.length)) out.push(ev(kind, { team, phase }));
      for (const heal of [0, 1]) out.push(ev(kind, { id: team, status: StatusId.burning, amount: 1, source: 1, heal }));
    }
  }
  return out;
}

describe('announcer texts carry no banned player words', () => {
  const texts = new Set<string>();
  const nameOf = (): string => 'Pax';
  for (const e of variants()) {
    for (const a of announcementsFor([e], (id) => (id === 0 ? 0 : 1), nameOf, () => 'pax')) texts.add(a.text);
  }
  for (const a of [MATCH_START, LOW_HEALTH, tagNotReady(51)]) if (a) texts.add(a.text);

  it('collects a broad set of distinct texts', () => {
    expect(texts.size).toBeGreaterThanOrEqual(20);
  });
  it('none matches a forbidden word, undefined or NaN', () => {
    for (const t of texts) {
      expect(t, t).not.toMatch(FORBIDDEN_WORDS_RE);
      expect(t, t).not.toMatch(/undefined|NaN/);
    }
  });
});

describe('the day phase line', () => {
  const lines = (phase: number) => announcementsFor([ev(SimEventKind.luminancePhase, { phase })]);

  it('reads each phase as the chip words it, politely and low', () => {
    expect(lines(2)).toEqual([{ key: 'dayPhase2', text: 'Noon: Fire favoured.', important: false, low: true }]);
    LUMINANCE_PHASES.forEach((_, i) => { expect(lines(i)[0]?.text).toBe(`${luminancePhaseLabel(i) ?? ''}.`); });
    expect(lines(LUMINANCE_PHASES.length)).toEqual([]);
  });

  it('is said once when a rollback or hit-stop moves the event, and again for the next phase', () => {
    const said: string[] = [];
    let now = 0;
    const announcer = new Announcer((text) => said.push(text), () => now);
    for (const phase of [2, 2, 3]) {
      for (const a of lines(phase)) announcer.say(a);
      now += 2000;
      announcer.flush();
    }
    expect(said).toEqual(['Noon: Fire favoured.', 'Afternoon: Fire favoured.']);
  });
});

describe('the armed trap line agrees with the trap name', () => {
  const armed = (hero: string, localTwo: boolean): string | undefined =>
    announcementsFor([{ ...ev(SimEventKind.trapArmed, { trap: TrapKind.spike }), sourceId: 0 }], () => 0, undefined, () => hero, false, 0, localTwo)[0]?.text;

  it('says "are" for a plural name and "is" for a singular one', () => {
    expect(armed('pax', false)).toBe('Your Grave Tusks are armed.');
    expect(armed('pax', true)).toBe("Player 1's Grave Tusks are armed.");
    expect(armed('sindarosa', false)).toBe('Your Ashen Maw is armed.');
  });
});

describe('the match start line', () => {
  it('names the pause key only where a match can be paused', () => {
    expect(MATCH_START.text).toBe('Match started. Press Shift P to pause.');
    expect(MATCH_START_ONLINE.text).toBe('Match started.');
  });
});
