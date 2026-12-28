import { describe, expect, it } from 'vitest';
import { ROUND_INTRO_TICKS, RoundPhase, SimEventKind, TICK_MS as CORE_TICK_MS, type SimEvent } from '@core/index';
import { announcementsFor, type Announcement } from '../a11y/announcer';
import {
  BANNER_IN_MS, FIGHT_BANNER_TICKS, FIGHT_CUT_TICKS, HOLD, PIP_INNER, PIP_STEP, ROUND_EVENT_KINDS, RoundAnnouncer, TICK_MS, TIMER_X, bannerScale, pipPairCentre, PIP_R, pips,
  LOW_TIMER_COLOR, TIMER_COLOR, TIMER_LOW_TICKS, timerLabel, timerStyle, type RoundSink, FINAL_PULSE_SCALE, PIP_Y, TIMER_Y,
} from './round-announcer';
import { hudBarRects } from './hud-bar-rects';

interface Shown {
  main: string;
  sub: string;
  from: number;
  until: number;
}

/** Fake sink: records every banner and live line. */
function fake(): { sink: RoundSink; banners: Shown[]; lines: Announcement[] } {
  const banners: Shown[] = [];
  const lines: Announcement[] = [];
  return {
    banners,
    lines,
    sink: {
      banner: (main, sub, from, until) => { banners.push({ main, sub, from, until }); },
      say: (line) => { lines.push(line); },
    },
  };
}

let seq = 0;
function ev(tick: number, kind: number, payload: Record<string, number> = {}): SimEvent {
  return { ...payload, tick, sourceId: 0, kind, seq: seq++ } as SimEvent;
}

const last = <T>(xs: readonly T[]): T | undefined => xs[xs.length - 1];

describe('FIGHT! banner length', () => {
  it('is gone within 0.6 s so it never overlaps the first hit', () => {
    expect(FIGHT_BANNER_TICKS * TICK_MS).toBeLessThanOrEqual(600);
  });
});

describe('FIGHT! banner contact cut', () => {
  it('a first hit while FIGHT! is up ends it FIGHT_CUT_TICKS later; a hit after it ran out, or a later one, changes nothing', () => {
    const f = fake();
    const a = new RoundAnnouncer(f.sink);
    a.consume([ev(91, SimEventKind.fight)]);
    a.consume([ev(100, SimEventKind.hitConfirmed)]);
    expect(last(f.banners)).toEqual({ main: 'FIGHT!', sub: '', from: 91, until: 100 + FIGHT_CUT_TICKS });
    const n = f.banners.length;
    a.consume([ev(101, SimEventKind.hitConfirmed)]);
    expect(f.banners).toHaveLength(n);
    // A hit late in the banner (inside the cut window) leaves it alone.
    const g = fake();
    const b = new RoundAnnouncer(g.sink);
    b.consume([ev(91, SimEventKind.fight), ev(91 + FIGHT_BANNER_TICKS - 2, SimEventKind.hitConfirmed)]);
    expect(g.banners).toHaveLength(1);
    // Hits during other banners are ignored.
    b.consume([ev(300, SimEventKind.ko, { team: 1 }), ev(301, SimEventKind.hitConfirmed)]);
    expect(last(g.banners)?.main).toBe('K.O.');
    expect(g.banners).toHaveLength(2);
  });
});

