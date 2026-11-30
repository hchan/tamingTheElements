import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES, CHARACTERS } from '@core/index';
import dangerViewSrc from './danger-view.ts?raw';
import auraViewOnlySrc from './ability-aura-view.ts?raw';
import castPaintSrc from './cast-fx-paint.ts?raw';

/** The aura view's painters live in cast-fx-paint.ts, so a cue is wired when either file imports it. */
const auraViewSrc = auraViewOnlySrc + castPaintSrc;

/**
 * Coverage audit of ability-telegraphs (read-only: sim data in, no sim edit). Every ability of every hero (the 14 legacy plus the
 * roster-24 heroes shipped so far) must either have a view-side telegraph entry or sit on ALLOWLIST with a reason. The only
 * view-side telegraph today is the live melee outline (danger-view.ts, "marks the zone while live", not a true pre-hit
 * wind-up: that needs a sim delay). Adding an ability fails this test until it is classified.
 */
const DANGER_VIEW = 'src/game/fx/danger-view.ts';

/** view-side entries: ability kind -> the module that outlines it. */
const TELEGRAPH_BY_KIND: Readonly<Record<string, string>> = { melee: DANGER_VIEW };

const PROJECTILE = 'travelling sprite is visible in flight and has no wide hit box; the sprite itself is the cue';
const SELF = 'self cast (buff or heal): no hit box to warn about; shown by the ability aura view (ability-aura.ts)';

/** Cast cues that exist on main: ability id -> the module that draws it and the import the aura view must carry to wire it. */
const CAST_CUE: Readonly<Record<string, { module: string; wiredBy: string }>> = {
  'chaos-orb': { module: 'chaos-orb-cue.ts', wiredBy: "from './chaos-orb-cue'" },
  'boulder-roll': { module: 'quarrak-fx.ts', wiredBy: "from './quarrak-fx'" },
  'crimson-fire': { module: 'crimson-fire-cue.ts', wiredBy: "from './crimson-fire-cue'" },
};

const ALLOWLIST: Readonly<Record<string, string>> = {
  'shards-of-ice': PROJECTILE, tornado: PROJECTILE, 'wind-cone': PROJECTILE, stick: PROJECTILE,
  'chaos-bolt': PROJECTILE, 'chaos-orb': `${PROJECTILE} (large and slow; cast cue: gather flash, chaos-orb-cue.ts)`,
  fireball: PROJECTILE, 'circus-of-slime': PROJECTILE, 'slime-blast': PROJECTILE,
  'crimson-fire': `${PROJECTILE} (80x40 box larger than the see-through sprite; cast cue: red wedge over the box, crimson-fire-cue.ts)`,
  'ice-blast': PROJECTILE, icicles: PROJECTILE, 'rock-pellet': PROJECTILE, 'fire-blast': PROJECTILE, 'sonar-blast': PROJECTILE,
  'cinder-spray': PROJECTILE, 'hurl-rock': PROJECTILE, 'boulder-roll': `${PROJECTILE} (large and slow; cast cue: rolling boulder with dust, quarrak-fx.ts)`,
  'stinging-filament': PROJECTILE, 'bell-pulse': PROJECTILE, 'lure-orb': PROJECTILE, 'static-mote': PROJECTILE,
  'abyssal-pull': PROJECTILE, 'spore-burst': PROJECTILE,
  fade: SELF, 'fire-heal': SELF, 'fire-dance': SELF, adrenaline: SELF, 'rock-armour': SELF, 'translucent-flame': SELF,
  'molten-hide': SELF, skitter: SELF, 'mycelium-mend': SELF,
};

const abilityById = new Map(ALL_ABILITIES.map((a) => [String(a.id), a]));
const heroAbilities = CHARACTERS.flatMap((c) => c.abilities.map((id) => ({ hero: String(c.id), id: String(id) })));

describe('ability telegraph coverage', () => {
  it('has a roster to audit', () => {
    expect(new Set(heroAbilities.map((h) => h.hero)).size).toBeGreaterThanOrEqual(26);
  });

  it('every hero ability has a view-side telegraph or an allowlist reason', () => {
    const unclassified = heroAbilities.filter(({ id }) => {
      const def = abilityById.get(id);
      if (!def) return true;
      return TELEGRAPH_BY_KIND[def.kind] === undefined && !(id in ALLOWLIST);
    });
    expect(unclassified, 'classify these abilities (telegraph entry or ALLOWLIST with a reason)').toEqual([]);
  });

  it('the allowlist holds no stale or double-covered entries', () => {
    for (const id of Object.keys(ALLOWLIST)) {
      const def = abilityById.get(id);
      expect(def, `allowlist id ${id} is not an ability`).toBeDefined();
      expect(TELEGRAPH_BY_KIND[def?.kind ?? ''], `${id} is melee and already telegraphed; drop it from the allowlist`).toBeUndefined();
      expect(heroAbilities.some((h) => h.id === id), `${id} belongs to no hero`).toBe(true);
    }
  });

  it('allowlist reasons match the cast cues that exist (no stale "no cast cue" GAP)', () => {
    for (const [id, reason] of Object.entries(ALLOWLIST)) {
      const cue = CAST_CUE[id];
      if (cue) {
        expect(reason, `${id} has a cast cue (${cue.module}); its reason must say so`).toContain(`cast cue: `);
        expect(reason, `${id} has a cast cue; drop "no cast cue"`).not.toMatch(/no cast cue/);
        expect(reason).toContain(cue.module);
        expect(auraViewSrc, `${cue.module} must be wired into ability-aura-view.ts or cast-fx-paint.ts`).toContain(cue.wiredBy);
      } else {
        expect(reason, `${id} claims a cast cue but is not in CAST_CUE`).not.toContain('cast cue:');
      }
    }
  });

  it('the telegraph entries point at a real view module that draws them', () => {
    expect(dangerViewSrc).toContain('forEachProjectile');
  });
});
