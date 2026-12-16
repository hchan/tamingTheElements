import { describe, expect, it } from 'vitest';
import { characterId, abilityId } from './ids';
import { elementRelation } from './elements';
import {
  sizeOfSlug, sizeLifePm, sizeDamagePm, sizeWeightPm, sizeSpeedPm, sizeRootPm, sizeWidthPx, sizeHeightPx,
  boxOfSlug, sizeOfDef, boxOfDef, drawnExtraOfSlug,
} from './size';
import { CHARACTERS, getCharacter, isLegacyCharacter } from './characters';
import { isReleased } from './release';
import { snapbackAllowed } from './arcade-snapback';
import { counterSwapAllowed, COUNTER_SWAP_COST } from './arcade-counter-swap';
import { assistRowFor } from './arcade-assist';
import { METER_BAR, METER_MAX } from './arcade';

describe('data helpers mutation probes (7)', () => {
  it('elementRelation is directional and neutral for void and same element', () => {
    expect(elementRelation('water', 'fire')).toBe('adv');
    expect(elementRelation('fire', 'water')).toBe('dis');
    expect(elementRelation('fire', 'air')).toBe('adv');
    expect(elementRelation('fire', 'earth')).toBe('neutral');
    expect(elementRelation('fire', 'fire')).toBe('neutral');
    expect(elementRelation('void', 'fire')).toBe('neutral');
  });
  it('sizeOfSlug defaults to 100 and clamps at both ends', () => {
    expect(sizeOfSlug('nobody')).toBe(100);
    expect(sizeOfSlug('rokcore')).toBe(200);
    expect(sizeOfSlug('zephra')).toBe(60);
  });
  it('size multipliers at 1x, 2x and extremes', () => {
    expect([sizeLifePm(100), sizeDamagePm(100), sizeWeightPm(100), sizeSpeedPm(100), sizeRootPm(100)]).toEqual([1000, 1000, 1000, 1000, 1000]);
    expect(sizeLifePm(200)).toBe(1450);
    expect(sizeDamagePm(200)).toBe(1120);
    expect(sizeWeightPm(200)).toBe(1600);
    expect(sizeSpeedPm(200)).toBe(720);
    expect(sizeRootPm(200)).toBe(750);
    expect(sizeSpeedPm(400)).toBe(300);
    expect(sizeRootPm(400)).toBe(400);
    expect(sizeRootPm(300)).toBe(500);
    expect(sizeLifePm(50)).toBe(775);
    expect(sizeSpeedPm(50)).toBe(1140);
  });
  it('sizeWidthPx and sizeHeightPx scale the 80 box and floor', () => {
    expect(sizeWidthPx(150)).toBe(120);
    expect(sizeHeightPx(150)).toBe(120);
    expect(sizeWidthPx(70)).toBe(56);
    expect(sizeHeightPx(67)).toBe(53);
    expect(sizeWidthPx(67)).toBe(53);
  });
  it('boxOfSlug uses the listed box or the square, scaled by size', () => {
    expect(boxOfSlug('hyalia')).toEqual([100, 160]);
    expect(boxOfSlug('ouroth')).toEqual([200, 90]);
    expect(boxOfSlug('rokcore')).toEqual([160, 160]);
    expect(boxOfSlug('nobody')).toEqual([80, 80]);
  });
  it('sizeOfDef and boxOfDef follow the CHARACTERS index and fall back to 1x', () => {
    const i = CHARACTERS.findIndex((c) => c.id === characterId('rokcore'));
    expect(sizeOfDef(i)).toBe(200);
    expect(boxOfDef(i)).toEqual([160, 160]);
    expect(sizeOfDef(9999)).toBe(100);
    expect(boxOfDef(9999)).toEqual([80, 80]);
    const o = CHARACTERS.findIndex((c) => c.id === characterId('ouroth'));
    expect(boxOfDef(o)).toEqual([200, 90]);
  });
  it('drawnExtraOfSlug returns the row or 0', () => {
    expect(drawnExtraOfSlug('brazgor')).toBe(22);
    expect(drawnExtraOfSlug('zephra')).toBe(0);
  });
  it('isReleased and isLegacyCharacter separate legacy from appended heroes', () => {
    expect(isReleased(characterId('zephra'))).toBe(true);
    expect(isReleased(characterId('rokcore'))).toBe(false);
    expect(isLegacyCharacter(characterId('rokcore'))).toBe(true);
    expect(isLegacyCharacter(characterId('zephra'))).toBe(false);
  });
  it('getCharacter returns the def and throws on an unknown id', () => {
    expect(getCharacter(characterId('rokcore')).id).toBe('rokcore');
    expect(() => getCharacter(characterId('no-such-hero'))).toThrow('unknown character "no-such-hero"');
  });
  it('id constructors reject non-kebab slugs and accept kebab ones', () => {
    expect(characterId('a-b1')).toBe('a-b1');
    expect(abilityId('x-y')).toBe('x-y');
    expect(() => characterId('Bad')).toThrow('CharacterId must be a kebab-case slug');
    expect(() => abilityId('a--b')).toThrow('AbilityId must be a kebab-case slug');
    expect(() => abilityId('')).toThrow();
  });
  it('snapbackAllowed checks each refusal and the meter window', () => {
    const ok = { meter: METER_BAR, victimInSuper: false, victimInvuln: false, victimHasLivingBench: true };
    expect(snapbackAllowed(ok)).toBe(true);
    expect(snapbackAllowed({ ...ok, meter: METER_BAR - 1 })).toBe(false);
    expect(snapbackAllowed({ ...ok, meter: METER_MAX })).toBe(true);
    expect(snapbackAllowed({ ...ok, meter: METER_MAX + 1 })).toBe(false);
    expect(snapbackAllowed({ ...ok, victimInSuper: true })).toBe(false);
    expect(snapbackAllowed({ ...ok, victimInvuln: true })).toBe(false);
    expect(snapbackAllowed({ ...ok, victimHasLivingBench: false })).toBe(false);
  });
  it('counterSwapAllowed needs all four conditions', () => {
    const ok = { blockStunned: true, meter: COUNTER_SWAP_COST, hasLivingBench: true, tagCooldownReady: true };
    expect(counterSwapAllowed(ok)).toBe(true);
    expect(counterSwapAllowed({ ...ok, blockStunned: false })).toBe(false);
    expect(counterSwapAllowed({ ...ok, meter: COUNTER_SWAP_COST - 1 })).toBe(false);
    expect(counterSwapAllowed({ ...ok, hasLivingBench: false })).toBe(false);
    expect(counterSwapAllowed({ ...ok, tagCooldownReady: false })).toBe(false);
  });
  it('assistRowFor picks the variant and returns undefined past the last', () => {
    const a = assistRowFor('curomo');
    expect(a?.hero).toBe('curomo');
    const b = assistRowFor('curomo', 1);
    expect(b?.hero).toBe('curomo');
    expect(b).not.toBe(a);
    expect(assistRowFor('curomo', 7)).toBeUndefined();
    expect(assistRowFor('nobody')).toBeUndefined();
  });
});
