import { CHIME_OWNER, DEVIL_LIFE_TICKS, DEVIL_OWNER, DEVIL_SHOVE_TICKS, GNARL_OWNER, GNARL_WHIP_TICKS, LAVA_OWNER, MAW_OWNER, MOTH_BLAST_PX, TRAP_BLAST_PX, TRAP_BOX_PX, TrapKind, URCHIN_OWNER } from '../data/arcade-traps';
import { CHARACTERS } from '../data/characters';
import { trapField } from './arcade-read';
import { TRAP_WORLD_MAX, TrapF, type SimState } from './state';

/**
 * Live trap moments for the signature trap painters (view only: nothing here is sim state, no SIM_VERSION). The code in
 * `RenderArcade.trapMoment` per slot: what just happened to the trap there. A moment holds TRAP_MOMENT_HOLD game ticks so a trap that
 * vanished on the same tick (maw bite, urchin burst, chime ring 2) can still be drawn as a ghost at its last position.
 */
export const TrapMoment = { none: 0, erupt: 1, bite: 2, burst: 3, douse: 4, ring2: 5, shove: 6, whip: 7 } as const;
export const TRAP_MOMENT_HOLD = 6;
/** Ints per slot in `trapMoment`: code, game ticks of hold left (0 when none), x, y (the trap's top-left corner). */
export const TRAP_MOMENT_STRIDE = 4;

interface Snap { kind: number; x: number; y: number; owner: string; armAt: number; endAt: number; team: number }

const heroOf = (s: SimState, i: number): string => CHARACTERS[s.defId[trapField(s, i, TrapF.owner)] ?? 0]?.id ?? '';

/**
 * Per-view tracker: `step` diffs the trap table against the previous game tick, writes `out` (TRAP_WORLD_MAX * TRAP_MOMENT_STRIDE ints) and
 * is idempotent within one tick. `epoch` changes (round or phase) resync without a moment, since a round reset empties the table silently.
 */
export function createTrapMoments(s: SimState): (tick: number, epoch: number, out: number[]) => void {
  const prev: (Snap | undefined)[] = new Array<Snap | undefined>(TRAP_WORLD_MAX).fill(undefined);
  let lastTick = -1;
  let lastEpoch = -1;
  const set = (out: number[], i: number, code: number, x: number, y: number): void => {
    const o = i * TRAP_MOMENT_STRIDE;
    out[o] = code; out[o + 1] = TRAP_MOMENT_HOLD; out[o + 2] = x; out[o + 3] = y;
  };
  return (tick, epoch, out) => {
    if (tick === lastTick && epoch === lastEpoch) return;
    const resync = epoch !== lastEpoch || tick < lastTick;
    const dt = Math.max(0, tick - lastTick);
    for (let i = 0; i < TRAP_WORLD_MAX; i++) {
      const o = i * TRAP_MOMENT_STRIDE;
      if (resync) { out[o] = 0; out[o + 1] = 0; } else if ((out[o + 1] ?? 0) > 0) {
        out[o + 1] = Math.max(0, (out[o + 1] ?? 0) - dt);
        if (out[o + 1] === 0) out[o] = 0;
      }
    }
    const cur: (Snap | undefined)[] = [];
    for (let i = 0; i < TRAP_WORLD_MAX; i++) {
      const kind = trapField(s, i, TrapF.kind);
      cur.push(kind === 0 ? undefined : { kind, x: trapField(s, i, TrapF.x), y: trapField(s, i, TrapF.y), owner: heroOf(s, i), armAt: trapField(s, i, TrapF.armAt), endAt: trapField(s, i, TrapF.endAt), team: trapField(s, i, TrapF.team) });
    }
    if (!resync) {
      // A foe-team fire bomb or moth that ended this tick doused an urchin whose box it overlaps (the blast square is centred on the bomb).
      const blasts = prev.flatMap((p, j) => (p && (p.kind === TrapKind.fireBomb || p.kind === TrapKind.moth) && (cur.at(j) === undefined || ((cur.at(j)?.armAt ?? 0) < 0 && p.armAt >= 0)) ? [p] : []));
      for (let i = 0; i < TRAP_WORLD_MAX; i++) {
        const p = prev[i];
        const c = cur[i];
        if (p && p.kind === TrapKind.fireBomb && p.owner === LAVA_OWNER && p.armAt >= 0 && c && c.kind === TrapKind.fireBomb && c.armAt < 0) set(out, i, TrapMoment.erupt, c.x, c.y);
        else if (p && p.kind === TrapKind.spike && !c && p.endAt > tick) {
          if (p.owner === MAW_OWNER) set(out, i, TrapMoment.bite, p.x, p.y);
          else if (p.owner === URCHIN_OWNER) {
            const doused = blasts.some((b) => {
              const half = (b.kind === TrapKind.moth ? MOTH_BLAST_PX : TRAP_BLAST_PX) / 2;
              const bx = b.x + TRAP_BOX_PX / 2;
              const by = b.y + TRAP_BOX_PX / 2;
              return b.team !== p.team && p.x < bx + half && bx - half < p.x + TRAP_BOX_PX && p.y < by + half && by - half < p.y + TRAP_BOX_PX;
            });
            set(out, i, doused ? TrapMoment.douse : TrapMoment.burst, p.x, p.y);
          }
        } else if (p && p.kind === TrapKind.gust && p.owner === CHIME_OWNER && p.armAt < 0 && !c) set(out, i, TrapMoment.ring2, p.x, p.y);
        if (c && c.kind === TrapKind.gust && c.owner === DEVIL_OWNER && c.armAt < 0 && tick < c.endAt && (c.endAt - DEVIL_LIFE_TICKS - tick) % DEVIL_SHOVE_TICKS === 0) set(out, i, TrapMoment.shove, c.x, c.y);
        else if (c && c.kind === TrapKind.spike && c.owner === GNARL_OWNER && tick > c.armAt && (tick - c.armAt) % GNARL_WHIP_TICKS === 0) set(out, i, TrapMoment.whip, c.x, c.y);
      }
    }
    for (let i = 0; i < TRAP_WORLD_MAX; i++) prev[i] = cur[i];
    lastTick = tick;
    lastEpoch = epoch;
  };
}
