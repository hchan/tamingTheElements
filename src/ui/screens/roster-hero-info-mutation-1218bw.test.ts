import { characterId } from '@core/index';
import { describe, expect, it } from 'vitest';
import { heroLife, raceLabel, shortName } from './roster-hero-info';

const life = (id: string, n: number): number => heroLife(characterId(id), n);

describe('roster-hero-info exact values (1218bw)', () => {
  it('pins the sim max HP per hero and team size', () => {
    expect([1, 2, 3].map((n) => life('sindarosa', n))).toEqual([270, 294, 235]);
    expect([1, 2, 3].map((n) => life('rokcore', n))).toEqual([310, 324, 220]);
    expect([1, 2, 3].map((n) => life('lavax', n))).toEqual([368, 373, 301]);
  });
  it('clamps below 1 and above 3 to the edge sizes', () => {
    expect(life('rokcore', 0)).toBe(310);
    expect(life('rokcore', -4)).toBe(310);
    expect(life('rokcore', 4)).toBe(220);
    expect(life('rokcore', 99)).toBe(220);
  });
  it('caches per hero and size, not across them', () => {
    expect(life('lavax', 2)).toBe(373);
    expect(life('lavax', 2)).toBe(373);
    expect(life('lavax', 3)).toBe(301);
    expect(life('lavax', 1)).toBe(368);
    expect(life('sindarosa', 3)).toBe(235);
  });
  it('labels with name and element', () => {
    expect(raceLabel(characterId('rokcore'))).toBe('Rokcore (earth)');
    expect(raceLabel(characterId('lavax'))).toBe('Lavax (fire)');
    expect(shortName('lavax')).toBe('Lavax');
    expect(shortName('nobody')).toBe('nobody');
  });
});
