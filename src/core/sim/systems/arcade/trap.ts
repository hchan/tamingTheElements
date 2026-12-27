import {
  TRAP_ARM_TICKS, TRAP_BLAST_PX, TRAP_BOX_PX, TRAP_COOLDOWN_TICKS, TRAP_FIRE_DAMAGE, TRAP_GUST_KB_Q4, TRAP_LIFE_TICKS,
  TRAP_MIN_GAP_PX, TRAP_PLACE_PX, TRAP_PUDDLE_LINGER_TICKS, TRAP_SPIKE_DAMAGE, TRAP_TEAM_MAX, TRAP_TRIGGER_PX, TrapKind, TrapReason,
  KNOCKBACK_Q4, HitStrength, SnagEvent, MOTH_BLAST_PX, MOTH_DAMAGE, MOTH_STEP_PX, GRAVE_TUSKS_ENABLED, TUSK_COOLDOWN_TICKS, TUSK_DAMAGE, TUSK_LIFE_TICKS,
  TUSK_OWNER, TUSK_TEAM_MAX, BRINE_LEECH_ENABLED, LEECH_TITHE_HP, FLUTTER_TITHE_HP, LEECH_COOLDOWN_TICKS, LEECH_DRIP_HP, LEECH_DRIP_TICKS, LEECH_LATCH_TICKS,
  LEECH_LIFE_TICKS, LEECH_MAX_HP, LEECH_OWNER, LEECH_SPEED_PM, ASH_MAW_ENABLED, MAW_COOLDOWN_TICKS, MAW_DAMAGE, MAW_LIFE_TICKS, MAW_OWNER, MAW_ROOT_TICKS,
  OtKind, LAVA_CRACK_ENABLED, LAVA_COOLDOWN_TICKS, LAVA_LIFE_TICKS, LAVA_OWNER, LAVA_POOL_DRIP_HP, LAVA_POOL_DRIP_TICKS, LAVA_POOL_TICKS, LAVA_TEAM_MAX,
  BLOAT_SLIME_ENABLED, SLIME_COOLDOWN_TICKS, SLIME_LIFE_TICKS, SLIME_LINGER_TICKS, SLIME_OWNER, SLIME_SLOW_TICKS, SLIME_SPLASH_PX,
  RIME_URCHIN_ENABLED, URCHIN_COOLDOWN_TICKS, URCHIN_DAMAGE, URCHIN_LIFE_TICKS, URCHIN_OWNER,
  RESONANCE_CHIME_ENABLED, STONE_SHELL_ENABLED, DUST_DEVIL_ENABLED, EMBER_FLUTTER_ENABLED, GNARLROOT_ENABLED, GNARL_COOLDOWN_TICKS, GNARL_LIFE_TICKS, FLUTTER_COOLDOWN_TICKS, FLUTTER_LIFE_TICKS, DEVIL_COOLDOWN_TICKS, DEVIL_LIFE_TICKS, SHELL_COOLDOWN_TICKS, SHELL_LIFE_TICKS, SHELL_TEAM_MAX, CHIME_OWNER, CHIME_DAMAGE, CHIME_RING_GAP_TICKS, CHIME_RING2_PM, CHIME_LIFE_TICKS, CHIME_COOLDOWN_TICKS,
} from '../../../data/arcade';
import { MINIONS_DEFAULT } from '../../../data/arcade-minions';
import { flagBit } from '../../../flags';
import { DIR8_X, DIR8_Y, dir8FromSigns } from '../../../math/dir8';
import { inFight, isArcade, now } from '../../clock';
import type { Command } from '../../commands';
import { SimEventKind, type EventSink } from '../../events';
import {
  ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, TEAM_COUNT, ARCADE_T, ARCADE_TEAM_BASE, ArcadeT, TRAP_STRIDE, TRAP_TABLE, TRAP_WORLD_MAX, TrapF, World as W, type SimState,
} from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { CHARACTERS } from '../../../data/characters';
import { castDir } from './aim';
import { pending, Press, usePress } from './buffer';
import { isShell, stepShell } from './trap-shell';
import { isDevil, stepDevil } from './trap-devil';
import { isFlutter, stepFlutter } from './trap-flutter';
import { stepMinion } from './trap-minion';
import { minionRowOf } from './trap-minion-row';
import { minionAreaHit } from './trap-minion-area';
import { burnGnarl, isGnarl, stepGnarl } from './trap-gnarl';
import { stepAmbientWeather } from './ambient-weather-step';
import { stepGems } from './gems';
import { stepHazard } from './hazard';
import { stepLuminance } from './luminance';
import { applyArcadeHit, TRAP_BOMB_DEF, TRAP_CHIME_DEF, TRAP_MAW_DEF, TRAP_SPIKE_DEF, TRAP_TUSK_DEF, TRAP_URCHIN_DEF } from './hit';
import { applyOt, douseBurn } from './over-time';
import { setKnockback } from './knockback';
import { freeRoot } from './snag';
import { isFree, isInvulnerable } from './stun';
import { blastCover, kindOf, patchOver, stageOf } from './terrain';

/**
 * Traps (WP 39, ideas/done/wp39-bomb-trap.md). A trap is a TRAP_BOX_PX square in the world trap table
 * (`TRAP_TABLE`, TRAP_WORLD_MAX entries of `TrapF` fields; kind 0 = free, scanned in index order, never compacted).
 * It belongs to its team: it only ever affects the other team's controlled fighter, and only one that is not
 * invulnerable. Times are game ticks, so a freeze or a super pauses the fuse.
 */

