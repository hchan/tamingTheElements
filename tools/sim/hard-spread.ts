// Per-hero win-rate spread over tournament JSON files (one per seed set):
//   tsx tools/sim/hard-spread.ts [--title "1v1"] a.json b.json ...
// Each file is the output of `pnpm sim:match --tournament --json ...`. Prints sd/min/max per set and averaged, the per-hero
// table, and the heroes above 65 (over-played) or below 35 (under-played) on every set. Read-only, no sim run.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { buildReport, formatReport, type TournamentLike } from './hard-spread-pure';

function main(argv: readonly string[]): number {
  const { values, positionals } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: { title: { type: 'string' }, json: { type: 'boolean' } },
  });
  if (positionals.length === 0) {
    console.error('usage: tsx tools/sim/hard-spread.ts [--title T] [--json] <tournament.json>...');
    return 2;
  }
  const inputs = positionals.map((p) => ({
    label: basename(p, '.json'),
    tournament: JSON.parse(readFileSync(p, 'utf8')) as TournamentLike,
  }));
  const report = buildReport(inputs);
  console.log(values.json === true ? JSON.stringify(report, null, 2) : formatReport(report, values.title ?? 'spread'));
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exit(main(process.argv.slice(2)));
