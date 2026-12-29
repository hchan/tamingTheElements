import { ALL_ABILITIES } from '../../data/abilities-all';
import { cooldownTicksFor, FIRE_BLAST_ABILITY, FIRE_BLAST_GROW_PX, FIRE_BLAST_GROW_TICKS, falloffPm, fireBlastFadePm, PROJECTILE_FALLOFF, PROJECTILE_FALLOFF_ENABLED } from '../arcade-numbers';
import { CHARACTER_HEIGHT, CHARACTER_WIDTH } from '../../data/chapters';
import { CHARACTERS } from '../../data/characters';
import type { AbilityDef } from '../../data/types';
import type { AbilityDefB } from '../../data/abilities-b';
import { aabbOverlap } from '../../math/aabb';
import { DIR8_X, DIR8_Y } from '../../math/dir8';
import { computeDamage } from '../../rules/damage';
import { allocEntity, freeEntity } from '../alloc';
import { Cmd, hasCmd, type Command } from '../commands';
import { SimEventKind, type EventSink } from '../events';
import { ARCADE_WORLD_BASE, ArcadeW, cooldownIdx, countIdx, EntityFlag, EntityKind, MAX_ENTITIES, TEAM_COUNT, type SimState } from '../state';
import type { SimWorld } from '../world';
import { onProjectileHit } from './debuffs';
import { damageDecreasePct } from './status';
import { controlledId } from './movement';
import { isArcade, now } from '../clock';
import { applyArcadeHit } from './arcade/hit';
import { markGemShard, shotHitsAssistant } from './arcade/assist-hit';
import { bufferedCmd, onArcadeCast } from './arcade/buffer';
import { blindDir, isSilenced } from './arcade/cc-state';
import { canAct, isInvulnerable } from './arcade/stun';
import { checkPerfectDodge } from './arcade/dash';
import { releaseCount, slotAbility, SUPER_BULLET } from './ability-info';
import { castDir, isDiagonal8, shotSpan, shotTurns } from './arcade/aim';
import { gemBubbled, gemHoming, gemOnSpawn, gemPower, shardGrace } from './arcade/gem-effects';
import { gemPierce, gemPierced } from './arcade/gem-earth-air';
import { kindOf, shotBlocked, shotDiverted } from './arcade/terrain';
import { devilBlocks } from './arcade/trap-devil';
import { minionBlocks } from './arcade/trap-minion';
import { douseFlutters, flutterPops } from './arcade/trap-flutter';
import { shellBlocks } from './arcade/trap-shell';
import { freeRoot } from './arcade/snag';
import { initSteer, steerStep } from './arcade/steer';
import { douseMoths, douseTraps } from './arcade/trap';
import { SANDSTORM_SHOT_SPEED_PM, SNAG_FIRE_ABILITIES, Weather } from '../../data/arcade';
import { GEM_SHARD_COUNT, GEM_SHARD_DAMAGE_PM, GEM_SHARD_GRACE_TICKS, GEM_SHARD_SIZE_PM, GemWater } from '../../data/gems';

/** Ability index used for SimState.defId (set A then set B). */
export const ABILITY_DEFS: readonly AbilityDef[] = ALL_ABILITIES;

/** Dir8 indices of the omni fan, in the legacy order n, s, e, w, nw, ne, sw, se. */
const OMNI_DIRS: readonly number[] = [2, 6, 0, 4, 3, 1, 5, 7];

const SONAR = 'sonar-blast';
const FIREBALL = 'fireball';
const GROW_H_LIMIT = CHARACTER_HEIGHT * 0.5;

/**
 * Legacy canFire: not frozen (`canAct`; Arcade also not stunned), the character's curCount < maxActive and elapsed time
 * strictly above the cooldown. Both live on the character (legacy abilitiesInfo is per character).
 */
function canFire(world: SimWorld, charId: number, slot: number, def: AbilityDef): boolean {
  const s = world.state;
  if (!canAct(world, charId) || isSilenced(s, charId)) return false;
  if (def.maxActive <= (s.abil[countIdx(charId, slot)] ?? 0)) return false;
  return now(s) >= (s.abil[cooldownIdx(charId, slot)] ?? 0);
}

/** Spawns one bullet; false when the entity table is full. */
export function spawnBullet(world: SimWorld, charId: number, defIdx: number, def: AbilityDef, dir: number): boolean {
  return spawnBulletId(world, charId, defIdx, def, dir) >= 0;
}