const EARTH = 3;
const slotBase = (slot: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE;
/** `slotBase` for the Remove spell scan (spell-remove.ts). */
export const trapEntryBase = slotBase;

const SUMMONS_BIT = flagBit('withSummons');

/**
 * The trap kind `id` plants: its element (1..4), else the stage element, else the Fire Bomb (void heroes). With
 * `withSummons` on a fire hero plants the Ember Moth (TrapKind.moth) instead of the Fire Bomb.
 */
export function trapKindOf(s: SimState, id: number): number {
  const own = kindOf(s, id);
  if (own === TrapKind.fireBomb && ((s.world[W.flags] ?? 0) & SUMMONS_BIT) !== 0) return TrapKind.moth;
  if (own >= TrapKind.fireBomb && own <= TrapKind.gust) return own;
  const stage = stageOf(s);
  return stage >= TrapKind.fireBomb && stage <= TrapKind.gust ? stage : TrapKind.fireBomb;
}

/** True when `id` is Pax planting or owning a Grave Tusks Spike: `tusks` (the dark flag, default GRAVE_TUSKS_ENABLED) is on and the owner is Pax. */
function isTusk(s: SimState, id: number, kind: number, tusks: boolean): boolean {
  return tusks && kind === TrapKind.spike && CHARACTERS[s.defId[id] ?? 0]?.id === TUSK_OWNER;
}

/** True when `id` is Curomo planting or owning a Brine Leech Puddle: `leech` (the dark flag, default BRINE_LEECH_ENABLED) is on. */
function isLeech(s: SimState, id: number, kind: number, leech: boolean): boolean {
  return leech && kind === TrapKind.puddle && CHARACTERS[s.defId[id] ?? 0]?.id === LEECH_OWNER;
}

/** True when `id` is Sindarosa with the Ash Maw flag `maw` (default ASH_MAW_ENABLED) on: her trap is then a Spike variant whatever her element. */
function isMaw(s: SimState, id: number, maw: boolean): boolean {
  return maw && CHARACTERS[s.defId[id] ?? 0]?.id === MAW_OWNER;
}

/** True when `id` is Lavax with the Lava Crack flag `lava` (default LAVA_CRACK_ENABLED) on and `kind` is the Fire Bomb. */
function isLava(s: SimState, id: number, kind: number, lava: boolean): boolean {
  return lava && kind === TrapKind.fireBomb && CHARACTERS[s.defId[id] ?? 0]?.id === LAVA_OWNER;
}

/** True when `id` is Ishimi with the Bloat Slime flag `slime` (default BLOAT_SLIME_ENABLED) on and `kind` is the Puddle. */
function isSlime(s: SimState, id: number, kind: number, slime: boolean): boolean {
  return slime && kind === TrapKind.puddle && CHARACTERS[s.defId[id] ?? 0]?.id === SLIME_OWNER;
}

/** True when `id` is Morblass with the Rime Urchin flag `urchin` (default RIME_URCHIN_ENABLED) on: her trap is then a Spike variant. */
function isUrchin(s: SimState, id: number, urchin: boolean): boolean {
  return urchin && CHARACTERS[s.defId[id] ?? 0]?.id === URCHIN_OWNER;
}

/** True when `id` is Echo with the Resonance Chime flag `chime` (default RESONANCE_CHIME_ENABLED) on and `kind` is the Gust. */
function isChime(s: SimState, id: number, kind: number, chime: boolean): boolean {
  return chime && kind === TrapKind.gust && CHARACTERS[s.defId[id] ?? 0]?.id === CHIME_OWNER;
}

/** Live traps of `team` (derived from the table, never stored). */
export function trapCount(s: SimState, team: number): number {
  let n = 0;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    if ((s.arcade[b + TrapF.kind] ?? 0) !== 0 && s.arcade[b + TrapF.team] === team) n++;
  }
  return n;
}

/** The first free table slot, or -1 when a trap closer than TRAP_MIN_GAP_PX (on both axes) blocks the spot or none is free. */
function freeSlot(s: SimState, x: number, y: number): number {
  let free = -1;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    if ((s.arcade[b + TrapF.kind] ?? 0) === 0) {
      if (free < 0) free = slot;
    } else if (Math.abs((s.arcade[b + TrapF.x] ?? 0) - x) < TRAP_MIN_GAP_PX && Math.abs((s.arcade[b + TrapF.y] ?? 0) - y) < TRAP_MIN_GAP_PX) {
      return -1;
    }
  }
  return free;
}

/**
 * `team`'s controlled fighter plants its trap on a pending trap press: TRAP_PLACE_PX ahead of its centre along its aim,
 * clamped to the arena. Refused (nothing spent, the press stays buffered) outside the fight, while not `isFree`
 * (stunned, dashing, charging, in a super, block-stun or weather recovery), on cooldown, at TRAP_TEAM_MAX live traps,
 * inside an earth rock, or within TRAP_MIN_GAP_PX of another trap. A rooted or guarding fighter may plant. Emits
 * `trapPlaced {slot, trap, x, y, team}` (trap: the TrapKind) and starts the cooldown (and the TRAP_CAST_TICKS walk lock, `inTrapRecovery`).
 */
