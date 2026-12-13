// Measured basic-attack timing per hero for the Training readout (ideas/done/training-frame-data-trace-slice.md).
// READ-ONLY: runs short seeded Arcade duels headlessly and reads state and events; it never edits src/core.
// Regenerate: pnpm exec tsx tools/gen/gen-frame-trace.ts   (writes src/game/app/training-frame-trace.generated.ts)
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rejectArgs } from '../assets/bake-rig-args';
import { CHARACTERS } from '../../src/core/data/characters';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { now } from '../../src/core/sim/clock';
import { Cmd } from '../../src/core/sim/commands';
import { SimEventKind } from '../../src/core/sim/events';
import { createMatch } from '../../src/core/sim/match';
import { cooldownIdx, EntityFlag, EntityKind, MAX_ENTITIES, STATUS_SLOTS, STATUS_STRIDE } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';
import { ABILITY_DEFS } from '../../src/core/sim/systems/projectile';
import { SIM_VERSION } from '../../src/core/version';

export const TRACE_PATH = fileURLToPath(new URL('../../src/game/app/training-frame-trace.generated.ts', import.meta.url));
/** Ticks watched after the command; long enough for any basic cooldown to end. */
const WINDOW = 400;
const SEED = 7;
/** Foe distances (px) tried per hero, nearest first; the first one where the attack lands is kept. */
const DISTANCES = [90, 260, 420];

/**
 * Ticks after the command tick (the tick `Cmd.primary` is first sent): `spawn` the first projectile or melee entity owned
 * by the caster (-1 none), `hit` the first hit or damage event (-1 none), `ready` the tick the slot can fire again,
 * `buff` (self-buff casts only: no spawn and no hit) the first tick hp rises (the caster starts at half health) or a status
 * appears on the caster or, failing that, the slot's cooldown starts (-1 none, and always -1 for a move that spawns or hits).
 */
export interface TraceRow { readonly spawn: number; readonly hit: number; readonly ready: number; readonly buff: number }

export type BuffVia = 'hp' | 'status' | 'cooldown' | 'none';

export function measure(race: string, dist: number, slot = 0): { sprite: string; row: TraceRow; via: BuffVia } | undefined {
  const w = skipIntro(createMatch({
    simVersion: SIM_VERSION, seed: SEED, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(race), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  const s = w.state;
  s.x[0] = 600; s.y[0] = 300; s.x[1] = 600 + dist; s.y[1] = 300;
  const def = ABILITY_DEFS.find((d) => d.id === CHARACTERS[s.defId[0] ?? 0]?.abilities[slot]);
  if (!def) return undefined;
  step(w, [Cmd.right, 0]); // face the foe
  s.x[0] = 600;
  // Half health, so a heal has room to raise hp and shows a real start tick instead of only the cooldown.
  s.hp[0] = Math.max(1, (s.maxHp[0] ?? 2) >> 1);
  const castTick = now(s);
  const statusKey = (): string => Array.from(s.status.subarray(0, STATUS_SLOTS * STATUS_STRIDE)).join(',');
  const status0 = statusKey(); const cd0 = s.abil[cooldownIdx(0, slot)] ?? 0;
  let spawn = -1; let hit = -1; let ready = -1; let statusAt = -1; let cdAt = -1; let hpAt = -1;
  const hp0 = s.hp[0] ?? 0;
  for (let i = 0; i < WINDOW; i++) {
    const events = step(w, [i === 0 ? (slot === 0 ? Cmd.primary : Cmd.secondary) : 0, 0]);
    if (spawn < 0) {
      for (let e = 0; e < MAX_ENTITIES; e++) {
        const live = ((s.flags[e] ?? 0) & EntityFlag.alive) !== 0;
        if (live && s.owner[e] === 0 && (s.kind[e] === EntityKind.projectile || s.kind[e] === EntityKind.melee)) { spawn = i; break; }
      }
    }
    if (hit < 0 && events.some((ev) => ev.kind === SimEventKind.hitConfirmed || ev.kind === SimEventKind.damage)) hit = i;
    if (statusAt < 0 && statusKey() !== status0) statusAt = i;
    if (hpAt < 0 && (s.hp[0] ?? 0) > hp0) hpAt = i;
    if (cdAt < 0 && (s.abil[cooldownIdx(0, slot)] ?? 0) !== cd0) cdAt = i;
    if (ready < 0 && i > 0 && (s.abil[cooldownIdx(0, slot)] ?? 0) <= now(s)) ready = now(s) - castTick - 1;
  }
  const sel = spawn < 0 && hit < 0;
  const starts = [hpAt, statusAt].filter((t) => t >= 0);
  const best = starts.length > 0 ? Math.min(...starts) : cdAt;
  const via: BuffVia = !sel ? 'none' : hpAt >= 0 && hpAt === best ? 'hp' : statusAt >= 0 && statusAt === best ? 'status' : cdAt >= 0 ? 'cooldown' : 'none';
  return { sprite: def.sprite, row: { spawn, hit, ready, buff: sel ? best : -1 }, via };
}

/** The measured table, keyed by the basic ability's sprite (heroes that share a sprite share a row; first wins). */
export function traceTable(): Record<string, TraceRow> {
  const out: Record<string, TraceRow> = {};
  for (const c of CHARACTERS) {
    if (c.element === 'void') continue;
    let best: { sprite: string; row: TraceRow; via: BuffVia } | undefined;
    for (const d of DISTANCES) {
      const m = measure(c.id, d);
      if (!m) break;
      best ??= m;
      if (m.row.hit >= 0) { best = m; break; }
    }
    if (best && !(best.sprite in out)) out[best.sprite] = best.row;
  }
  // Non-basic cast phases: slot 1 (Cmd.secondary). Basic rows above win a shared sprite.
  for (const c of CHARACTERS) {
    if (c.element === 'void' || c.abilities.length < 2) continue;
    let best: { sprite: string; row: TraceRow; via: BuffVia } | undefined;
    for (const d of DISTANCES) {
      const m = measure(c.id, d, 1);
      if (!m) break;
      best ??= m;
      if (m.row.hit >= 0) { best = m; break; }
    }
    if (best && !(best.sprite in out)) out[best.sprite] = best.row;
  }
  return out;
}

export function renderTrace(table: Record<string, TraceRow> = traceTable()): string {
  const rows = Object.keys(table).sort().map((k) => {
    const r = table[k] as TraceRow;
    return `  ${JSON.stringify(k)}: { spawn: ${String(r.spawn)}, hit: ${String(r.hit)}, ready: ${String(r.ready)}, buff: ${String(r.buff)} },`;
  });
  return [
    '// GENERATED by tools/gen/gen-frame-trace.ts (pnpm exec tsx tools/gen/gen-frame-trace.ts); do not edit by hand.',
    '// Measured in a seeded headless Arcade duel: ticks after the cast command (slot 0 basic, slot 1 secondary). -1 = never seen. buff = self-buff start (no spawn, no hit).',
    'export interface TraceRow { readonly spawn: number; readonly hit: number; readonly ready: number; readonly buff: number }',
    '',
    'export const FRAME_TRACE: Readonly<Record<string, TraceRow>> = {',
    ...rows,
    '};',
    '',
  ].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  rejectArgs(process.argv.slice(2), 'tsx tools/gen/gen-frame-trace.ts');
  writeFileSync(TRACE_PATH, renderTrace());
  console.log(`wrote ${TRACE_PATH}`);
}
