// Bounded, seeded search for endless locks and endless safety (ideas/*/new-moves-endless-lock-check-1227.md): short
// command loops of one attacker against the escape policies of lock-run.ts, per released hero, wall and mid-arena.
// Stage 1 tries every 2-move loop (1v1) or random ones (2v2), stage 2 mutates the longest to 3-4 moves;
// `againstAll` replays one against every escape. One process, one core.
// Usage: pnpm exec tsx tools/sim/lock-search.ts 1v1|2v2 [out.json]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runLock, VICTIMS, type LockResult, type LockSetup, type Move, type Victim } from './lock-run';
import { RELEASED_RACES } from './run-match';

const SOLO: readonly Move[] = ['a', 'b', 'af', 'bf', 'trap', 'dash', 'elem', 'super', 'charge', 'weather'];
const EXTRA: readonly Move[] = ['back', 'run', 'wait'];
const TEAM: readonly Move[] = [...SOLO, 'tag', 'assist', 'super', 'tag'];
const DELAYS = [0, 4, 10, 25] as const;
const METRICS = ['lockWall', 'lockDamagePct', 'safeWall'] as const;

export interface Found {
  readonly setup: LockSetup;
  readonly result: LockResult;
}

let seed = 0x2f6b1;
const pick = <T>(list: readonly T[]): T => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return list[(seed >>> 16) % list.length] as T;
};

function mutate(loop: readonly Move[], pool: readonly Move[]): Move[] {
  const out = [...loop];
  const at = pick([0, 1, 2, 3]) % out.length;
  if (out.length < 4 && pick([true, false])) out.splice(at, 0, pick(pool));
  else out[at] = pick(pool);
  return out;
}

/** The longest runs found for one hero at one place: the top `keep` of each metric. */
class Best {
  readonly by = new Map<(typeof METRICS)[number], Found[]>(METRICS.map((m) => [m, []]));
  constructor(private readonly keep: number) {}
  add(f: Found): void {
    for (const m of METRICS) {
      const list = this.by.get(m) as Found[];
      if (list.length === this.keep && f.result[m] <= (list[list.length - 1] as Found).result[m]) continue;
      list.push(f);
      list.sort((x, y) => y.result[m] - x.result[m]);
      if (list.length > this.keep) list.pop();
    }
  }
  all(): Found[] {
    return [...new Set([...this.by.values()].flat())];
  }
}

function search(mode: '1v1' | '2v2', out: string): void {
  const found: Found[] = [];
  let runs = 0;
  const started = Date.now();
  mkdirSync(dirname(out), { recursive: true });
  for (const [h, hero] of RELEASED_RACES.entries()) {
    for (const where of ['wall', 'mid'] as const) {
      const best = new Best(4);
      const partner = pick(['fiara', 'treenoc', 'curomo', 'echo'].filter((p) => p !== hero));
      const team0 = mode === '1v1' ? [hero] : [hero, partner];
      const team1 = mode === '1v1' ? ['pax'] : ['pax', 'rokcore'];
      const run = (loop: readonly Move[], delay: number, mash: boolean, victim: Victim): void => {
        const setup: LockSetup = { team0, team1, where, loop, delay, mash, victim, assist: (h % 3) as 0 | 1 | 2 };
        best.add({ setup, result: runLock(setup) });
        runs++;
      };
      if (mode === '1v1') {
        for (const x of SOLO) for (const y of SOLO) {
          run([x, y], 0, false, 'wake');
          run([x, y], 4, true, 'passive');
        }
      }
      const pool = mode === '1v1' ? [...SOLO, ...EXTRA] : [...TEAM, ...EXTRA];
      const victims: readonly Victim[] = mode === '1v1' ? ['passive', 'wake', 'block', 'mash'] : ['passive', 'wake', 'block', 'tag'];
      for (let i = 0; mode === '2v2' && i < 160; i++) {
        const loop = Array.from({ length: pick([2, 3, 4]) }, () => pick(TEAM));
        run(loop, pick(DELAYS), pick([true, false]), pick(victims));
      }
      for (let i = 0; i < (mode === '1v1' ? 200 : 140); i++) {
        const from = pick(best.all()).setup;
        run(mutate(from.loop, pool), pick(DELAYS), pick([true, false, from.mash]), pick(victims));
      }
      found.push(...best.all());
    }
    writeFileSync(out, JSON.stringify({ runs, seconds: (Date.now() - started) / 1000, heroes: h + 1, found }));
  }
  process.stdout.write(`${mode}: ${String(runs)} runs in ${String((Date.now() - started) / 1000)} s\n`);
}

/** Each found loop against every escape: the shortest lock of any escape is what the victim cannot avoid. */
export function againstAll(setup: LockSetup): { victim: Victim; result: LockResult }[] {
  return VICTIMS.map((victim) => ({ victim, result: runLock({ ...setup, victim }) }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [mode, out = '.scratch/lock-search.json', ...rest] = process.argv.slice(2);
  if ((mode !== '1v1' && mode !== '2v2') || out.startsWith('-') || rest.length > 0) {
    process.stderr.write('usage: pnpm exec tsx tools/sim/lock-search.ts 1v1|2v2 [out.json]\n');
    process.exit(2);
  }
  search(mode, out);
}