export function castTrap(world: SimWorld, sink: EventSink, team: number, tusks: boolean = GRAVE_TUSKS_ENABLED, leech: boolean = BRINE_LEECH_ENABLED, maw: boolean = ASH_MAW_ENABLED, lava: boolean = LAVA_CRACK_ENABLED, slime: boolean = BLOAT_SLIME_ENABLED, urchin: boolean = RIME_URCHIN_ENABLED, chime: boolean = RESONANCE_CHIME_ENABLED, shell: boolean = STONE_SHELL_ENABLED, devil: boolean = DUST_DEVIL_ENABLED, flutter: boolean = EMBER_FLUTTER_ENABLED, thorn: boolean = GNARLROOT_ENABLED, minions: Readonly<Record<string, number>> = MINIONS_DEFAULT): void {
  const s = world.state;
  const id = controlledId(world, team);
  const g = now(s);
  if (id < 0 || !pending(s, team, Press.trap) || !inFight(s) || !isFree(s, id)) return;
  const tusk = isTusk(s, id, trapKindOf(s, id), tusks);
  const mw = isMaw(s, id, maw);
  const lch = isLeech(s, id, trapKindOf(s, id), leech);
  const lv = isLava(s, id, trapKindOf(s, id), lava);
  const sl = isSlime(s, id, trapKindOf(s, id), slime);
  const ur = isUrchin(s, id, urchin);
  const ch = isChime(s, id, trapKindOf(s, id), chime);
  const sh = isShell(s, id, trapKindOf(s, id), shell);
  const dv = isDevil(s, id, trapKindOf(s, id), devil);
  const fl = isFlutter(s, id, trapKindOf(s, id), flutter);
  const gn = isGnarl(s, id, trapKindOf(s, id), thorn);
  const mr = minionRowOf(s, id, minions);
  if (g < (s.arcade[id * ARCADE_E + ArcadeE.trapReadyAt] ?? 0) || trapCount(s, team) >= (mr ? Math.min(mr.cap, 2) : sh ? SHELL_TEAM_MAX : tusk ? TUSK_TEAM_MAX : lv ? LAVA_TEAM_MAX : TRAP_TEAM_MAX)) return;
  const d = castDir(s, id);
  const ar = world.arena;
  const cx = (s.x[id] ?? 0) + (s.w[id] ?? 0) / 2 + (DIR8_X[d] ?? 0) * TRAP_PLACE_PX;
  const cy = (s.y[id] ?? 0) + (s.h[id] ?? 0) / 2 + (DIR8_Y[d] ?? 0) * TRAP_PLACE_PX;
  const x = Math.trunc(Math.min(Math.max(cx - TRAP_BOX_PX / 2, ar.x), ar.x + ar.w - TRAP_BOX_PX));
  const y = Math.trunc(Math.min(Math.max(cy - TRAP_BOX_PX / 2, ar.y), ar.y + ar.h - TRAP_BOX_PX));
  if (stageOf(s) === EARTH && patchOver(s, x, y, TRAP_BOX_PX, TRAP_BOX_PX) >= 0) return;
  const slot = freeSlot(s, x, y);
  if (slot < 0) return;
  const kind = mr ? TrapKind.minion : mw || ur ? TrapKind.spike : trapKindOf(s, id);
  const b = slotBase(slot);
  const a = s.arcade;
  a[b + TrapF.kind] = kind;
  a[b + TrapF.x] = x;
  a[b + TrapF.y] = y;
  a[b + TrapF.team] = team;
  a[b + TrapF.armAt] = g + TRAP_ARM_TICKS;
  a[b + TrapF.endAt] = g + TRAP_ARM_TICKS + (mr ? mr.life : gn ? GNARL_LIFE_TICKS : fl ? FLUTTER_LIFE_TICKS : dv ? DEVIL_LIFE_TICKS : sh ? SHELL_LIFE_TICKS : tusk ? TUSK_LIFE_TICKS : ch ? CHIME_LIFE_TICKS : ur ? URCHIN_LIFE_TICKS : mw ? MAW_LIFE_TICKS : lch ? LEECH_LIFE_TICKS : lv ? LAVA_LIFE_TICKS : sl ? SLIME_LIFE_TICKS : TRAP_LIFE_TICKS[kind] ?? 0);
  a[b + TrapF.owner] = id;
  a[id * ARCADE_E + ArcadeE.trapReadyAt] = g + (mr ? mr.cooldown : gn ? GNARL_COOLDOWN_TICKS : fl ? FLUTTER_COOLDOWN_TICKS : dv ? DEVIL_COOLDOWN_TICKS : sh ? SHELL_COOLDOWN_TICKS : tusk ? TUSK_COOLDOWN_TICKS : ch ? CHIME_COOLDOWN_TICKS : ur ? URCHIN_COOLDOWN_TICKS : mw ? MAW_COOLDOWN_TICKS : lch ? LEECH_COOLDOWN_TICKS : lv ? LAVA_COOLDOWN_TICKS : sl ? SLIME_COOLDOWN_TICKS : TRAP_COOLDOWN_TICKS);
  if (mr) s.hp[id] = Math.max(1, (s.hp[id] ?? 0) - mr.tithe);
  else if (lch || fl) s.hp[id] = Math.max(1, (s.hp[id] ?? 0) - (fl ? FLUTTER_TITHE_HP : LEECH_TITHE_HP));
  usePress(s, team, Press.trap);
  sink.emit(id, SimEventKind.trapPlaced, { slot, trap: kind, x, y, team });
}

