// Pairing probe (ideas/done/qa-r120-easy-bot-stun-lock.md); read-only, no sim change.
// usage (repo root): tsx tools/sim/naive-bot-probe.mts <naiveRace> <aiRace> <aiLevel 1..5> <seeds=32>
// A NaiveBot (tools/sim/naive-bot.ts) against the scripted Arcade AI at `aiLevel`, level-1 heroes, sides alternate by seed.
// Prints naive win rate, mean hp dealt/taken (team hp lost), longest control run (root or hit-stun) of the naive
// fighter in wall ticks and game ticks, and mean match length.
import { parseIntArg } from './cli-int.mts';
const R = process.cwd() + '/';
const rm = await import(R + 'tools/sim/run-match.ts');
const { NaiveBot } = await import(R + 'tools/sim/naive-bot.ts');
const { collectCommands } = await import(R + 'src/core/agents/agent.ts');
const { characterId } = await import(R + 'src/core/data/ids.ts');
const { DEFAULT_SIM_FLAGS } = await import(R + 'src/core/flags.ts');
const { SIM_VERSION } = await import(R + 'src/core/index.ts');
const { createMatch } = await import(R + 'src/core/sim/match.ts');
const { step } = await import(R + 'src/core/sim/step.ts');
const { SimEventKind: K } = await import(R + 'src/core/sim/events.ts');
const { ARCADE_E, ArcadeE } = await import(R + 'src/core/sim/state.ts');
const { now } = await import(R + 'src/core/sim/clock.ts');
const { StunRunCounter } = await import(R + 'tools/sim/stun-run.ts');
const USAGE = 'usage (repo root): tsx tools/sim/naive-bot-probe.mts <naiveRace> <aiRace> <aiLevel 1..5> <seeds=32>';
if (process.argv.slice(2).some((a) => a === '--help' || a === '-h')) { console.log(USAGE); process.exit(0); }
const nr = process.argv[2] ?? 'fiara', ar = process.argv[3] ?? 'rokcore';
for (const a of [nr, ar]) {
  if (!(rm.FULL_RACES as readonly string[]).includes(a)) { console.error(`unknown race "${a}" (not in the roster)\n${USAGE}`); process.exit(2); }
}
const level = parseIntArg(process.argv[4], 'aiLevel', { min: 1, max: 5, fallback: 1 }), seeds = parseIntArg(process.argv[5], 'seeds', { min: 1, fallback: 32 });
const xp = rm.xpForLevel(1);
let wins = 0, losses = 0, draws = 0, dealt = 0, taken = 0, ticksSum = 0, longW = 0, longG = 0;
const hpOf = (s: any, tm: number) => { let x = 0; for (let id = 0; id < 64; id++) if (s.kind[id] === 0 && s.team[id] === tm) x += Math.max(0, s.hp[id] ?? 0); return x; };
for (let k = 0; k < seeds; k++) {
  const naive0 = k % 2 === 0, nt = naive0 ? 0 : 1, at = 1 - nt;
  const rn = [{ character: characterId(nr), xp }], ra = [{ character: characterId(ar), xp }];
  const world = createMatch({ simVersion: SIM_VERSION, seed: rm.matchSeed(1, k), flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1, p1: naive0 ? rn : ra, p2: naive0 ? ra : rn });
  const s = world.state;
  const ai = rm.makeTeamAgent('scripted', [ar], nr, at, level), bot = new NaiveBot();
  const agents = (naive0 ? [bot, ai] : [ai, bot]) as any;
  const h0 = [hpOf(s, nt), hpOf(s, at)];
  const ctr = new StunRunCounter();
  let winner = -2, t = 0, hp = [h0[0], h0[1]], lastChange = 0;
  while (t < 18000 && winner === -2) {
    const events = step(world, collectCommands(world, agents)); t++;
    for (const e of events) if (e.kind === K.matchEnded) winner = e['winner'] ?? -1;
    const g = now(s);
    let ctl = false;
    for (let id = 0; id < 64; id++) {
      if (s.kind[id] !== 0 || s.team[id] !== nt || (s.hp[id] ?? 0) <= 0) continue;
      if ((s.arcade[id * ARCADE_E + ArcadeE.rootUntil] ?? 0) > g || (s.arcade[id * ARCADE_E + ArcadeE.stunUntil] ?? 0) > g) ctl = true;
    }
    ctr.tick(ctl, g);
    const cur = [hpOf(s, nt), hpOf(s, at)];
    if (cur[0] !== hp[0] || cur[1] !== hp[1]) lastChange = t;
    hp = cur;
    if (t - lastChange >= 1500) break;
  }
  taken += h0[0]! - hp[0]!; dealt += h0[1]! - hp[1]!; ticksSum += t;
  longW = Math.max(longW, ctr.longestW); longG = Math.max(longG, ctr.longestGame);
  if (winner === nt) wins++; else if (winner === at) losses++; else draws++;
}
const f = (x: number) => (x / seeds).toFixed(1);
console.log(`SIM_VERSION ${SIM_VERSION} ${nr}(naive) vs ${ar}(AI L${level}) seeds=${seeds} naiveWins=${wins} aiWins=${losses} draw/timeout=${draws} winRate=${(wins / seeds * 100).toFixed(1)}% meanDealt=${f(dealt)} meanTaken=${f(taken)} longestControlWall=${longW} longestControlGame=${longG} meanTicks=${f(ticksSum)}`);
