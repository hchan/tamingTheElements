import { describe, expect, it } from 'vitest';
import { fightHintText, stageHintText } from './arcade-versus-hints';

describe('stageHintText', () => {
  it('returns the base when nothing was kept', () => {
    expect(stageHintText('Base.', '', 'fire')).toBe('Base.');
  });
  it('returns the base when the chosen stage differs from the kept one', () => {
    expect(stageHintText('Base.', 'water', 'fire')).toBe('Base.');
  });
  it('adds the kept note when the chosen stage is the kept one', () => {
    expect(stageHintText('Base.', 'fire', 'fire')).toBe('Base. Kept from last time.');
  });
});

describe('fightHintText', () => {
  it('is empty when no slots are empty', () => {
    expect(fightHintText(0)).toBe('');
  });
  it('is singular for one', () => {
    expect(fightHintText(1)).toBe('Pick 1 more hero');
  });
  it('is plural for several', () => {
    expect(fightHintText(2)).toBe('Pick 2 more heroes');
  });
});