/** True when `foe`'s box overlaps the square of side `size` centred on (`cx`, `cy`). */
function inSquare(s: SimState, foe: number, cx: number, cy: number, size: number): boolean {
  const x = s.x[foe] ?? 0;
  const y = s.y[foe] ?? 0;
  const h = size / 2;
  return x < cx + h && cx - h < x + (s.w[foe] ?? 0) && y < cy + h && cy - h < y + (s.h[foe] ?? 0);
}

/** The 8-way direction from (`cx`, `cy`) to `foe`'s centre: a diagonal unless one offset is 2x the other (as `dirToward`). */
function awayDir(s: SimState, foe: number, cx: number, cy: number, team: number): number {
  const dx = (s.x[foe] ?? 0) + (s.w[foe] ?? 0) / 2 - cx;
  const dy = (s.y[foe] ?? 0) + (s.h[foe] ?? 0) / 2 - cy;
  const d = dir8FromSigns(Math.abs(dx) * 2 <= Math.abs(dy) ? 0 : dx, Math.abs(dy) * 2 <= Math.abs(dx) ? 0 : dy);
  return d >= 0 ? d : team === 0 ? 0 : 4;
}

/** Moves an armed Ember Moth up to MOTH_STEP_PX per axis toward `foe`'s centre (integer maths), clamped to the arena. */
function chaseMoth(world: SimWorld, slot: number, foe: number): void {
  if (foe < 0) return;
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  const ar = world.arena;
  const x = a[b + TrapF.x] ?? 0;
  const y = a[b + TrapF.y] ?? 0;
  const dx = Math.trunc((s.x[foe] ?? 0) + (s.w[foe] ?? 0) / 2 - (x + TRAP_BOX_PX / 2));
  const dy = Math.trunc((s.y[foe] ?? 0) + (s.h[foe] ?? 0) / 2 - (y + TRAP_BOX_PX / 2));
  const nx = x + Math.min(Math.max(dx, -MOTH_STEP_PX), MOTH_STEP_PX);
  const ny = y + Math.min(Math.max(dy, -MOTH_STEP_PX), MOTH_STEP_PX);
  a[b + TrapF.x] = Math.min(Math.max(nx, ar.x), ar.x + ar.w - TRAP_BOX_PX);
  a[b + TrapF.y] = Math.min(Math.max(ny, ar.y), ar.y + ar.h - TRAP_BOX_PX);
}

/**
 * One Brine Leech tick (armed, in the fight; `foe` -1: none). Unlatched: step toward `foe` (LEECH_SPEED_PM of the owner's speed per
 * axis, integer maths) and latch on overlap unless the foe guards (`armAt` becomes -1, `endAt` the latch end, at most LEECH_MAX_HP drips).
 * Latched: it rides the foe, refreshes the Puddle slow, drips LEECH_DRIP_HP per LEECH_DRIP_TICKS (never below 1 hp) and ends when the
 * host lands a hit (the host team's `confirmTick`) or Cleanse cleared the slow or the host dashes (`dashUntil`). Casting costs Curomo LEECH_TITHE_HP (never below 1 hp). Reuses TrapF only (no new fields).
 */
function stepLeech(world: SimWorld, sink: EventSink, slot: number, foe: number): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  const g = now(s);
  if (foe < 0) return;
  const latched = (a[b + TrapF.armAt] ?? 0) < 0;
  if (latched) {
    const fe = foe * ARCADE_E;
    if ((a[fe + ArcadeE.trapSlowUntil] ?? 0) <= g || (a[fe + ArcadeE.dashUntil] ?? 0) > g || (a[ARCADE_TEAM_BASE + (1 - (a[b + TrapF.team] ?? 0)) * ARCADE_T + ArcadeT.confirmTick] ?? 0) > g) {
      endTrap(s, sink, slot, TrapReason.doused);
      return;
    }
  } else {
    const step = Math.max(1, Math.trunc(((s.speed[a[b + TrapF.owner] ?? 0] ?? 0) * LEECH_SPEED_PM) / 1000));
    const ar = world.arena;
    const x = a[b + TrapF.x] ?? 0;
    const y = a[b + TrapF.y] ?? 0;
    const dx = Math.trunc((s.x[foe] ?? 0) + (s.w[foe] ?? 0) / 2 - (x + TRAP_BOX_PX / 2));
    const dy = Math.trunc((s.y[foe] ?? 0) + (s.h[foe] ?? 0) / 2 - (y + TRAP_BOX_PX / 2));
    a[b + TrapF.x] = Math.min(Math.max(x + Math.min(Math.max(dx, -step), step), ar.x), ar.x + ar.w - TRAP_BOX_PX);
    a[b + TrapF.y] = Math.min(Math.max(y + Math.min(Math.max(dy, -step), step), ar.y), ar.y + ar.h - TRAP_BOX_PX);
    const cx = (a[b + TrapF.x] ?? 0) + TRAP_BOX_PX / 2;
    const cy = (a[b + TrapF.y] ?? 0) + TRAP_BOX_PX / 2;
    if (isInvulnerable(s, foe) || g < (a[foe * ARCADE_E + ArcadeE.blockUntil] ?? 0) || !inSquare(s, foe, cx, cy, TRAP_BOX_PX)) return;
    a[b + TrapF.armAt] = -1;
    a[b + TrapF.endAt] = g + Math.min(LEECH_LATCH_TICKS, LEECH_MAX_HP * LEECH_DRIP_TICKS);
  }
  a[foe * ARCADE_E + ArcadeE.trapSlowUntil] = g + 2;
  if (((a[b + TrapF.endAt] ?? 0) - g) % LEECH_DRIP_TICKS === 0 && (a[b + TrapF.endAt] ?? 0) > g) {
    s.hp[foe] = Math.max(1, (s.hp[foe] ?? 0) - LEECH_DRIP_HP);
  }
}

