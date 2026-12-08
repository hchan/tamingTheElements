// Run: `pnpm exec tsx --tsconfig tsconfig.app.json tools/sim/tour-opening-damage-cli.ts [seeds=12] [seconds=6]`.
import { pathToFileURL } from 'node:url';
import { parseTourOpeningArgs, type TourOpeningArgs } from './tour-opening-args';
import { openingDamage, summarize } from './tour-opening-damage';

function main(): void {
  let args: TourOpeningArgs;
  try {
    args = parseTourOpeningArgs(process.argv);
  } catch (e) {
    console.error((e as Error).message);
    process.exit(2);
  }
  const { n, secs } = args;
  for (const player of ['idle', 'easy-bot', 'normal-bot'] as const) {
    for (const rush of [false, true]) {
      const rows = Array.from({ length: n }, (_, i) => openingDamage(i + 1, player, rush, secs));
      console.log(`${player} rush=${String(rush)}`, JSON.stringify(summarize(rows)), rows.map((r) => r.damage).join(' '));
    }
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
