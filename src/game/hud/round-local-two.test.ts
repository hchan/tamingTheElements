import { describe, expect, it } from 'vitest';
import { METER_BAR, RoundPhase, SimEventKind, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { RoundAnnouncer } from './round-announcer';
import { resultCard, type ResultInput } from './round-result';
import { tagLine } from './tag-fx';

const ev = (kind: SimEvent['kind'], extra: Record<string, number>, seq: number): SimEvent => ({ ...extra, tick: 10, sourceId: 0, kind, seq });

/** One announcer fed a flawless round won by `winner`: its banners and spoken lines. */
function flawless(winner: 0 | 1, localTwo: boolean): { banners: string[]; lines: string[] } {
  const banners: string[] = [];
  const lines: string[] = [];
  const an = new RoundAnnouncer({ banner: (main, sub) => { banners.push(`${main}|${sub}`); }, say: (l) => { lines.push(l.text); } }, undefined, undefined, localTwo);
  an.consume([ev(SimEventKind.ko, { team: 1 - winner, perfect: 1 }, 0), ev(SimEventKind.roundEnded, { winner, won0: 1 - winner, won1: winner }, 1)]);
  return { banners, lines };
}

describe('PERFECT with two players at one screen', () => {
  it('praises whichever player won flawlessly', () => {
    for (const winner of [0, 1] as const) {
      const { banners, lines } = flawless(winner, true);
      expect(banners[0]).toBe('K.O.|PERFECT');
      expect(banners[1]).toBe(`PERFECT|PLAYER ${String(winner + 1)} WINS ROUND 0`);
      expect(lines[0]).toMatch(/Perfect\.$/);
    }
  });

  it('still praises only your own flawless win against the computer', () => {
    expect(flawless(1, false).banners[0]).toBe('K.O.|');
    expect(flawless(0, false).banners[0]).toBe('K.O.|PERFECT');
  });
});

describe('Super ready in the final seconds with two players', () => {
  const line = (meter: [number, number], localTwo: boolean): string => {
    const lines: Announcement[] = [];
    const an = new RoundAnnouncer({ banner: () => undefined, say: (l) => { lines.push(l); } }, undefined, undefined, localTwo);
    an.finalSeconds({ round: 1, phase: RoundPhase.fight, timer: 400, meter });
    return lines[0]?.text ?? '';
  };

  it('names whoever holds a full bar', () => {
    expect(line([0, METER_BAR], true)).toBe('Final seconds. Player 2: super ready.');
    expect(line([METER_BAR, METER_BAR], true)).toBe('Final seconds. Player 1: super ready. Player 2: super ready.');
    expect(line([0, 0], true)).toBe('Final seconds.');
  });

  it('keeps the one-player line', () => {
    expect(line([0, METER_BAR], false)).toBe('Final seconds.');
    expect(line([METER_BAR, 0], false)).toBe('Final seconds. Super ready.');
  });
});

describe('the result card when Player 2 wins', () => {
  const base: ResultInput = {
    round: 2, winner: 1, won: [0, 2], how: 'ko', perfect: true, healthPct: 0,
    tally: { dealt: 10, taken: 100, hits: 1, combo: 1, snags: 0, traps: 0, supers: 0 },
    player2: { healthPct: 40, tally: { dealt: 100, taken: 10, hits: 12, combo: 3, snags: 0, traps: 0, supers: 0 } },
  };

  it('wears the winning colour and calls the knockout perfect', () => {
    expect(resultCard(base)).toMatchObject({ tone: 'win', title: 'PLAYER 2 WINS', headline: 'PERFECT K.O.' });
    expect(resultCard(base).detail).toContain('Perfect knockout.');
    expect(resultCard({ ...base, round: 0 }).tone).toBe('win');
  });

  it('gives both players their own numbers, on the card and aloud', () => {
    const card = resultCard(base);
    expect(card.lines).toEqual(['HEALTH LEFT  P1 0%  /  P2 40%', 'DAMAGE DEALT  P1 10  /  P2 100', 'COMBO  P1 1 (1 HIT)  /  P2 3 (12 HITS)']);
    expect(card.detail).toBe('Perfect knockout. Health left: Player 1 0 percent, Player 2 40 percent. Damage dealt: Player 1 10, Player 2 100. Longest combo: Player 1 1, Player 2 3.');
  });

  it('adds one line of snags, traps and supers, by player, when there were any', () => {
    const card = resultCard({ ...base, tally: { ...base.tally, supers: 1 }, player2: { healthPct: 40, tally: { ...base.tally, snags: 1, traps: 2, supers: 2 } } });
    expect(card.lines).toHaveLength(4);
    expect(card.lines[3]).toBe('SNAGS P1 0 P2 1  /  TRAPS P1 0 P2 2  /  SUPERS P1 1 P2 2');
    expect(card.detail).toContain('Player 1: 1 super. Player 2: 1 snag, 2 traps sprung, 2 supers.');
  });

  it('keeps a draw and the one-player loss as they were', () => {
    const alone: ResultInput = { ...base, player2: undefined };
    expect(resultCard({ ...base, winner: -1 }).tone).toBe('draw');
    expect(resultCard(alone)).toMatchObject({ tone: 'lose', headline: 'K.O.' });
    expect(resultCard(alone).lines.join(' ')).not.toContain('P1');
  });
});

describe('tag lines with two players at one screen', () => {
  it('names the player and never calls one the enemy', () => {
    expect(tagLine(0, 'sindarosa', 'pax', false, true).text).toBe('Player 1: tag! Pax is in, Sindarosa rests.');
    expect(tagLine(1, 'fiara', 'lavax', false, true).text).toBe('Player 2: tag! Lavax is in, Fiara rests.');
    expect(tagLine(1, 'fiara', 'lavax', true, true).text).toBe('Player 2: Fiara is down. Lavax steps in.');
    expect(tagLine(1, 'fiara', 'lavax', true, true).key).toBe(tagLine(1, 'fiara', 'lavax', true).key);
  });
});