/** Frees `slot` with `trapTriggered {slot, trap, reason, x, y, team}` (sourceId: the owner). */
function endTrap(s: SimState, sink: EventSink, slot: number, reason: number): void {
  const b = slotBase(slot);
  const a = s.arcade;
  sink.emit(a[b + TrapF.owner] ?? 0, SimEventKind.trapTriggered, {
    slot, trap: a[b + TrapF.kind] ?? 0, reason, x: a[b + TrapF.x] ?? 0, y: a[b + TrapF.y] ?? 0, team: a[b + TrapF.team] ?? 0,
  });
  a.fill(0, b, b + TRAP_STRIDE);
}

/** Ends one trap entry with the normal `trapTriggered` event (`reason`) and no effect on anyone (the Remove spell). */
export function removeTrapEntry(s: SimState, sink: EventSink, slot: number, reason: number): void {
  endTrap(s, sink, slot, reason);
}

/**
 * Fires trap `slot` (`reason` overlap or timeout, the same effect either way) on `foe` (-1: none vulnerable): the
 * Fire Bomb hits a foe in its TRAP_BLAST_PX square (a fire hit: it burns a Snag rope and douses enemy Puddles and
 * Gusts in the blast); the Spike hits a foe in its trigger box (medium hit, a longer stun, juggle +1, light
 * knockback); the Gust shoves one there TRAP_GUST_KB_Q4 away from the trap (no damage, never guarded); the Ember Moth (withSummons, dark) bursts for MOTH_DAMAGE in a MOTH_BLAST_PX square (cover-checked, douses nothing).
 */
function fireTrap(world: SimWorld, sink: EventSink, slot: number, foe: number, reason: number, tusks: boolean, maw: boolean, lava: boolean, urchin: boolean, chime: boolean): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  const kind = a[b + TrapF.kind] ?? 0;
  const owner = a[b + TrapF.owner] ?? 0;
  const cx = (a[b + TrapF.x] ?? 0) + TRAP_BOX_PX / 2;
  const cy = (a[b + TrapF.y] ?? 0) + TRAP_BOX_PX / 2;
  const team = a[b + TrapF.team] ?? 0;
  const lv = isLava(s, owner, kind, lava);
  const ch = isChime(s, owner, kind, chime);
  endTrap(s, sink, slot, reason);
  if (lv) {
    const e = now(s) + LAVA_POOL_TICKS;
    a[b + TrapF.kind] = TrapKind.fireBomb;
    a[b + TrapF.x] = cx - TRAP_BOX_PX / 2;
    a[b + TrapF.y] = cy - TRAP_BOX_PX / 2;
    a[b + TrapF.team] = team;
    a[b + TrapF.armAt] = -1;
    a[b + TrapF.endAt] = e;
    a[b + TrapF.owner] = owner;
  }
  const blast = kind === TrapKind.moth ? MOTH_BLAST_PX : TRAP_BLAST_PX;
  if (kind === TrapKind.fireBomb) douseTraps(s, sink, team, cx - blast / 2, cy - blast / 2, blast, blast);
  if (kind === TrapKind.fireBomb || kind === TrapKind.moth) {
    minionAreaHit(s, sink, team, cx - blast / 2, cy - blast / 2, blast, blast, kind === TrapKind.moth ? MOTH_DAMAGE : TRAP_FIRE_DAMAGE); // dark minions
  }
  if (foe < 0 || !inSquare(s, foe, cx, cy, kind === TrapKind.fireBomb || kind === TrapKind.moth ? blast : TRAP_BOX_PX + 2 * TRAP_TRIGGER_PX)) return;
  const dir = awayDir(s, foe, cx, cy, team);
  if (kind === TrapKind.fireBomb) {
    if (blastCover(s, sink, owner, cx, cy, foe)) return;
    const dealt = applyArcadeHit(world, sink, owner, owner, foe, TRAP_FIRE_DAMAGE, TRAP_BOMB_DEF, dir);
    freeRoot(s, sink, owner, foe);
    if (lv && dealt > 0) applyOt(world, sink, owner, foe, OtKind.burning);
  } else if (kind === TrapKind.moth) {
    if (blastCover(s, sink, owner, cx, cy, foe)) return;
    applyArcadeHit(world, sink, owner, owner, foe, MOTH_DAMAGE, TRAP_BOMB_DEF, dir);
  } else if (kind === TrapKind.spike) {
    const tusk = isTusk(s, owner, kind, tusks);
    const mw = isMaw(s, owner, maw);
    const ur = isUrchin(s, owner, urchin);
    if (applyArcadeHit(world, sink, owner, owner, foe, tusk ? TUSK_DAMAGE : ur ? URCHIN_DAMAGE : mw ? MAW_DAMAGE : TRAP_SPIKE_DAMAGE, tusk ? TRAP_TUSK_DEF : ur ? TRAP_URCHIN_DEF : mw ? TRAP_MAW_DEF : TRAP_SPIKE_DEF, dir) > 0) {
      if (mw) mawBite(world, sink, owner, foe);
      setKnockback(s, foe, KNOCKBACK_Q4[HitStrength.light], dir);
      a[foe * ARCADE_E + ArcadeE.juggle] = (a[foe * ARCADE_E + ArcadeE.juggle] ?? 0) + 1;
    }
  } else if (ch) {
    applyArcadeHit(world, sink, owner, owner, foe, CHIME_DAMAGE, TRAP_CHIME_DEF, dir);
    a[b + TrapF.kind] = TrapKind.gust;
    a[b + TrapF.x] = cx - TRAP_BOX_PX / 2;
    a[b + TrapF.y] = cy - TRAP_BOX_PX / 2;
    a[b + TrapF.team] = team;
    a[b + TrapF.armAt] = -1;
    a[b + TrapF.endAt] = now(s) + CHIME_RING_GAP_TICKS;
    a[b + TrapF.owner] = owner;
  } else if (kind === TrapKind.gust) {
    a[foe * ARCADE_E + ArcadeE.wallBounced] = 0;
    setKnockback(s, foe, TRAP_GUST_KB_Q4, dir);
  }
}

