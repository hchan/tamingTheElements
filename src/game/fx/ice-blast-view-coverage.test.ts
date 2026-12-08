import { describe, expect, it } from 'vitest';
import { ABILITIES_B, StatusId } from '@core/index';
import manifest from '../assets/manifest.generated.json';
import { isHostile } from '../hud/buffs';

// Pins the view-side mapping of Ice Blast (ideas/done/ability-telegraphs.md coverage audit): a debuff projectile, so it has
// no danger-zone box; its telegraph is the projectile sprite, the slow-sheet effect sprite and the hostile SLOW chip.
const ice = ABILITIES_B.find((a) => a.id === 'ice-blast');

describe('ice-blast view mapping', () => {
  it('is a slowing debuff projectile (not a melee box, so danger-view does not apply)', () => {
    expect(ice?.kind).toBe('debuff');
    expect(ice?.speedDelta).toBeLessThan(0);
  });
  it('has art for the projectile and the slow sheet in the manifest', () => {
    const sprites = manifest.sprites as Record<string, unknown>;
    expect(sprites[ice?.sprite ?? '']).toHaveProperty('url', expect.stringMatching(/\.png$/));
    expect(sprites[ice?.effectSprite ?? '']).toHaveProperty('url', expect.stringMatching(/\.png$/));
  });
  it('shows its status as a hostile chip', () => {
    expect(isHostile(StatusId.iceBlast)).toBe(true);
  });
});
