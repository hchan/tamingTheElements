import { describe, expect, it } from 'vitest';
import { METER_BAR, RoundPhase } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import {
  FINAL_PULSE_SCALE, RoundAnnouncer, finalSecondsActive, finalSecondsLine, timerPulse, timerStyle,
} from './round-announcer';

const F = RoundPhase.fight;

describe('final seconds cue', () => {
  it('turns on at 500 ticks and stays off at 501, outside a fight, and before round 1', () => {
    expect(finalSecondsActive(501, F, 1)).toBe(false);
    expect(finalSecondsActive(500, F, 1)).toBe(true);
    expect(finalSecondsActive(0, F, 2)).toBe(true);
    expect(finalSecondsActive(300, RoundPhase.intro, 1)).toBe(false);
    expect(finalSecondsActive(300, RoundPhase.roundEnd, 1)).toBe(false);
    expect(finalSecondsActive(300, F, 0)).toBe(false);
  });

  it('keeps the sudden-death word and the low colour rules', () => {
    expect(timerStyle(500, true).text).toBe('SUDDEN\n10');
    expect(finalSecondsActive(500, F, 3)).toBe(true);
  });

  it('pulses the timer, and reduced motion or an inactive cue holds it at 1', () => {
    expect(timerPulse(0, true, false)).toBe(1);
    expect(timerPulse(25, true, false)).toBeCloseTo(1 + FINAL_PULSE_SCALE);
    expect(timerPulse(75, true, false)).toBeCloseTo(1 + FINAL_PULSE_SCALE);
    expect(timerPulse(25, true, true)).toBe(1);
    expect(timerPulse(25, false, false)).toBe(1);
  });
});

describe('final seconds screen-reader line', () => {
  const run = (a: { round: number; phase: number; timer: number; meter: [number, number] }[]): Announcement[] => {
    const lines: Announcement[] = [];
    const an = new RoundAnnouncer({ banner: () => undefined, say: (l) => { lines.push(l); } });
    for (const x of a) an.finalSeconds(x);
    return lines;
  };

  it('says nothing before the window and once per round inside it', () => {
    const lines = run([
      { round: 1, phase: F, timer: 501, meter: [0, 0] },
      { round: 1, phase: F, timer: 500, meter: [0, 0] },
      { round: 1, phase: F, timer: 499, meter: [0, 0] },
      { round: 2, phase: F, timer: 400, meter: [0, 0] },
    ]);
    expect(lines.map((l) => l.text)).toEqual(['Final seconds.', 'Final seconds.']);
  });

  it('adds Super ready at one bar or more of the player team', () => {
    expect(run([{ round: 1, phase: F, timer: 450, meter: [METER_BAR, 0] }])[0]?.text).toBe('Final seconds. Super ready.');
    expect(run([{ round: 1, phase: F, timer: 450, meter: [METER_BAR - 1, 3000] }])[0]?.text).toBe('Final seconds.');
    expect(finalSecondsLine(true)).toContain('Super ready');
  });
});
