import {
  GEM_GUST_PULL_PX, GEM_QUAKE_RADIUS_PX, GEM_QUAKE_STUN_TICKS, GEM_SKIN_PM, GEM_SLIPSTREAM_EVERY, GemAir, GemEarth,
} from '../../../data/gems';
import { now } from '../../clock';
import type { EventSink } from '../../events';
import { ABILITY_SLOTS, ARCADE_E, ArcadeE, cooldownIdx, EntityFlag, TEAM_COUNT, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { dirToward } from './aim';
import { setLunge } from './knockback';
import { gemPower } from './gem-power';
import { applyStun, isInvulnerable, stunImmune } from './stun';

/**
 * Earth and air gem effects (slice G3, docs/design/element-gems.md "Power-ups"). Each is a no-op unless the gem block exists
 * (`GEMS_ON`) and the team holds the matching power on the stage element. Integer maths only.
 */
const EARTH = 3;
const AIR = 4;

/** `hitMask` of a boulder that has already pierced the foe once (a plain bullet's is 0, a shard's SUPER_BULLET 1). */
export const PIERCED_BULLET = 2;

/** Rolling boulder: the first hit of a bullet of an earth fighter under it does not end the bullet; true when it flies on. */
export function gemPierce(s: SimState, bullet: number): boolean {
  if (s.gems.length === 0 || (s.hitMask[bullet] ?? 0) !== 0 || !gemPower(s, s.owner[bullet] ?? 0, EARTH, GemEarth.boulder)) return false;
  s.hitMask[bullet] = PIERCED_BULLET;
  return true;
}

/** True once a boulder has pierced its foe: it no longer hits. */
export const gemPierced = (s: SimState, bullet: number): boolean => (s.hitMask[bullet] ?? 0) === PIERCED_BULLET;

/** Stone skin: damage taken by `victim` in permille (700 under it, else 1000). */
export function gemSkinPm(s: SimState, victim: number): number {
  return gemPower(s, victim, EARTH, GemEarth.skin) ? GEM_SKIN_PM : 1000;
}

/** Pulling gust: a hit by an air fighter under it drags `victim` toward the caster (set after the hit's own knockback). */
export function gemGustPull(s: SimState, attacker: number, victim: number): void {
  if (!gemPower(s, attacker, AIR, GemAir.gust)) return;
  setLunge(s, victim, GEM_GUST_PULL_PX, dirToward(s, victim, attacker));
}

/** Per game tick (gem pass): Quake step shockwave at a dash's end, Slipstream's faster cooldowns. */
export function stepGemEarthAir(world: SimWorld, sink: EventSink): void {
  const s = world.state;
  const g = now(s);
  for (let team = 0; team < TEAM_COUNT; team++) {
    const id = controlledId(world, team);
    if (id < 0) continue;
    if (gemPower(s, id, EARTH, GemEarth.quake) && (s.arcade[id * ARCADE_E + ArcadeE.dashUntil] ?? 0) === g) quake(world, sink, id, team);
    if (gemPower(s, id, AIR, GemAir.slipstream) && g % GEM_SLIPSTREAM_EVERY === 0) {
      for (let i = 0; i < ABILITY_SLOTS; i++) {
        const c = cooldownIdx(id, i);
        if ((s.abil[c] ?? 0) > g) s.abil[c] = (s.abil[c] ?? 0) - 1;
      }
    }
  }
}

function quake(world: SimWorld, sink: EventSink, id: number, team: number): void {
  const s = world.state;
  const foe = controlledId(world, 1 - team);
  if (foe < 0 || (s.hp[foe] ?? 0) <= 0 || ((s.flags[foe] ?? 0) & EntityFlag.alive) === 0 || isInvulnerable(s, foe) || stunImmune(s, foe)) return;
  const dx = (s.x[foe] ?? 0) + (s.w[foe] ?? 0) / 2 - (s.x[id] ?? 0) - (s.w[id] ?? 0) / 2;
  const dy = (s.y[foe] ?? 0) + (s.h[foe] ?? 0) / 2 - (s.y[id] ?? 0) - (s.h[id] ?? 0) / 2;
  if (dx * dx + dy * dy > GEM_QUAKE_RADIUS_PX * GEM_QUAKE_RADIUS_PX) return;
  applyStun(world, sink, id, foe, GEM_QUAKE_STUN_TICKS);
}
