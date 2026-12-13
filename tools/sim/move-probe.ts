// Headless movement measurements for the Arcade ruleset (ideas/brainstorm/mvc-dash-roll-cancel.md): walk start/stop, dash, turn.
// Run: pnpm exec tsx tools/sim/move-probe.ts
import { pathToFileURL } from 'node:url';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { Cmd, type Command } from '../../src/core/sim/commands';
import { createMatch } from '../../src/core/sim/match';
import { step } from '../../src/core/sim/step';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';
import { SIM_VERSION } from '../../src/core/version';

export function duel(race: string) {
  const w = skipIntro(createMatch({
    simVersion: SIM_VERSION, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(race), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.x[1] = 1700; w.state.y[1] = 300;
  return w;
}

export const PROBE_RACES = ['fiara', 'rokcore', 'wispera'];

/** Runs the walk/dash/turn measurements for one race and returns the report lines. */
export function probeRace(race: string): string[] {
  const out: string[] = [];
  const w = duel(race);
  const xs: number[] = [];
  const run = (c: Command, n: number): void => {
    for (let i = 0; i < n; i++) { step(w, [c, 0]); xs.push(w.state.x[0] ?? 0); }
  };
  const x0 = w.state.x[0] ?? 0;
  run(Cmd.right, 10);
  const walk = xs.slice(0, 4).map((x, i) => x - (i ? xs[i - 1] ?? 0 : x0));
  run(0, 6);
  out.push([race, 'speed', w.state.speed[0], 'walk px/tick', walk, 'stop after release', xs[10] === xs[15] ? 'instant' : 'slides',
    'arena 1920 cross ticks', Math.round(1920 / (w.state.speed[0] ?? 1))].join(' '));
  const xd = w.state.x[0] ?? 0;
  run(Cmd.dash | Cmd.right, 1);
  run(0, 30);
  out.push(`${race} dash distance ${(w.state.x[0] ?? 0) - xd} px in 12 ticks; free again after 18`);
  const xt = w.state.x[0] ?? 0;
  run(Cmd.left, 3);
  out.push(`${race} reversal first 3 ticks dx ${(w.state.x[0] ?? 0) - xt}`);
  return out;
}

export const USAGE = 'usage: pnpm exec tsx tools/sim/move-probe.ts [--help]';

export type ProbeArgs = { kind: 'run' } | { kind: 'help' } | { kind: 'error'; message: string };

/** Pure argument parser: no flags besides --help; anything else is an error. */
export function parseProbeArgs(argv: readonly string[]): ProbeArgs {
  const unknown = argv.filter((a) => a !== '--help');
  if (unknown.length > 0) return { kind: 'error', message: `unknown argument ${unknown.map((a) => JSON.stringify(a)).join(', ')}\n${USAGE}` };
  return argv.length > 0 ? { kind: 'help' } : { kind: 'run' };
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const parsed = parseProbeArgs(process.argv.slice(2));
  if (parsed.kind === 'help') { console.log(USAGE); process.exit(0); }
  if (parsed.kind === 'error') { console.error(parsed.message); process.exit(2); }
  for (const race of PROBE_RACES) for (const line of probeRace(race)) console.log(line);
}
