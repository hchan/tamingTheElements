// Fun-gate noise study (headless). Plays the Arcade fun report in several independent seed blocks and reports, per
// metric, the block values (min / mean / max) against the committed tight bands of tools/ci/fun-gates.ts.
//   tsx tools/ci/fun-noise.ts [--blocks 4] [--block-size 8] [--team-size 1] [--ai-level 3] [--out out/fun-noise.json]
// One invocation = one (team size, aiLevel) configuration; run several in parallel (see docs/TESTING.md).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { funReport } from '../sim/fun-report';
import { metricValues, tightGates } from './fun-gates';
import { funNoiseOutPath, noiseLine, noiseRow, parseFunNoiseArgs } from './fun-noise-pure';

let values: Record<string, string | undefined>;
let parsed;
try {
  ({ values } = parseArgs({
    options: { blocks: { type: 'string' }, 'block-size': { type: 'string' }, 'team-size': { type: 'string' }, 'ai-level': { type: 'string' }, out: { type: 'string' } },
  }) as { values: Record<string, string | undefined> });
  parsed = parseFunNoiseArgs(values);
} catch (e) {
  console.error(`${(e as Error).message.split('\n')[0]}\nusage: tsx tools/ci/fun-noise.ts [--blocks N] [--block-size N] [--team-size N] [--ai-level N] [--out path]`);
  process.exit(2);
}
const { blocks, blockSize: size, teamSize: ts, aiLevel } = parsed;
const per: Record<string, number>[] = [];
for (let b = 0; b < blocks; b++) {
  per.push(metricValues(funReport({ ruleset: 'arcade', teamSize: ts, aiLevel, seeds: size, seed: 1 + b * size, level: 1, all: true })));
}
const rows = tightGates(ts).map((g) => {
  const row = noiseRow(g, per);
  console.log(noiseLine(ts, aiLevel, row, blocks));
  return row;
});
const out = funNoiseOutPath(ts, aiLevel, values.out);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ teamSize: ts, aiLevel, blocks, blockSize: size, rows }, null, 2));