/** Chime stage 2 (a chime gust entry with armAt -1): on `endAt` it rings over a CHIME_RING2_PM-wide trigger square (a guard blocks, an invulnerable or absent foe is missed) and is freed. */
function stepChimeRing2(world: SimWorld, sink: EventSink, slot: number, foe: number, fight: boolean): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  if (now(s) < (a[b + TrapF.endAt] ?? 0)) return;
  const owner = a[b + TrapF.owner] ?? 0;
  const cx = (a[b + TrapF.x] ?? 0) + TRAP_BOX_PX / 2;
  const cy = (a[b + TrapF.y] ?? 0) + TRAP_BOX_PX / 2;
  endTrap(s, sink, slot, TrapReason.timeout);
  if (!fight || foe < 0 || isInvulnerable(s, foe) || !inSquare(s, foe, cx, cy, Math.trunc(((TRAP_BOX_PX + 2 * TRAP_TRIGGER_PX) * CHIME_RING2_PM) / 1000))) return;
  applyArcadeHit(world, sink, owner, owner, foe, CHIME_DAMAGE, TRAP_CHIME_DEF, awayDir(s, foe, cx, cy, a[b + TrapF.team] ?? 0));
}

/** Bloat Slime burst on `foe` (-1: none): a foe in the splash square is slowed SLIME_SLOW_TICKS and loses any burn; the slot becomes the sticky floor (armAt -1) lasting SLIME_LINGER_TICKS. */
function burstSlime(world: SimWorld, slot: number, foe: number): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  const g = now(s);
  const cx = (a[b + TrapF.x] ?? 0) + TRAP_BOX_PX / 2;
  const cy = (a[b + TrapF.y] ?? 0) + TRAP_BOX_PX / 2;
  if (foe >= 0 && inSquare(s, foe, cx, cy, SLIME_SPLASH_PX)) a[foe * ARCADE_E + ArcadeE.trapSlowUntil] = g + SLIME_SLOW_TICKS;
  a[b + TrapF.armAt] = -1;
  a[b + TrapF.endAt] = g + SLIME_LINGER_TICKS;
}

/** One sticky-floor tick (a slime puddle entry with armAt -1): a foe standing in the splash square stays slowed (as the Puddle); freed at `endAt`. */
function stepSlimeFloor(world: SimWorld, sink: EventSink, slot: number, foe: number, fight: boolean): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  const g = now(s);
  if (fight && foe >= 0 && !isInvulnerable(s, foe)
    && inSquare(s, foe, (a[b + TrapF.x] ?? 0) + TRAP_BOX_PX / 2, (a[b + TrapF.y] ?? 0) + TRAP_BOX_PX / 2, SLIME_SPLASH_PX)) {
    a[foe * ARCADE_E + ArcadeE.trapSlowUntil] = Math.max(a[foe * ARCADE_E + ArcadeE.trapSlowUntil] ?? 0, g + 2);
  }
  if (g >= (a[b + TrapF.endAt] ?? 0)) endTrap(s, sink, slot, TrapReason.timeout);
}

/**
 * One Lava Crack pool tick (a fireBomb entry with armAt -1): a foe standing in it, not invulnerable and not guarding, loses LAVA_POOL_DRIP_HP
 * (never below 1 hp) every LAVA_POOL_DRIP_TICKS before `endAt` (the last drip on `endAt` itself); the pool is freed at `endAt`.
 */
function stepLavaPool(world: SimWorld, sink: EventSink, slot: number, foe: number, fight: boolean): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  const g = now(s);
  const endAt = a[b + TrapF.endAt] ?? 0;
  if (fight && foe >= 0 && g <= endAt && (endAt - g) % LAVA_POOL_DRIP_TICKS === 0 && !isInvulnerable(s, foe) && g >= (a[foe * ARCADE_E + ArcadeE.blockUntil] ?? 0)
    && inSquare(s, foe, (a[b + TrapF.x] ?? 0) + TRAP_BOX_PX / 2, (a[b + TrapF.y] ?? 0) + TRAP_BOX_PX / 2, TRAP_BOX_PX + 2 * TRAP_TRIGGER_PX)) {
    s.hp[foe] = Math.max(1, (s.hp[foe] ?? 0) - LAVA_POOL_DRIP_HP);
  }
  if (g >= endAt) endTrap(s, sink, slot, TrapReason.timeout);
}

