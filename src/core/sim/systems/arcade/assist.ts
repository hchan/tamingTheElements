import { AssistEnd, BUFFER_TICKS } from '../../../data/arcade';
import {
  ASSIST_COOLDOWN_TICKS,
  ASSIST_ENABLED,
  ASSIST_ENTRY_TICKS,
  ASSIST_OFFSET_PX,
  ASSIST_TABLE,
  assistRowFor as variantRowFor,
  type AssistRow,
} from '../../../data/arcade-assist';
import { CHARACTERS } from '../../../data/characters';
import { DIR8_X, DIR8_Y } from '../../../math/dir8';
import { inFight, isFrozen, now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import {
  ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ASSIST_E, ASSIST_T, ASSIST_TEAM_BASE, ArcadeE, ArcadeT, AssistE, AssistPhase, AssistT,
  EntityFlag, TEAM_COUNT, cooldownIdx,
} from '../../state';
import type { SimWorld } from '../../world';
import { castSelfAs } from '../abilities';
import { castMeleeAs } from '../melee';
import { fire } from '../projectile';
import { tagTargets, teamMembers } from '../swap';
import { endAssist } from './assist-phase';
import { isFree } from './stun';

/** The game tick at which `team`'s next assist call is allowed (`AssistT.readyAt`); 0 when the assist block is absent (flag yAssist off). Pure. */
export function assistReadyAt(world: SimWorld, team: number): number {
  return world.state.assist[ASSIST_TEAM_BASE + team * ASSIST_T + AssistT.readyAt] ?? 0;
}

/** Game ticks left on `team`'s assist cooldown (0 when ready). The cooldown is an absolute `readyAt` tick, so it needs no per-tick decrement. Pure. */
export function assistCooldownLeft(world: SimWorld, team: number): number {
  return Math.max(0, assistReadyAt(world, team) - now(world.state));
}

/**
 * Who may call an assist (docs/FUN-DESIGN.md 2.31, idea `mvc-assists-and-tag`): `team`'s active hero is free (`isFree`), no
 * super freeze holds the clock (`isFrozen`; hit-stop does not block), a living benched hero exists (`tagTargets`; the
 * active hero is the one in play, so a benched hero is never the one entering), and `now >= cooldownReadyAt`. The cooldown is an
 * optional argument (default: the team's `AssistT.readyAt`, via `assistReadyAt`; `assistStep` passes it explicitly). `enabled` defaults to ASSIST_ENABLED (the launcher and UI switch); `assistStep` passes true, since
 * it runs only with the flag yAssist. Pure: reads state only.
 */
export function assistCallAllowed(
  world: SimWorld,
  team: number,
  cooldownReadyAt: number = assistReadyAt(world, team),
  enabled: boolean = ASSIST_ENABLED,
): boolean {
  if (!enabled) return false;
  const s = world.state;
  if (isFrozen(s) || now(s) < cooldownReadyAt) return false;
  const active = teamMembers(world, team).find((id) => ((s.flags[id] ?? 0) & (EntityFlag.dead | EntityFlag.benched)) === 0);
  if (active === undefined || !isFree(s, active)) return false;
  return tagTargets(world, team, active).length > 0;
}

/** The ASSIST_TABLE row for a hero key (e.g. 'pax'), or undefined when the hero has none. */
export function assistRowFor(heroKey: string): AssistRow | undefined {
  return ASSIST_TABLE.find((r) => r.hero === heroKey);
}

/** Index of `team`'s AssistT field `f` in `SimState.assist`. */
const teamAt = (team: number, f: number): number => ASSIST_TEAM_BASE + team * ASSIST_T + f;

/** `team`'s assist press is pending: pressed BUFFER_TICKS or fewer game ticks ago (the buffer's age rule, arcade/buffer.ts). */
function assistPending(world: SimWorld, team: number): boolean {
  const s = world.state;
  const at = s.assist[teamAt(team, AssistT.pressTick)] ?? 0;
  if (at === 0) return false;
  const age = now(s) - (at - 1);
  return age >= 0 && age <= BUFFER_TICKS;
}

/**
 * The assist phase machine for `team` (runs first in `assistStep`). A running phase whose assistant is no longer benched or
 * is dead (a KO swap brought it in) ends at once (koSwap). `entering` ends at `phaseUntil` with the cast: the row is the
 * assistant's variant row, or its alpha row when the hero lacks that variant. The cast goes through the usual paths (self,
 * melee, projectile) with the slot cooldown left as it was (the call's cooldown is the price) and the caller team's
 * buffered presses untouched; `assistCast` is emitted only when something was cast (a guard-held or refused cast is
 * silent and the assistant still leaves). An `entering` phase met outside the fight phase (a round-ending KO) ends at once
 * (roundReset) without casting, even before `phaseUntil`. The phase becomes `staying` until the call tick + `stayTicks`, then ends (left).
 */
function advanceAssist(world: SimWorld, sink: EventSink, team: number): void {
  const s = world.state;
  const a = s.assist;
  const phase = a[teamAt(team, AssistT.phase)] ?? 0;
  if (phase === AssistPhase.none) return;
  const assistant = (a[teamAt(team, AssistT.assistant)] ?? 0) - 1;
  if (((s.flags[assistant] ?? 0) & (EntityFlag.benched | EntityFlag.dead)) !== EntityFlag.benched) {
    endAssist(s, sink, team, AssistEnd.koSwap);
    return;
  }
  // A round-ending KO (or time over) landed while it was entering: no cast in the KO or round-end hold.
  if (phase === AssistPhase.entering && !inFight(s)) {
    endAssist(s, sink, team, AssistEnd.roundReset);
    return;
  }
  const g = now(s);
  const until = a[teamAt(team, AssistT.phaseUntil)] ?? 0;
  if (g < until) return;
  if (phase === AssistPhase.entering) {
    const variant = a[assistant * ASSIST_E + AssistE.variant] ?? 0;
    const hero = CHARACTERS[s.defId[assistant] ?? 0]?.id ?? '';
    const row = variantRowFor(hero, variant) ?? variantRowFor(hero, 0);
    if (row === undefined) {
      endAssist(s, sink, team, AssistEnd.left);
      return;
    }
    const used = ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.pressUsed;
    const usedBefore = s.arcade[used] ?? 0;
    const cd = cooldownIdx(assistant, row.ability);
    const ready = s.abil[cd] ?? 0;
    s.abil[cd] = 0;
    castSelfAs(world, sink, team, assistant, row.ability, g);
    castMeleeAs(world, sink, team, assistant, row.ability, g);
    fire(world, sink, team, assistant, row.ability, g);
    const cast = s.abil[cd] !== 0;
    s.abil[cd] = ready;
    s.arcade[used] = usedBefore;
    if (cast) sink.emit(assistant, SimEventKind.assistCast, { assistant, variant });
    a[teamAt(team, AssistT.phase)] = AssistPhase.staying;
    a[teamAt(team, AssistT.phaseUntil)] = until - ASSIST_ENTRY_TICKS + row.stayTicks;
    if (g < (a[teamAt(team, AssistT.phaseUntil)] ?? 0)) return;
  }
  endAssist(s, sink, team, AssistEnd.left);
}

/** Puts the assistant ASSIST_OFFSET_PX behind `caller` (opposite its facing), inside the arena, with the caller's facing and aim. */
function placeAssistant(world: SimWorld, caller: number, assistant: number): void {
  const s = world.state;
  const d = (s.dir[caller] ?? 0) & 7;
  const ar = world.arena;
  // The CURRENT size: an assistant grown by the Giant gem is kept inside too.
  const w = s.w[assistant] ?? 0;
  const h = s.h[assistant] ?? 0;
  const nx = (s.x[caller] ?? 0) - (DIR8_X[d] ?? 0) * ASSIST_OFFSET_PX;
  const ny = (s.y[caller] ?? 0) - (DIR8_Y[d] ?? 0) * ASSIST_OFFSET_PX;
  s.x[assistant] = Math.min(Math.max(nx, ar.x), ar.x + ar.w - w);
  s.y[assistant] = Math.min(Math.max(ny, ar.y), ar.y + ar.h - h);
  s.px[assistant] = s.x[assistant] ?? 0;
  s.py[assistant] = s.y[assistant] ?? 0;
  s.dir[assistant] = s.dir[caller] ?? 0;
  s.arcade[assistant * ARCADE_E + ArcadeE.aim] = s.arcade[caller * ARCADE_E + ArcadeE.aim] ?? 0;
}

/**
 * Assist calls (FUN-DESIGN 2.31; flag yAssist, Arcade only, no-op without the assist block). Runs in the `swap` slot after
 * the tags; `tagged` has bit `team` set for a team that tagged this tick, and that tag wins: the team's press is cleared.
 * A pending press (BUFFER_TICKS) calls when the round is in its fight phase, no assist phase runs and `assistCallAllowed`
 * holds for `AssistT.readyAt`: the press is used, the cooldown is booked (now + ASSIST_COOLDOWN_TICKS), the first living
 * bench hero becomes the assistant (entering for ASSIST_ENTRY_TICKS) and `assistCalled` is emitted. A refused press books
 * nothing and stays pending until it ages out. The assistant is placed behind the caller (it stays benched); the cast, stay and
 * leave follow in `advanceAssist`.
 */
export function assistStep(world: SimWorld, sink: EventSink, tagged: number): void {
  const s = world.state;
  const a = s.assist;
  if (a.length === 0) return;
  for (let team = 0; team < TEAM_COUNT; team++) {
    advanceAssist(world, sink, team);
    if ((tagged & (1 << team)) !== 0) {
      a[teamAt(team, AssistT.pressTick)] = 0;
      continue;
    }
    // teamMembers and tagTargets allocate, so they run only while a press is pending.
    if (!assistPending(world, team) || !inFight(s)) continue;
    if ((a[teamAt(team, AssistT.phase)] ?? 0) !== AssistPhase.none) continue;
    if (!assistCallAllowed(world, team, a[teamAt(team, AssistT.readyAt)] ?? 0, true)) continue;
    const active = teamMembers(world, team).find((id) => ((s.flags[id] ?? 0) & (EntityFlag.dead | EntityFlag.benched)) === 0);
    const assistant = active === undefined ? undefined : tagTargets(world, team, active)[0];
    if (assistant === undefined) continue;
    const g = now(s);
    a[teamAt(team, AssistT.pressTick)] = 0;
    a[teamAt(team, AssistT.readyAt)] = g + ASSIST_COOLDOWN_TICKS;
    a[teamAt(team, AssistT.assistant)] = assistant + 1;
    a[teamAt(team, AssistT.phase)] = AssistPhase.entering;
    a[teamAt(team, AssistT.phaseUntil)] = g + ASSIST_ENTRY_TICKS;
    placeAssistant(world, active ?? assistant, assistant);
    const variant = a[assistant * ASSIST_E + AssistE.variant] ?? 0;
    sink.emit(assistant, SimEventKind.assistCalled, { team, assistant, variant });
  }
}