/** Spawns one bullet and returns its entity id, or -1 when the entity table is full. */
export function spawnBulletId(world: SimWorld, charId: number, defIdx: number, def: AbilityDef, dir: number): number {
  const s = world.state;
  const id = allocEntity(s);
  if (id < 0) return -1;
  // Set A sizes are fractions of the character box; set B (Ice Blast, the only projectile there) stores pixels.
  const ew = def.kind === 'debuff' ? (def.w ?? 0) : (def.w ?? 0) * CHARACTER_WIDTH;
  const eh = def.kind === 'debuff' ? (def.h ?? 0) : (def.h ?? 0) * CHARACTER_HEIGHT;
  // Arcade: the box lies along the flight (arcade/aim.ts `shotSpan`), about the same centre.
  const turned = isArcade(s) && shotTurns(def.id) && ew !== eh && (dir & 3) !== 0;
  const w = turned ? shotSpan(ew, eh, dir) : ew;
  const h = turned ? shotSpan(eh, ew, dir) : eh;
  let x = (s.x[charId] ?? 0) + ((s.w[charId] ?? 0) - w) / 2;
  let y = (s.y[charId] ?? 0) + ((s.h[charId] ?? 0) - h) / 2;
  // A turned box stays at or past the arena's left and top: the despawn test reads that corner.
  if (turned) {
    x = Math.max(world.arena.x, x);
    y = Math.max(world.arena.y, y);
  }
  let speed = def.speed ?? 0;
  // Sandstorm (Arcade): a shot spawned under it flies slower; the speed is exact (float, like damagePm).
  if (isArcade(s) && (s.arcade[ARCADE_WORLD_BASE + ArcadeW.weather] ?? 0) === Weather.sandstorm) speed = (speed * SANDSTORM_SHOT_SPEED_PM) / 1000;
  s.kind[id] = EntityKind.projectile;
  s.defId[id] = defIdx;
  s.team[id] = s.team[charId] ?? 0;
  s.owner[id] = charId;
  s.dir[id] = dir;
  s.x[id] = x;
  s.px[id] = x;
  s.y[id] = y;
  s.py[id] = y;
  s.w[id] = w;
  s.h[id] = h;
  s.speed[id] = speed;
  s.vx[id] = (DIR8_X[dir] ?? 0) * speed;
  s.vy[id] = (DIR8_Y[dir] ?? 0) * speed;
  // hp holds the bullet's current damage. Fireball starts at a quarter and grows (legacy myTween).
  s.hp[id] = (def.damage ?? 0) * (def.id === FIREBALL ? 0.25 : 1);
  s.flags[id] = EntityFlag.alive;
  if (isArcade(s)) initSteer(s, id, def, dir);
  return id;
}

/** `hitMask` of a bullet spawned by an Arcade super (Hailstorm icicles): it never held an active count. */
export { SUPER_BULLET };

export function fire(world: SimWorld, sink: EventSink, team: number, charId: number, slot: number, tick: number): void {
  const s = world.state;
  const abilityId = slotAbility(s, charId, slot);
  const defIdx = ABILITY_DEFS.findIndex((d) => d.id === abilityId);
  const def = ABILITY_DEFS[defIdx];
  if (def === undefined || (def.kind !== 'range' && def.kind !== 'omni' && def.kind !== 'debuff')) return;
  if (!canFire(world, charId, slot, def)) return;
  if (def.kind === 'omni') {
    // KNOWN-BUG:omni-no-cooldown: initAbility of an omni ability never goes through doRange, so curCount is
    // not incremented and the maxActive cap never applies. Replicated. The cooldown, however, is booked by
    // doAbility (`lastUsed = now`) for every ability cast from a slot, so it does apply (abilities-range.json
    // canFireAtCooldown 10000 false / 10001 true).
    let spawned = false;
    for (const d of OMNI_DIRS) {
      const bid = spawnBulletId(world, charId, defIdx, def, d);
      if (bid < 0) continue;
      gemOnSpawn(world, charId, bid);
      spawned = true;
    }
    if (!spawned) return; // a full entity table: no shot, no cooldown (as below)
    s.abil[cooldownIdx(charId, slot)] = tick + cooldownTicksFor(def, isArcade(s)) + 1;
    onArcadeCast(s, sink, charId, team, slot);
    return;
  }
  // A full entity table means no bullet: the cast must not book a cooldown or leak an active count. Arcade fires along
  // the 8-way aim: a diagonal moves +-speed on both axes (DIR8 table, no normalisation).
  const bid = spawnBulletId(world, charId, defIdx, def, blindDir(s, charId, castDir(s, charId)));
  if (bid < 0) return;
  gemOnSpawn(world, charId, bid);
  const ci = countIdx(charId, slot);
  s.abil[ci] = (s.abil[ci] ?? 0) + 1;
  // Legacy cooldown is strict (>) in ms, so the next fire is one tick after the cooldown elapses.
  s.abil[cooldownIdx(charId, slot)] = tick + cooldownTicksFor(def, isArcade(s)) + 1;
  onArcadeCast(s, sink, charId, team, slot);
}