/** Ash Maw bite on a foe that took the hit: a MAW_ROOT_TICKS Snag root (skipped when already rooted or in the post-root immunity) and burning (a no-op without withOverTime). */
function mawBite(world: SimWorld, sink: EventSink, owner: number, foe: number): void {
  const s = world.state;
  const e = foe * ARCADE_E;
  const g = now(s);
  if ((s.arcade[e + ArcadeE.rootUntil] ?? 0) <= g && (s.arcade[e + ArcadeE.rootImmuneUntil] ?? 0) <= g) {
    s.arcade[e + ArcadeE.rootUntil] = g + MAW_ROOT_TICKS;
    sink.emit(owner, SimEventKind.snag, { id: foe, reason: SnagEvent.rooted });
  }
  applyOt(world, sink, owner, foe, OtKind.burning);
}

/**
 * Ember Moth counterplay (withSummons, dark; no burst, `trapTriggered` doused): a live moth is removed when its owner is KO'd, or
 * when an armed enemy Puddle overlaps it. `douseMoths` handles a Water cast. Nothing exists with the flag off.
 */
function stepMothCounter(s: SimState, sink: EventSink): void {
  const a = s.arcade;
  const g = now(s);
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    if (a[b + TrapF.kind] !== TrapKind.moth) continue;
    if ((s.hp[a[b + TrapF.owner] ?? 0] ?? 0) <= 0) {
      endTrap(s, sink, slot, TrapReason.doused);
      continue;
    }
    const mx = a[b + TrapF.x] ?? 0;
    const my = a[b + TrapF.y] ?? 0;
    for (let p = 0; p < TRAP_WORLD_MAX; p++) {
      const pb = slotBase(p);
      if (a[pb + TrapF.kind] !== TrapKind.puddle || a[pb + TrapF.team] === a[b + TrapF.team] || g < (a[pb + TrapF.armAt] ?? 0)) continue;
      if (Math.abs((a[pb + TrapF.x] ?? 0) - mx) < TRAP_BOX_PX && Math.abs((a[pb + TrapF.y] ?? 0) - my) < TRAP_BOX_PX) {
        endTrap(s, sink, slot, TrapReason.doused);
        break;
      }
    }
  }
}

/** A Water cast from `team` over the box douses every other-team Ember Moth it overlaps (no burst). */
export function douseMoths(s: SimState, sink: EventSink, team: number, x: number, y: number, w: number, h: number): void {
  const a = s.arcade;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    if (a[b + TrapF.kind] !== TrapKind.moth || a[b + TrapF.team] === team) continue;
    const tx = a[b + TrapF.x] ?? 0;
    const ty = a[b + TrapF.y] ?? 0;
    if (x < tx + TRAP_BOX_PX && tx < x + w && y < ty + TRAP_BOX_PX && ty < y + h) endTrap(s, sink, slot, TrapReason.doused);
  }
}

/**
 * The per-tick trap pass, table order: `trapArmed` on the arming tick; then an armed trap whose trigger box (TRAP_BOX_PX
 * inflated by TRAP_TRIGGER_PX) holds the other team's controlled, vulnerable fighter fires on it (`overlap`), except
 * the Puddle, which slows it (its `trapSlowUntil` becomes now + TRAP_PUDDLE_LINGER_TICKS) and stays; a trap at its
 * `endAt` fires where it stands (`timeout`; a Puddle just dries up). Nothing fires outside the fight phase.
 */
