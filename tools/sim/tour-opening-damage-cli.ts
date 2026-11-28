// Run: `pnpm exec tsx --tsconfig tsconfig.app.json tools/sim/tour-opening-damage-cli.ts [seeds=12] [seconds=6]`.
import { openingDamage, summarize } from './tour-opening-damage';

const n = Number(process.argv[2] ?? 12);
const secs = Number(process.argv[3] ?? 6);
for (const player of ['idle', 'easy-bot', 'normal-bot'] as const) {
  for (const rush of [false, true]) {
    const rows = Array.from({ length: n }, (_, i) => openingDamage(i + 1, player, rush, secs));
    console.log(`${player} rush=${String(rush)}`, JSON.stringify(summarize(rows)), rows.map((r) => r.damage).join(' '));
  }
}
