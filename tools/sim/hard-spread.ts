// Per-hero win-rate spread over tournament JSON files (one per seed set):
//   tsx tools/sim/hard-spread.ts [--title "1v1"] a.json b.json ...
// Each file is the output of `pnpm sim:match --tournament --json ...`. Prints sd/min/max per set and averaged, the per-hero
// table, and the heroes above 65 (over-played) or below 35 (under-played) on every set. Read-only, no sim run.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { asTournament, buildReport, formatReport } from './hard-spread-pure';

export function main(argv: readonly string[]): number {
  try {
    const { values, positionals } = parseArgs({
      args: [...argv],
      allowPositionals: true,
      options: { title: { type: 'string' }, json: { type: 'boolean' } },
    });
    if (positionals.length === 0) {
      console.error(
        'usage: tsx tools/sim/hard-spread.ts [--title T] [--json] <tournament.json>...',
      );
      return 2;
    }
    const inputs = positionals.map((p) => {
      const label = basename(p, '.json');
      return { label, tournament: asTournament(label, JSON.parse(readFileSync(p, 'utf8'))) };
    });
    const report = buildReport(inputs);
    console.log(
      values.json === true
        ? JSON.stringify(report, null, 2)
        : formatReport(report, values.title ?? 'spread'),
    );
    return 0;
  } catch (e) {
    console.error(`hard-spread: ${e instanceof Error ? e.message : String(e)}`);
    return 2;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  process.exit(main(process.argv.slice(2)));
