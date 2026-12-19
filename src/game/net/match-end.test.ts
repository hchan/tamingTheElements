import { describe, expect, it } from 'vitest';
import { END_DETAIL, END_DETAIL_MAX } from './match-end';

const details = Object.values(END_DETAIL);

describe('match-end END_DETAIL', () => {
  it('has seven distinct, non-empty details', () => {
    expect(details).toHaveLength(7);
    expect(new Set(details).size).toBe(details.length);
    expect(details).toEqual(['sim-end', 'tick-limit', 'conceded', 'opponent-conceded', 'opponent-left', 'stalled', 'relay-closed']);
  });

  it('keeps every detail within the replay validator limit', () => {
    for (const d of details) expect(d.length, d).toBeLessThanOrEqual(END_DETAIL_MAX);
    expect(END_DETAIL_MAX).toBe(32);
  });

  it('uses lowercase kebab-case so desync check names stay distinguishable', () => {
    for (const d of details) expect(d, d).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it('maps the keys to the recorded wording', () => {
    expect(END_DETAIL.simEnd).toBe('sim-end');
    expect(END_DETAIL.opponentConceded).toBe('opponent-conceded');
    expect(END_DETAIL.relayClosed).toBe('relay-closed');
  });
});
