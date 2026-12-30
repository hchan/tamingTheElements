// @vitest-environment happy-dom
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { raceLabel } from '@ui/screens/arcade-versus';
import type { ArcadePick } from './arcade-pick';
import type { ArcadeHero, ArcadeResult } from './arcade-setup';
import { LEVEL_LABELS, heroesOf, resultsScreenView } from './arcade-results-view';

// happy-dom resolves the hero face background against localhost; keep the test off the network.
beforeAll(() => { vi.stubGlobal('fetch', () => Promise.reject(new Error('no network in tests'))); });

const FIARA = 'sindarosa' as CharacterId;
const ROCK = 'rokcore' as CharacterId;
const PAX = 'pax' as CharacterId;
const pick = (over: Partial<ArcadePick> = {}): ArcadePick => ({ player: FIARA, enemy: ROCK, level: 'hard', ...over });
const result = (outcome: ArcadeResult['outcome'], p: Partial<ArcadePick> = {}, extra: Partial<ArcadeResult> = {}): ArcadeResult => ({
  outcome,
  pick: pick(p),
  ...extra,
});
const view = (r: ArcadeResult): HTMLElement => resultsScreenView(r, () => undefined, () => undefined);
const text = (page: HTMLElement, sel: string): string | undefined => page.querySelector(sel)?.textContent ?? undefined;

describe('LEVEL_LABELS', () => {
  it('capitalises each AI level', () => {
    expect(LEVEL_LABELS).toEqual({ easy: 'Easy', normal: 'Normal', hard: 'Hard' });
  });
});

describe('heroesOf', () => {
  it('keeps the player large on every vs-AI outcome', () => {
    for (const o of ['win', 'lose', 'draw'] as const) {
      const h = heroesOf(result(o));
      expect(h.winner).toEqual({ id: FIARA, name: raceLabel(FIARA) });
      expect(h.opponent).toEqual({ id: ROCK, name: raceLabel(ROCK) });
    }
  });

  it('makes the local winner large, so a Player 2 win shows Player 2 hero', () => {
    expect(heroesOf(result('lose', { local: true })).winner.id).toBe(ROCK);
    expect(heroesOf(result('lose', { local: true })).opponent.id).toBe(FIARA);
    expect(heroesOf(result('win', { local: true })).winner.id).toBe(FIARA);
    expect(heroesOf(result('draw', { local: true })).winner.id).toBe(FIARA);
  });
});

describe('resultsScreenView', () => {
  it('vs AI: headings, tone, summary and no player attribute', () => {
    const win = view(result('win'));
    expect(text(win, 'h1')).toBe('Victory!');
    expect(win.dataset['tone']).toBe('win');
    expect(win.dataset['player']).toBeUndefined();
    expect(text(win, '.matchEndSummary')).toBe(`${raceLabel(FIARA)} against the AI's ${raceLabel(ROCK)}, AI Hard.`);
    const lose = view(result('lose'));
    expect(text(lose, 'h1')).toBe('Defeat');
    expect(lose.dataset['tone']).toBe('loss');
    const draw = view(result('draw'));
    expect(text(draw, 'h1')).toBe('Draw');
    expect(draw.dataset['tone']).toBe('draw');
  });

  it('local: Player headings, always a win tone, winner player number except on a draw', () => {
    const p2 = view(result('lose', { local: true }));
    expect(text(p2, 'h1')).toBe('Player 2 wins!');
    expect(p2.dataset['tone']).toBe('win');
    expect(p2.dataset['player']).toBe('2');
    // The hero's label already carries its element in brackets, so the sentence adds none of its own around it.
    expect(text(p2, '.matchEndSummary')).toBe(`Player 1: ${raceLabel(FIARA)}. Player 2: ${raceLabel(ROCK)}.`);
    const p1 = view(result('win', { local: true }));
    expect(text(p1, 'h1')).toBe('Player 1 wins!');
    expect(p1.dataset['player']).toBe('1');
    const draw = view(result('draw', { local: true }));
    expect(text(draw, 'h1')).toBe('Draw');
    expect(draw.dataset['tone']).toBe('draw');
    expect(draw.dataset['player']).toBeUndefined();
  });

  it('team summaries list each hero with percent left or knocked out, trimmed', () => {
    const heroes: ArcadeHero[] = [
      { team: 0, race: FIARA, pct: 45 },
      { team: 0, race: PAX, pct: 0 },
      { team: 1, race: ROCK, pct: 100 },
    ];
    const ai = text(view(result('win', {}, { heroes })), '.matchEndSummary');
    expect(ai).toBe(`Your team: ${raceLabel(FIARA)} 45% left, ${raceLabel(PAX)} knocked out. AI (Hard): ${raceLabel(ROCK)} 100% left.`);
    const local = text(view(result('win', { local: true }, { heroes })), '.matchEndSummary');
    expect(local).toBe(`P1: ${raceLabel(FIARA)} 45% left, ${raceLabel(PAX)} knocked out. P2: ${raceLabel(ROCK)} 100% left.`);
  });

  it('shows round stats only when rounds are reported', () => {
    expect(view(result('win', {}, { rounds: [2, 1] })).querySelectorAll('.matchEndStats li')).toHaveLength(1);
    expect(text(view(result('win', {}, { rounds: [2, 1] })), '.matchEndStats li')).toBe('Rounds 2-1');
    expect(view(result('win')).querySelectorAll('.matchEndStats li')).toHaveLength(0);
  });

  it('local mirror: each card says whose it is, whichever side Player 2 is on', () => {
    const names = (o: ArcadeResult['outcome']): (string | null)[] =>
      [...view(result(o, { local: true, enemy: FIARA })).querySelectorAll('.matchEndName')].map((n) => n.textContent);
    expect(names('win')).toEqual([`P1: ${raceLabel(FIARA)}`, `P2: ${raceLabel(FIARA)}`]);
    expect(names('lose')).toEqual([`P2: ${raceLabel(FIARA)}`, `P1: ${raceLabel(FIARA)}`]);
    expect(names('draw')).toEqual([`P1: ${raceLabel(FIARA)}`, `P2: ${raceLabel(FIARA)}`]);
    // Different heroes tell themselves apart; against the computer nothing changes.
    expect(text(view(result('lose', { local: true })), '.matchEndName')).toBe(raceLabel(ROCK));
    expect(text(view(result('win', { enemy: FIARA })), '.matchEndName')).toBe(raceLabel(FIARA));
  });

  it('local: the round score names both players', () => {
    expect(text(view(result('lose', { local: true }, { rounds: [0, 2] })), '.matchEndStats li')).toBe('Rounds: P1 0, P2 2');
  });

  it('offers Download replay only with a replay, and wires rematch and change', () => {
    expect(view(result('win')).querySelector('#downloadReplay')).toBeNull();
    const withReplay = result('win', {}, { replay: {} as NonNullable<ArcadeResult['replay']> });
    expect(view(withReplay).querySelector('#downloadReplay')?.textContent).toBe('Download replay');
    const rematch = vi.fn();
    const change = vi.fn();
    const page = resultsScreenView(result('win'), rematch, change);
    page.querySelector<HTMLButtonElement>('#arcadeRematch')?.click();
    expect([rematch.mock.calls.length, change.mock.calls.length]).toEqual([1, 0]);
    page.querySelector<HTMLButtonElement>('#arcadeChange')?.click();
    expect(change).toHaveBeenCalledTimes(1);
  });
});
