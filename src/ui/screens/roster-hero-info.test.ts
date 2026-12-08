import { characterId } from '@core/index';
import { describe, expect, it } from 'vitest';
import { heroLife, raceLabel, shortName } from './roster-hero-info';
import * as view from './roster-view';

const H = characterId('sindarosa');

describe('roster-hero-info', () => {
  it('clamps the team size to 1-3', () => {
    expect(heroLife(H, 0)).toBe(heroLife(H, 1));
    expect(heroLife(H, 9)).toBe(heroLife(H, 3));
    expect(heroLife(H, -5)).toBe(heroLife(H, 1));
  });
  it('repeat call returns the cached value', () => {
    const a = heroLife(H, 2);
    expect(a).toBeGreaterThan(0);
    expect(heroLife(H, 2)).toBe(a);
  });
  it('formats labels', () => {
    expect(raceLabel(H)).toBe('Sindarosa (fire)');
    expect(shortName('sindarosa')).toBe('Sindarosa');
    expect(shortName('zzz-unknown')).toBe('zzz-unknown');
  });
  it('roster-view re-exports the same functions', () => {
    expect(view.heroLife).toBe(heroLife);
    expect(view.raceLabel).toBe(raceLabel);
    expect(view.shortName).toBe(shortName);
  });
});