export function stepTraps(world: SimWorld, sink: EventSink, tusks: boolean = GRAVE_TUSKS_ENABLED, leech: boolean = BRINE_LEECH_ENABLED, maw: boolean = ASH_MAW_ENABLED, lava: boolean = LAVA_CRACK_ENABLED, slime: boolean = BLOAT_SLIME_ENABLED, urchin: boolean = RIME_URCHIN_ENABLED, chime: boolean = RESONANCE_CHIME_ENABLED, shell: boolean = STONE_SHELL_ENABLED, devil: boolean = DUST_DEVIL_ENABLED, flutter: boolean = EMBER_FLUTTER_ENABLED, thorn: boolean = GNARLROOT_ENABLED, minions: Readonly<Record<string, number>> = MINIONS_DEFAULT): void {
  const s = world.state;
  const a = s.arcade;
  const g = now(s);
  const fight = inFight(s);
  stepMothCounter(s, sink);
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    const kind = a[b + TrapF.kind] ?? 0;
    if (kind === 0) continue;
    const armAt = a[b + TrapF.armAt] ?? 0;
    if (kind === TrapKind.fireBomb && armAt < 0) {
      stepLavaPool(world, sink, slot, controlledId(world, 1 - (a[b + TrapF.team] ?? 0)), fight);
      continue;
    }
    if (kind === TrapKind.minion) {
      stepMinion(world, sink, slot, minions);
      continue;
    }
    if (armAt < 0 && isChime(s, a[b + TrapF.owner] ?? 0, kind, chime)) {
      stepChimeRing2(world, sink, slot, controlledId(world, 1 - (a[b + TrapF.team] ?? 0)), fight);
      continue;
    }
    if (kind === TrapKind.puddle && armAt < 0 && isSlime(s, a[b + TrapF.owner] ?? 0, kind, slime)) {
      stepSlimeFloor(world, sink, slot, controlledId(world, 1 - (a[b + TrapF.team] ?? 0)), fight);
      continue;
    }
    if (kind === TrapKind.spike && isShell(s, a[b + TrapF.owner] ?? 0, kind, shell)) {
      stepShell(world, sink, slot);
      continue;
    }
    if (kind === TrapKind.gust && isDevil(s, a[b + TrapF.owner] ?? 0, kind, devil)) {
      stepDevil(world, sink, slot);
      continue;
    }
    if (kind === TrapKind.spike && isGnarl(s, a[b + TrapF.owner] ?? 0, kind, thorn)) {
      stepGnarl(world, sink, slot);
      continue;
    }
    if (kind === TrapKind.fireBomb && isFlutter(s, a[b + TrapF.owner] ?? 0, kind, flutter)) {
      stepFlutter(world, sink, slot);
      continue;
    }
    if (g === armAt) sink.emit(a[b + TrapF.owner] ?? 0, SimEventKind.trapArmed, { slot, trap: kind });
    if (g < armAt || !fight) continue;
    const foe = controlledId(world, 1 - (a[b + TrapF.team] ?? 0));
    if (kind === TrapKind.moth) chaseMoth(world, slot, foe);
    if (isLeech(s, a[b + TrapF.owner] ?? 0, kind, leech)) {
      if (g >= (a[b + TrapF.endAt] ?? 0)) endTrap(s, sink, slot, TrapReason.timeout);
      else stepLeech(world, sink, slot, foe);
      continue;
    }
    const cx = (a[b + TrapF.x] ?? 0) + TRAP_BOX_PX / 2;
    const cy = (a[b + TrapF.y] ?? 0) + TRAP_BOX_PX / 2;
    const reach = foe >= 0 && !isInvulnerable(s, foe) && inSquare(s, foe, cx, cy, kind === TrapKind.moth ? MOTH_BLAST_PX : TRAP_BOX_PX + 2 * TRAP_TRIGGER_PX);
    const timeout = g >= (a[b + TrapF.endAt] ?? 0);
    if (kind === TrapKind.puddle && isSlime(s, a[b + TrapF.owner] ?? 0, kind, slime) && !timeout) {
      if (reach) burstSlime(world, slot, foe);
    } else if (kind === TrapKind.puddle) {
      if (reach) {
        a[foe * ARCADE_E + ArcadeE.trapSlowUntil] = g + TRAP_PUDDLE_LINGER_TICKS;
        douseBurn(s, sink, foe);
      }
      if (timeout) endTrap(s, sink, slot, TrapReason.timeout);
    } else if (reach || timeout) {
      fireTrap(world, sink, slot, foe >= 0 && !isInvulnerable(s, foe) ? foe : -1, reach ? TrapReason.overlap : TrapReason.timeout, tusks, maw, lava, urchin, chime);
    }
  }
}

/**
 * Fire from `team` over the box (`x`, `y`, `w`, `h`): a fire shot (SNAG_FIRE_ABILITIES) or a Fire Bomb blast douses
 * every other-team Puddle and Gust it overlaps (`trapTriggered` doused); a shot flies on. Bombs and Spikes ignore fire, except a Rime Urchin (dark flag), which a fire hit douses instantly.
 */
export function douseTraps(s: SimState, sink: EventSink, team: number, x: number, y: number, w: number, h: number, urchin: boolean = RIME_URCHIN_ENABLED, thorn: boolean = GNARLROOT_ENABLED): void {
  const a = s.arcade;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    const kind = a[b + TrapF.kind] ?? 0;
    const rime = kind === TrapKind.spike && isUrchin(s, a[b + TrapF.owner] ?? 0, urchin);
    const gnarl = kind === TrapKind.spike && isGnarl(s, a[b + TrapF.owner] ?? 0, kind, thorn);
    if ((kind !== TrapKind.puddle && kind !== TrapKind.gust && !rime && !gnarl) || a[b + TrapF.team] === team) continue;
    const tx = a[b + TrapF.x] ?? 0;
    const ty = a[b + TrapF.y] ?? 0;
    if (x < tx + TRAP_BOX_PX && tx < x + w && y < ty + TRAP_BOX_PX && ty < y + h) {
      if (gnarl) burnGnarl(s, slot);
      else endTrap(s, sink, slot, TrapReason.doused);
    }
  }
}

/** Empties the trap table with no effect and no event (round reset). */
export function clearTraps(s: SimState): void {
  const b = ARCADE_WORLD_BASE + TRAP_TABLE;
  s.arcade.fill(0, b, b + TRAP_WORLD_MAX * TRAP_STRIDE);
}

/** The `traps` slot (after `movement`): each team's trap press, team 0 first, then the trap pass and the stage hazard pass (hazard.ts). Returns at once in Classic. */
export function arcadeTrapSystem(world: SimWorld, _cmds: readonly [Command, Command], sink: EventSink): void {
  if (!isArcade(world.state)) return;
  for (let team = 0; team < TEAM_COUNT; team++) castTrap(world, sink, team);
  stepTraps(world, sink);
  stepHazard(world, sink);
  stepGems(world, sink);
  stepAmbientWeather(world.state);
  stepLuminance(world, sink);
}
