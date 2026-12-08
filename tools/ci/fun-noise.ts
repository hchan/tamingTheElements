// Fun-gate noise study (headless). Plays the Arcade fun report in several independent seed blocks and reports, per
// metric, the block values (min / mean / max) against the committed tight bands of tools/ci/fun-gates.ts.
//   tsx tools/ci/fun-noise.ts [--blocks 4] [--block-size 8] [--team-size 1] [--ai-level 3] [--out out/fun-noise.json]
// One invocation = one (team size, aiLevel) configuration; run several in parallel (see docs/TESTING.md).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { funReport } from '../sim/fun-report';
import { metricValues, tightGates } from './fun-gates';
import { noiseRow, parseFunNoiseArgs } from './fun-noise-pure';

const { values } = parseArgs({
  options: { blocks: { type: 'string' }, 'block-size': { type: 'string' }, 'team-size': { type: 'string' }, 'ai-level': { type: 'string' }, out: { type: 'string' } },
});
let parsed;
try {
  parsed = parseFunNoiseArgs(values);
} catch (e) {
  console.error((e as Error).message);
  process.exit(2);
}
const { blocks, blockSize: size, teamSize: ts, aiLevel } = parsed;
const per: Record<string, number>[] = [];
for (let b = 0; b < blocks; b++) {
  per.push(metricValues(funReport({ ruleset: 'arcade', teamSize: ts, aiLevel, seeds: size, seed: 1 + b * size, level: 1, all: true })));
}
const rows = tightGates(ts).map((g) => {
  const row = noiseRow(g, per);
  const mean = row.mean;
  console.log(`${String(ts)}v${String(ts)} ai${String(aiLevel)} ${g.metric.padEnd(20)} min ${row.min.toFixed(3)} mean ${mean.toFixed(3)} max ${row.max.toFixed(3)} band [${String(g.min)}, ${String(g.max)}] blocksOut ${String(row.blocksOut)}/${String(blocks)}`);
  return row;
});
const out = values.out ?? `out/fun-noise-${String(ts)}v${String(ts)}-ai${String(aiLevel)}.json`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ teamSize: ts, aiLevel, blocks, blockSize: size, rows }, null, 2));