/**
 * Frees a bullet and decrements `holder`'s active count (omni counts go negative, as in legacy). Leaving the arena
 * releases on the caster (legacy `character.removeBullet`); a hit releases on the shooter team's current character
 * (legacy `opponent.targetPlayer.removeBullet`, KNOWN-BUG:bullet-count-on-active), which is a no-op when that character
 * lacks the ability.
 */
function despawn(world: SimWorld, id: number, holder: number): void {
  const s = world.state;
  if ((s.hitMask[id] ?? 0) !== SUPER_BULLET) releaseCount(s, holder, s.defId[id] ?? 0);
  freeEntity(s, id);
}

/**
 * Live Arcade shot `id`'s box as if it flew east, undoing the turn `spawnBulletId` gave it; a diagonal square takes the
 * data's proportions back. `grown` px of each side (Fire Blast) are added after the proportions.
 */
export function eastBox(s: SimState, id: number, def: AbilityDef, grown = 0): readonly [number, number] {
  const w = s.w[id] ?? 0;
  const h = s.h[id] ?? 0;
  const d = s.dir[id] ?? 0;
  const dw = def.w ?? 0;
  const dh = def.h ?? 0;
  if (!shotTurns(def.id) || dw === dh) return [w, h];
  if (!isDiagonal8(d)) return [shotSpan(w, h, d), shotSpan(h, w, d)];
  const k = (2 * (w - grown)) / (dw + dh);
  return [dw * k + grown, dh * k + grown];
}

/**
 * Splitting shards (gem, water power 1): a bullet of a water fighter under it ends (a hit, or leaving the arena at max range)
 * in GEM_SHARD_COUNT shards fanned from `x, y` along `dir` and its neighbours. Shards are small, uncounted (SUPER_BULLET),
 * never split again and ignore the foe for GEM_SHARD_GRACE_TICKS (`expireTick` is their no-hit-before tick).
 */
function gemSplit(world: SimWorld, bullet: number, x: number, y: number, dir: number): void {
  const s = world.state;
  if (s.gems.length === 0 || (s.hitMask[bullet] ?? 0) === SUPER_BULLET) return;
  const owner = s.owner[bullet] ?? 0;
  if (!gemPower(s, owner, 2, GemWater.shards)) return;
  const defIdx = s.defId[bullet] ?? 0;
  const def = ABILITY_DEFS[defIdx];
  const alt: AbilityDefB | undefined = ALL_ABILITIES[defIdx];
  if (def === undefined || alt?.hoverStopPx !== undefined) return;
  const [ew, eh] = eastBox(s, bullet, def);
  const turns = shotTurns(def.id);
  const hp = ((s.hp[bullet] ?? 0) * GEM_SHARD_DAMAGE_PM) / 1000;
  for (let i = 0; i < GEM_SHARD_COUNT; i++) {
    const d = (dir + 7 + i) & 7;
    const id = spawnBulletId(world, owner, defIdx, def, d);
    if (id < 0) return;
    s.hitMask[id] = SUPER_BULLET;
    markGemShard(s, id);
    s.expireTick[id] = now(s) + GEM_SHARD_GRACE_TICKS;
    s.w[id] = ((turns ? shotSpan(ew, eh, d) : ew) * GEM_SHARD_SIZE_PM) / 1000;
    s.h[id] = ((turns ? shotSpan(eh, ew, d) : eh) * GEM_SHARD_SIZE_PM) / 1000;
    s.x[id] = x;
    s.px[id] = x;
    s.y[id] = y;
    s.py[id] = y;
    s.hp[id] = hp;
  }
}

/** The shooter team's current character (legacy `opponent.targetPlayer`), or the caster when the team is wiped. */
export function hitHolder(world: SimWorld, id: number): number {
  const active = controlledId(world, world.state.team[id] ?? 0);
  return active >= 0 ? active : (world.state.owner[id] ?? 0);
}