describe('RoundAnnouncer', () => {
  it('covers every round event: each one gives a banner and a live line (match end: the shared line with the score)', () => {
    const payloads: Readonly<Record<number, Record<string, number>>> = {
      [SimEventKind.roundStarted]: { round: 1 },
      [SimEventKind.ko]: { team: 1, perfect: 0 },
      [SimEventKind.roundEnded]: { winner: 0, won0: 1, won1: 0 },
      [SimEventKind.matchEnded]: { winner: 0, won0: 2, won1: 0 },
    };
    for (const kind of ROUND_EVENT_KINDS) {
      const f = fake();
      const e = ev(10, kind, payloads[kind]);
      new RoundAnnouncer(f.sink).consume([e]);
      expect(f.banners.length, `banner for kind ${String(kind)}`).toBe(1);
      expect(last(f.banners)?.main, `banner text for kind ${String(kind)}`).not.toBe('');
      const spoken = kind === SimEventKind.matchEnded ? announcementsFor([e]) : f.lines;
      expect(spoken.length, `live line for kind ${String(kind)}`).toBe(1);
    }
    expect(announcementsFor([ev(1, SimEventKind.matchEnded, { winner: 0, won0: 2, won1: 1 })])[0]?.text).toBe(
      'Victory. You won the match. Rounds 2 to 1.',
    );
    // Classic match ends have no round score.
    expect(announcementsFor([ev(1, SimEventKind.matchEnded, { winner: 1 })])[0]?.text).toBe('Defeat. You lost the match.');
  });

  it('plays a knockout round: ROUND 1 for the intro, FIGHT! for 1 s, K.O. with PERFECT, then the result', () => {
    const f = fake();
    const a = new RoundAnnouncer(f.sink);
    a.consume([ev(1, SimEventKind.roundStarted, { round: 1 })]);
    expect(last(f.banners)).toEqual({ main: 'ROUND 1', sub: '', from: 1, until: 2 + ROUND_INTRO_TICKS });
    expect(last(f.lines)).toEqual({ key: 'round1', text: 'Round 1.', important: false });
    a.consume([ev(91, SimEventKind.fight)]);
    expect(last(f.banners)).toEqual({ main: 'FIGHT!', sub: '', from: 91, until: 91 + FIGHT_BANNER_TICKS });
    expect(last(f.lines)).toEqual({ key: 'fight1', text: 'Fight!', important: true });
    a.consume([ev(400, SimEventKind.died, { team: 1 }), ev(400, SimEventKind.ko, { team: 1, perfect: 1 })]);
    expect(last(f.banners)).toEqual({ main: 'K.O.', sub: 'PERFECT', from: 400, until: HOLD });
    expect(last(f.lines)?.text).toBe('K.O. You knocked out the enemy. Perfect.');
    a.consume([ev(550, SimEventKind.roundEnded, { winner: 0, won0: 1, won1: 0 })]);
    expect(last(f.banners)).toEqual({ main: 'PERFECT', sub: 'YOU WIN ROUND 1', from: 550, until: HOLD });
    expect(last(f.lines)).toEqual({ key: 'roundEnded1', text: 'You win round 1. Rounds 1 to 0.', important: false, keep: true });
    // Hits and other events are not the announcer's.
    expect(f.banners).toHaveLength(4);
  });

  it('time over keeps TIME up with the result; a lost or drawn round says so; a double KO', () => {
    const f = fake();
    const a = new RoundAnnouncer(f.sink);
    a.consume([ev(1, SimEventKind.roundStarted, { round: 2 }), ev(91, SimEventKind.fight)]);
    a.consume([ev(4591, SimEventKind.timeOver), ev(4591, SimEventKind.roundEnded, { winner: 1, won0: 1, won1: 1 })]);
    expect(f.banners.slice(-2)).toEqual([
      { main: 'TIME', sub: '', from: 4591, until: HOLD },
      { main: 'TIME', sub: 'YOU LOSE ROUND 2', from: 4591, until: HOLD },
    ]);
    expect(f.lines.slice(-2).map((l) => [l.text, l.important])).toEqual([
      ['Time over.', true],
      ['You lose round 2. Rounds 1 to 1.', false],
    ]);
    // 1-1: the next round is the final one.
    a.consume([ev(4700, SimEventKind.roundStarted, { round: 3 })]);
    expect(last(f.banners)?.main).toBe('FINAL ROUND');
    expect(last(f.lines)?.text).toBe('Final round.');
    a.consume([ev(4800, SimEventKind.fight), ev(4900, SimEventKind.ko, { team: -1, perfect: 0 })]);
    expect(last(f.banners)).toMatchObject({ main: 'DOUBLE K.O.', sub: '' });
    expect(last(f.lines)?.text).toBe('Double K.O.');
    a.consume([ev(5050, SimEventKind.roundEnded, { winner: -1, won0: 2, won1: 2 })]);
    expect(last(f.banners)).toMatchObject({ main: 'DOUBLE K.O.', sub: 'ROUND 3 DRAW' });
    expect(last(f.lines)?.text).toBe('Round 3 is a draw. Rounds 2 to 2.');
    a.consume([ev(5110, SimEventKind.matchEnded, { winner: -1, won0: 2, won1: 2 })]);
    expect(last(f.banners)).toMatchObject({ main: 'DRAW', sub: '2 - 2', until: HOLD });
  });

  it('the player knocked out: K.O. without PERFECT; the match result banner', () => {
    const f = fake();
    const a = new RoundAnnouncer(f.sink);
    a.consume([ev(1, SimEventKind.roundStarted, { round: 1 }), ev(300, SimEventKind.ko, { team: 0, perfect: 0 })]);
    expect(last(f.lines)?.text).toBe('K.O. You were knocked out.');
    a.consume([ev(450, SimEventKind.roundEnded, { winner: 1, won0: 0, won1: 2 })]);
    expect(last(f.banners)).toMatchObject({ main: 'K.O.', sub: 'YOU LOSE ROUND 1' });
    a.consume([ev(510, SimEventKind.matchEnded, { winner: 1, won0: 0, won1: 2 })]);
    expect(last(f.banners)).toMatchObject({ main: 'DEFEAT', sub: '0 - 2' });
  });

  it('a flawless foe is not praise: no PERFECT banner or line on a round the player lost', () => {
    const f = fake();
    const a = new RoundAnnouncer(f.sink);
    a.consume([ev(1, SimEventKind.roundStarted, { round: 1 }), ev(300, SimEventKind.ko, { team: 0, perfect: 1 })]);
    expect(last(f.banners)).toMatchObject({ main: 'K.O.', sub: '' });
    expect(last(f.lines)?.text).not.toMatch(/perfect/i);
    a.consume([ev(450, SimEventKind.roundEnded, { winner: 1, won0: 0, won1: 1 })]);
    expect(last(f.banners)).toMatchObject({ main: 'K.O.', sub: 'YOU LOSE ROUND 1' });
  });

  it('delivers each event once (repeats and older events are skipped)', () => {
    const f = fake();
    const a = new RoundAnnouncer(f.sink);
    const start = ev(1, SimEventKind.roundStarted, { round: 1 });
    const fight = ev(91, SimEventKind.fight);
    a.consume([start, fight]);
    a.consume([start, fight]);
    expect(f.banners).toHaveLength(2);
    expect(f.lines).toHaveLength(2);
  });

  it('syncs to an intro already running when the view loads late (round 0 is the world before round 1)', () => {
    const f = fake();
    const a = new RoundAnnouncer(f.sink);
    a.sync({ round: 0, phase: RoundPhase.intro, roundsWon: [0, 0] }, 0);
    expect(last(f.banners)).toMatchObject({ main: 'ROUND 1', from: 0 });
    expect(f.lines).toHaveLength(0);
    // The round's own start keeps the banner (no second scale-in) and says the line.
    a.consume([ev(1, SimEventKind.roundStarted, { round: 1 })]);
    expect(last(f.banners)).toMatchObject({ main: 'ROUND 1', from: 0 });
    expect(f.lines).toHaveLength(1);
    const g = fake();
    new RoundAnnouncer(g.sink).sync({ round: 2, phase: RoundPhase.fight, roundsWon: [1, 0] }, 900);
    expect(g.banners).toHaveLength(0);
    new RoundAnnouncer(g.sink).sync({ round: 3, phase: RoundPhase.intro, roundsWon: [1, 1] }, 900);
    expect(last(g.banners)?.main).toBe('FINAL ROUND');
  });
});

