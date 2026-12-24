import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '@core/index';
import { RAKE_CORE_COLOR, RAKE_OUTLINE_COLOR } from './ability-aura';
import { arcadeFx, confirmed, recorder } from './event-fx-test-helpers';

// Pins e2e fx-rake-colour.spec.ts (Vortigal Talon Rake reads bone, not cyan) at colour-data level: the slash colours are warm
// (red channel at least blue) and the rake's hit marks use the bone colour, never the caster's element colour (air is cyan).
const rakeDef = ALL_ABILITIES.findIndex((d) => d.sprite === 'talonRake');
const red = (c: number): number => (c >> 16) & 0xff;
const blue = (c: number): number => c & 0xff;

describe('Talon Rake colour', () => {
  it('the core and outline colours are warm, not cyan', () => {
    expect(RAKE_CORE_COLOR).toBe(0xe6d9b8);
    expect(red(RAKE_CORE_COLOR)).toBeGreaterThanOrEqual(blue(RAKE_CORE_COLOR));
    expect(red(RAKE_OUTLINE_COLOR)).toBeGreaterThanOrEqual(blue(RAKE_OUTLINE_COLOR));
  });

  it('a rake hit flashes and bursts in bone, while another hit keeps the element colour', () => {
    expect(rakeDef).toBeGreaterThanOrEqual(0);
    const bone = RAKE_CORE_COLOR.toString(16);
    const rake = recorder();
    arcadeFx(rake.sink).consume([confirmed(1, 1, { ability: rakeDef })]);
    expect(rake.log.filter((l) => l.startsWith('flash') || l.startsWith('burst'))).toEqual([`flash3:${bone}`, expect.stringContaining(`:${bone}`)]);
    const other = recorder();
    arcadeFx(other.sink).consume([confirmed(1, 1, { ability: rakeDef === 0 ? 1 : 0 })]);
    expect(other.log.some((l) => l.includes(`:${bone}`))).toBe(false);
  });
});