/**
 * Arcade Fire Blast falloff (FUN-DESIGN 2.27): grows centred for FIRE_BLAST_GROW_TICKS steps (the shift is clamped at
 * the left/top walls, the corner the despawn test reads), then loses damage by fireBlastFadePm of its age.
 */
function fireBlastStep(world: SimWorld, id: number, tick: number): void {
  const s = world.state;
  const a = world.arena;
  const age = tick - (s.spawnTick[id] ?? 0);
  if (age >= 1 && age <= FIRE_BLAST_GROW_TICKS) {
    const half = FIRE_BLAST_GROW_PX / 2;
    s.x[id] = Math.max(a.x, (s.x[id] ?? 0) - half);
    s.y[id] = Math.max(a.y, (s.y[id] ?? 0) - half);
    s.w[id] = (s.w[id] ?? 0) + FIRE_BLAST_GROW_PX;
    s.h[id] = (s.h[id] ?? 0) + FIRE_BLAST_GROW_PX;
  }
  const pmNow = fireBlastFadePm(age);
  const pmPrev = fireBlastFadePm(age - 1);
  if (pmNow !== pmPrev) s.hp[id] = ((s.hp[id] ?? 0) * pmNow) / pmPrev;
}

/** Table falloff (PROJECTILE_FALLOFF): Arcade only and only while `enabled`; scales hp by the step's fade ratio. */
export function tableFalloffStep(world: SimWorld, id: number, tick: number, enabled: boolean): void {
  const s = world.state;
  if (!enabled || !isArcade(s)) return;
  const spec = PROJECTILE_FALLOFF[ABILITY_DEFS[s.defId[id] ?? 0]?.id ?? ''];
  if (spec === undefined) return;
  const age = tick - (s.spawnTick[id] ?? 0);
  const pmNow = falloffPm(spec, age);
  const pmPrev = falloffPm(spec, age - 1);
  if (pmNow !== pmPrev) s.hp[id] = ((s.hp[id] ?? 0) * pmNow) / pmPrev;
}

/** One Delay step of Sonar Blast (decays) or Fireball (grows), and the Arcade Fire Blast falloff. Alpha is cosmetic. */
function shrinkStep(world: SimWorld, id: number, tick: number, falloffOn: boolean): void {
  const s = world.state;
  const slug = ABILITY_DEFS[s.defId[id] ?? 0]?.id;
  if (slug === FIRE_BLAST_ABILITY) {
    if (isArcade(s)) fireBlastStep(world, id, tick);
    return;
  }
  if (slug !== SONAR && slug !== FIREBALL) {
    tableFalloffStep(world, id, tick, falloffOn);
    return;
  }
  // Across the flight first, then along it; in Arcade an upright shot mirrors that and a diagonal square grows evenly.
  const d = s.dir[id] ?? 0;
  if (isArcade(s) && isDiagonal8(d)) {
    s.w[id] = (s.w[id] ?? 0) * 1.0075;
    s.h[id] = (s.h[id] ?? 0) * 1.0075;
  } else {
    const upright = isArcade(s) && (d & 3) === 2;
    const across = upright ? s.w : s.h;
    const along = upright ? s.h : s.w;
    const grownAcross = (across[id] ?? 0) * 1.015;
    if (grownAcross < GROW_H_LIMIT) across[id] = grownAcross;
    else along[id] = (along[id] ?? 0) * 1.015;
  }
  // KNOWN-BUG:fireball-damage-cap-typo: legacy caps against `defaults.damge` (undefined), so
  // Fireball damage never caps. Replicated.
  s.hp[id] = (s.hp[id] ?? 0) * (slug === SONAR ? 0.98 : 1.02);
}

