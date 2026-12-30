// Are the computer's difficulty levels still in order? Computer against computer in Versus 1v1 fights, each hero against two
// others, sides swapped (idea solo-difficulty-sim192-1229). Read-only tooling; each row is higher-level wins - lower-level wins.
// Run: `pnpm exec tsx --tsconfig tsconfig.app.json tools/sim/level-order-cli.ts [seeds=2]` (96 fights a row per seed).
import { register } from 'node:module';
import { collectCommands, createMatch, SimEventKind, step } from '../../src/core/index';
import { parseIntArg } from './cli-int.mjs';

// The app modules that build the fights import stylesheets, which Node cannot load: resolve them as empty modules.
register('data:text/javascript,export const load=(u,c,n)=>u.endsWith(".css")?{format:"module",source:"",shortCircuit:true}:n(u,c)');

const { arcadeBot, arcadeSetup } = await import('../../src/game/app/arcade-setup');
const { ARCADE_RACES } = await import('../../src/game/app/arcade-pick');

const fail = (why: string): never => {
  console.error(`usage: level-order-cli [seeds=2]; ${why}`);
  process.exit(2);
};
if (process.argv.length > 3) fail(`unexpected extra argument "${String(process.argv[3])}"`);
const seeds = parseIntArg(process.argv[2], 'seeds', { min: 1, fallback: 2, fail });
const MAX_TICKS = 30_000;

/** The winning team, -1 for a draw, undefined if the fight never ended. */
function winner(a: number, offset: number, seed: number, levels: readonly [0 | 1 | 2, 0 | 1 | 2]): number | undefined {
  const player = ARCADE_RACES[a] ?? fail('no hero');
  const enemy = ARCADE_RACES[(a + offset) % ARCADE_RACES.length] ?? fail('no hero');
  const setup = arcadeSetup({ player, enemy, level: 'normal' }, seed);
  const world = createMatch(setup);
  const agents = [arcadeBot(setup, 0, levels[0]), arcadeBot(setup, 1, levels[1])] as const;
  for (let t = 0; t < MAX_TICKS; t++) {
    const end = step(world, collectCommands(world, agents)).find((e) => e.kind === SimEventKind.matchEnded);
    if (end) return 'winner' in end ? (end.winner ?? -1) : -1;
  }
  return undefined;
}

for (const [high, low] of [[1, 0], [2, 1], [2, 0]] as const) {
  const n = { high: 0, low: 0, draw: 0, stuck: 0 };
  for (let k = 0; k < seeds; k++) {
    ARCADE_RACES.forEach((_, a) => {
      for (const offset of [5, 11]) {
        for (const side of [0, 1] as const) {
          const w = winner(a, offset, 1000 * k + a * 37 + offset, side === 0 ? [high, low] : [low, high]);
          if (w === undefined) n.stuck++;
          else if (w === side) n.high++;
          else if (w === 1 - side) n.low++;
          else n.draw++;
        }
      }
    });
  }
  console.log(`level ${String(high)} vs ${String(low)}: ${String(n.high)} - ${String(n.low)} draw ${String(n.draw)} stuck ${String(n.stuck)}`);
}