describe('round HUD helpers', () => {
  it('banners scale in over 600 ms (ease-out from 2x); reduced motion keeps them still at 1x', () => {
    expect(bannerScale(0, false)).toBe(2);
    expect(bannerScale(BANNER_IN_MS / 2, false)).toBeCloseTo(1.25);
    expect(bannerScale(BANNER_IN_MS, false)).toBe(1);
    expect([0, 100, 600, 5000].map((ms) => bannerScale(ms, true))).toEqual([1, 1, 1, 1]);
  });
  it('the timer shows whole seconds left, two digits', () => {
    expect([4500, 4451, 4450, 500, 49, 1, 0, -5].map(timerLabel)).toEqual(['90', '90', '89', '10', '01', '01', '00', '00']);
  });
  it('the timer style adds the word SUDDEN and a magenta colour in sudden death, red only under 10 s otherwise', () => {
    expect(timerStyle(3000, false)).toMatchObject({ text: '60', color: TIMER_COLOR });
    expect(timerStyle(TIMER_LOW_TICKS, false)).toMatchObject({ text: '10', color: LOW_TIMER_COLOR });
    expect(timerStyle(TIMER_LOW_TICKS + 1, false).color).toBe(TIMER_COLOR);
    expect(timerStyle(3000, true)).toMatchObject({ text: 'SUDDEN\n60', color: '#c07ab0', px: 18 });
    expect(timerStyle(3000, true).color).not.toBe(timerStyle(500, false).color);
  });

  it.each([3000, 1450, 500, 0])('the sudden death timer (%i ticks) stays between the life bars and super meters and above the win pips', (ticks) => {
    const style = timerStyle(ticks, true);
    const lines = style.text.split('\n');
    // A generous model of a Phaser bold serif text box: 0.75 em per character, 1.15 em plus the 5 px stroke per line.
    const w = (Math.max(...lines.map((l) => l.length)) * 0.75 * style.px + 5) * (1 + FINAL_PULSE_SCALE);
    const h = lines.length * (Math.ceil(1.15 * style.px) + 5) + (lines.length - 1) * style.lineSpacing;
    const box = { x: TIMER_X - w / 2, y: TIMER_Y, w, h };
    for (const side of hudBarRects(true)) {
      for (const r of [side.life, side.super]) {
        if (!r) throw new Error('no arcade super meter');
        expect(box.x < r.x + r.w && r.x < box.x + box.w && box.y < r.y + r.h && r.y < box.y + box.h).toBe(false);
      }
    }
    expect(box.y + box.h).toBeLessThanOrEqual(PIP_Y - PIP_R - 2);
    expect(lines[0]).toBe('SUDDEN'); // the word, not only the colour
  });

  it('pips: two per team either side of the timer, filled once won', () => {
    expect(pips([1, 2])).toEqual([
      { x: TIMER_X - PIP_INNER, team: 0, won: true },
      { x: TIMER_X - PIP_INNER - PIP_STEP, team: 0, won: false },
      { x: TIMER_X + PIP_INNER, team: 1, won: true },
      { x: TIMER_X + PIP_INNER + PIP_STEP, team: 1, won: true },
    ]);
  });

  it('shows a SUDDEN DEATH banner and an assertive line when the sim says the round is sudden death', () => {
    const f = fake();
    new RoundAnnouncer(f.sink, () => true).consume([ev(500, SimEventKind.roundStarted, { round: 3 })]);
    expect(last(f.banners)?.main).toBe('SUDDEN DEATH');
    expect(last(f.lines)).toMatchObject({ key: 'round3', text: 'Sudden death. One hit may decide the match.', important: true });
    // Not sudden: the ordinary banners are untouched.
    const g = fake();
    new RoundAnnouncer(g.sink, () => false).consume([ev(500, SimEventKind.roundStarted, { round: 2 })]);
    expect(last(g.banners)?.main).toBe('ROUND 2');
  });

  it('syncs a late-loading view into a sudden-death intro', () => {
    const f = fake();
    new RoundAnnouncer(f.sink).sync({ round: 3, phase: RoundPhase.intro, roundsWon: [2, 2], sudden: true }, 700);
    expect(last(f.banners)).toMatchObject({ main: 'SUDDEN DEATH', from: 700 });
    expect(f.lines).toHaveLength(0);
  });
});