export function projectileSystem(world: SimWorld, cmds: readonly [Command, Command], sink: EventSink, falloffOn: boolean = PROJECTILE_FALLOFF_ENABLED): void {
  const s = world.state;
  const a = world.arena;
  const tick = now(s);
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (s.kind[id] !== EntityKind.projectile || ((s.flags[id] ?? 0) & EntityFlag.alive) === 0) continue;
    // Read before anything moves it: a spawned shot has its previous position equal to its position until its first step.
    const unflown = isArcade(s) && s.px[id] === s.x[id] && s.py[id] === s.y[id];
    shrinkStep(world, id, tick, falloffOn);
    gemHoming(world, id);
    if (isArcade(s)) {
      const sd: AbilityDefB | undefined = ALL_ABILITIES[s.defId[id] ?? 0];
      const own = s.owner[id] ?? 0;
      // Steering ends (the bolt flies straight on) once the owner is swapped out or a parry changed the bolt's team.
      if (sd?.steerEveryTicks !== undefined && s.team[id] === s.team[own] && controlledId(world, s.team[own] ?? 0) === own) {
        steerStep(s, id, sd, tick - (s.spawnTick[id] ?? 0), cmds[s.team[own] ?? 0] ?? 0);
      }
    }
    s.px[id] = s.x[id] ?? 0;
    s.py[id] = s.y[id] ?? 0;
    s.x[id] = (s.x[id] ?? 0) + (s.vx[id] ?? 0);
    s.y[id] = (s.y[id] ?? 0) + (s.vy[id] ?? 0);
    const x = s.x[id] ?? 0;
    const y = s.y[id] ?? 0;
    // Legacy tests only the top-left corner against the viewport. Going left or up that corner leads, so an Arcade shot's
    // first step tests the far corner there: a wide shot fired into the left or top wall still gets its hit test.
    const farX = unflown ? x + (s.w[id] ?? 0) : x;
    const farY = unflown ? y + (s.h[id] ?? 0) : y;
    if (x > a.x + a.w || farX < a.x || y > a.y + a.h || farY < a.y) {
      gemSplit(world, id, Math.max(a.x, Math.min(a.x + a.w, x)), Math.max(a.y, Math.min(a.y + a.h, y)), (((s.dir[id] ?? 0) + 4) & 7));
      despawn(world, id, s.owner[id] ?? 0);
      continue;
    }
    // Arcade only: a rock stops every shot but an earth hero's own (FUN-DESIGN 2.15).
    if (isArcade(s) && shotBlocked(s, sink, id)) {
      despawn(world, id, s.owner[id] ?? 0);
      continue;
    }
    // Arcade only, dark (STONE_SHELL_ENABLED): an armed enemy Stone Shell ends the shot and takes its damage.
    if (isArcade(s) && shellBlocks(s, sink, id)) {
      despawn(world, id, s.owner[id] ?? 0);
      continue;
    }
    // Arcade only, dark (DUST_DEVIL_ENABLED): an armed enemy Dust Devil ends the shot and takes its damage.
    if (isArcade(s) && devilBlocks(s, sink, id)) {
      despawn(world, id, s.owner[id] ?? 0);
      continue;
    }
    // Arcade only, dark (no hero row ships): an armed enemy minion ends the shot and takes its damage.
    if (isArcade(s) && minionBlocks(s, sink, id)) {
      despawn(world, id, s.owner[id] ?? 0);
      continue;
    }
    // Arcade only, live since SIM_VERSION 156 (EMBER_FLUTTER_ENABLED): a Water hero's shot douses an armed enemy Ember Flutter (no burst) before it can pop.
    if (isArcade(s) && kindOf(s, s.owner[id] ?? 0) === 2) douseFlutters(s, sink, s.team[id] ?? 0, x, y, s.w[id] ?? 0, s.h[id] ?? 0);
    // Arcade only, live since SIM_VERSION 156 (EMBER_FLUTTER_ENABLED): an armed enemy Ember Flutter pops on the shot (half burst) and ends it.
    if (isArcade(s) && flutterPops(world, sink, id)) {
      despawn(world, id, s.owner[id] ?? 0);
      continue;
    }
    // Arcade only (TERRAIN_AIR_DIVERT_ENABLED, live since SIM_VERSION 157): an air patch bends a non-air shot's velocity by a fixed step.
    if (isArcade(s)) shotDiverted(s, sink, id);
    // Arcade only: fire douses enemy Puddle and Gust traps (arcade/trap.ts) and flies on.
    if (isArcade(s) && SNAG_FIRE_ABILITIES.includes(ABILITY_DEFS[s.defId[id] ?? 0]?.id ?? '')) {
      douseTraps(s, sink, s.team[id] ?? 0, x, y, s.w[id] ?? 0, s.h[id] ?? 0);
    }
    // Arcade only: a Water hero's shot douses enemy Ember Moths (arcade/trap.ts; none exist unless withSummons).
    if (isArcade(s) && kindOf(s, s.owner[id] ?? 0) === 2) douseMoths(s, sink, s.team[id] ?? 0, x, y, s.w[id] ?? 0, s.h[id] ?? 0);
    // Arcade only: a hover shot (Glimmaw's lure-orb) stops after its travel and lingers as a hazard, then fades.
    const hov: AbilityDefB | undefined = isArcade(s) ? ALL_ABILITIES[s.defId[id] ?? 0] : undefined;
    if (hov?.hoverStopPx !== undefined) {
      if ((s.vx[id] ?? 0) !== 0 || (s.vy[id] ?? 0) !== 0) {
        if ((tick - (s.spawnTick[id] ?? 0) + 1) * (hov.speed ?? 1) >= hov.hoverStopPx) {
          s.vx[id] = 0;
          s.vy[id] = 0;
          s.expireTick[id] = tick + (hov.hoverLingerTicks ?? 0);
        }
      } else if (tick >= (s.expireTick[id] ?? 0)) {
        despawn(world, id, s.owner[id] ?? 0);
        continue;
      }
    }
    const target = controlledId(world, 1 - (s.team[id] ?? 0));
    const box = { x, y, w: s.w[id] ?? 0, h: s.h[id] ?? 0 };
    if (target < 0 || ((s.flags[target] ?? 0) & EntityFlag.translucent) !== 0
      || !aabbOverlap(box, { x: s.x[target] ?? 0, y: s.y[target] ?? 0, w: s.w[target] ?? 0, h: s.h[target] ?? 0 })) {
      // Assist is hittable (flag yAssist, dark): a shot that misses the active hero may hit the enemy assistant (no
      // onProjectileHit, no split or pierce); it ends there. A no-op without the assist block.
      if (shotHitsAssistant(s, sink, id, box)) despawn(world, id, s.owner[id] ?? 0);
      continue;
    }
    if (shardGrace(s, id) || gemPierced(s, id)) continue;
    if (isInvulnerable(s, target)) {
      // Arcade only: an invulnerable character lets bullets through; a dasher may score a perfect dodge.
      checkPerfectDodge(s, sink, id, target);
      continue;
    }
    const attacker = s.owner[id] ?? 0;
    const bubbled = isArcade(s) && gemBubbled(s, target); // read before the hit spends it
    if (isArcade(s)) {
      applyArcadeHit(world, sink, id, attacker, target, s.hp[id] ?? 0, s.defId[id] ?? 0, s.dir[id] ?? 0);
      // A parry reflected it (arcade/guard.ts): it flies on for the parrier's team.
      if (s.team[id] === s.team[target]) {
        // It retraces its step: a wide shot parried on its first one would be back past the left wall, and end there.
        s.x[id] = Math.max(s.x[id] ?? 0, a.x - (s.vx[id] ?? 0));
        continue;
      }
      // Fire burns a Snag rope (FUN-DESIGN 2.20): the hit lands as usual and the root ends.
      if (SNAG_FIRE_ABILITIES.includes(ABILITY_DEFS[s.defId[id] ?? 0]?.id ?? '')) freeRoot(s, sink, id, target);
    } else {
      const amount = computeDamage({
        base: s.hp[id] ?? 0,
        attackerMult: s.dmgMult[attacker] ?? 1,
        attEl: CHARACTERS[s.defId[attacker] ?? 0]?.element ?? 'void',
        defEl: CHARACTERS[s.defId[target] ?? 0]?.element ?? 'void',
        defReductionPct: damageDecreasePct(s, target),
      });
      s.hp[target] = (s.hp[target] ?? 0) - amount;
      sink.emit(id, SimEventKind.damage, { target, attacker, amount });
    }
    if (isArcade(s) && s.team[id] !== s.team[target]) gemSplit(world, id, x, y, s.dir[id] ?? 0);
    if (!bubbled) onProjectileHit(world, ABILITY_DEFS[s.defId[id] ?? 0]?.id ?? '', target, attacker);
    if (isArcade(s) && s.team[id] !== s.team[target] && gemPierce(s, id)) continue; // Rolling boulder (gem): flies on after its first hit
    // Arcade releases on the shooter (KNOWN-BUG:bullet-count-on-active fixed there: a tag must not strand its count).
    despawn(world, id, isArcade(s) ? attacker : hitHolder(world, id));
  }
  for (let team = 0; team < TEAM_COUNT; team++) {
    const charId = controlledId(world, team);
    if (charId < 0) continue;
    const cmd = bufferedCmd(s, team, cmds[team] ?? 0);
    if (hasCmd(cmd, Cmd.primary)) fire(world, sink, team, charId, 0, tick);
    if (hasCmd(cmd, Cmd.secondary)) fire(world, sink, team, charId, 1, tick);
  }
}