describe('pip size and captions', () => {
  it('draws 24 px pips that do not touch and pair-centres each side', () => {
    expect(PIP_R).toBeGreaterThanOrEqual(12);
    expect(PIP_STEP).toBeGreaterThan(2 * PIP_R);
    expect(pipPairCentre(0) + pipPairCentre(1)).toBe(2 * TIMER_X);
    const left = pips([0, 0]).filter((p) => p.team === 0).map((p) => p.x);
    expect(pipPairCentre(0)).toBe((Math.min(...left) + Math.max(...left)) / 2);
  });

  it('re-exports TICK_MS from core', () => {
    expect(TICK_MS).toBe(CORE_TICK_MS);
  });
});

describe('RoundAnnouncer in a local two-player match', () => {
  const run = (winner: 0 | 1): ReturnType<typeof fake> => {
    const f = fake();
    const a = new RoundAnnouncer(f.sink, undefined, undefined, true);
    a.consume([ev(1, SimEventKind.roundStarted, { round: 1 }), ev(400, SimEventKind.ko, { team: 1 - winner }), ev(550, SimEventKind.roundEnded, { winner, won0: 1 - winner, won1: winner })]);
    return f;
  };

  it('names the player who won, so Player 2 is not told they lost', () => {
    const f = run(1);
    expect(f.lines.map((l) => l.text)).toEqual(['Round 1.', 'K.O. Player 2 knocked out Player 1.', 'Player 2 wins round 1. Rounds 0 to 1.']);
    expect(last(f.banners)?.sub).toBe('PLAYER 2 WINS ROUND 1');
    const one = run(0);
    expect(one.lines[1]?.text).toBe('K.O. Player 1 knocked out Player 2.');
    expect(last(one.banners)?.sub).toBe('PLAYER 1 WINS ROUND 1');
  });

  it('names the match winner on the banner and keeps a draw a draw', () => {
    const f = fake();
    const a = new RoundAnnouncer(f.sink, undefined, undefined, true);
    a.consume([ev(10, SimEventKind.matchEnded, { winner: 1, won0: 0, won1: 2 })]);
    expect(last(f.banners)).toMatchObject({ main: 'PLAYER 2 WINS', sub: '0 - 2' });
    a.consume([ev(20, SimEventKind.matchEnded, { winner: -1, won0: 1, won1: 1 })]);
    expect(last(f.banners)?.main).toBe('DRAW');
  });
});
