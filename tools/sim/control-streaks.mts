// Analysis harness (ideas/brainstorm/control-streak-8s-investigation.md); read-only, no sim change.
// usage (repo root): tsx tools/sim/control-streaks.mts <seeds=4> <minWallTicks=180> <topN=6> [--level=3] [--naive] [--wallpx=40]
// --level=N: scripted AI level of the opponent side (1-2 Easy, 3 Normal, 4-5 Hard; both sides in the default round robin).
// --naive: qa-r120 setup, one side is a naive bot (walks toward the foe and holds primary, never guards or dashes) against the scripted AI
// at --level, every ordered pairing; streaks, wall time and results are reported for the naive side's fighter only.
// "at wall" = fighter box within --wallpx of the playfield left/right edge (qa-r118); wall ticks are summed per streak.
// 1v1 Arcade round robin (Normal AI, as snag-trap-teams.mts): logs the event sequence of every per-fighter streak of root or hit-stun
// (rootUntil / stunUntil beyond the game tick) at least minWallTicks long, in wall ticks (hit-stop included) and game ticks (frozen clock
// excluded), then splits them by whether a Snag root is part of the streak.
const R = process.cwd() + '/';
const rm = await import(R + 'tools/sim/run-match.ts');
const { collectCommands } = await import(R + 'src/core/agents/agent.ts');
const { characterId } = await import(R + 'src/core/data/ids.ts');
const { DEFAULT_SIM_FLAGS } = await import(R + 'src/core/flags.ts');
const { SIM_VERSION } = await import(R + 'src/core/index.ts');
const { createMatch } = await import(R + 'src/core/sim/match.ts');
const { step } = await import(R + 'src/core/sim/step.ts');
const { SimEventKind: K } = await import(R + 'src/core/sim/events.ts');
const { ARCADE_E, ArcadeE } = await import(R + 'src/core/sim/state.ts');
const { now } = await import(R + 'src/core/sim/clock.ts');
const flag = (n: string) => process.argv.slice(2).find((x) => x.startsWith('--' + n))?.split('=')[1];
const pos = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const seeds = Number(pos[0] ?? 4), minT = Number(pos[1] ?? 180), topN = Number(pos[2] ?? 6);
const level = Number(flag('level') ?? 3), naive = process.argv.includes('--naive'), wallPx = Number(flag('wallpx') ?? 40);
const { Cmd } = await import(R + 'src/core/sim/commands.ts');
const { ARCADE_ARENA_WIDTH } = await import(R + 'src/core/data/arcade.ts');
const naiveBot = (): any => ({ id: 'naive', save: () => null, load: () => undefined, observe: (v: any) => {
  const me = v.self, op = v.opponent;
  if (!me || !op) return 0;
  return (op.x + op.w / 2 > me.x + me.w / 2 ? Cmd.right : Cmd.left) | Cmd.primary;
} });
let naiveRounds = 0, naiveWins = 0, naiveDealt = 0, naiveTaken = 0, naiveTicks = 0;
const RACES: string[] = rm.RACES;
const kn: Record<number, string> = {};
for (const [k, v] of Object.entries(K)) kn[v as number] = k;
const all: any[] = [];
let overall = 0;
for (let i = 0; i < RACES.length; i++) for (let j = naive ? 0 : i + 1; j < RACES.length; j++) for (let k = 0; k < seeds; k++) {
  if (naive && i === j) continue;
  const a = RACES[i]!, b = RACES[j]!, aIs0 = k % 2 === 0, xp = rm.xpForLevel(1);
  const ra = [{ character: characterId(a), xp }], rb = [{ character: characterId(b), xp }];
  const world = createMatch({ simVersion: SIM_VERSION, seed: rm.matchSeed(1, k), flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1, p1: aIs0 ? ra : rb, p2: aIs0 ? rb : ra });
  const s = world.state;
  const agA = naive ? naiveBot() : rm.makeTeamAgent('scripted', [a], b, aIs0 ? 0 : 1, level), agB = rm.makeTeamAgent('scripted', [b], a, aIs0 ? 1 : 0, level);
  const naiveTeam = aIs0 ? 0 : 1, hp0 = [0, 1].map((tm) => { let x = 0; for (let id = 0; id < 64; id++) if (s.kind[id] === 0 && s.team[id] === tm) x += Math.max(0, s.hp[id] ?? 0); return x; });
  const agents = (aIs0 ? [agA, agB] : [agB, agA]) as any;
  const streak = new Map<number, { w: number; g0: number; log: string[]; hs: number; wl: number }>();
  let winner = -2, t = 0, hp = [-1, -1], lastChange = 0;
  const pend = new Map<number, string[]>();
  while (t < 18000 && winner === -2) {
    const events = step(world, collectCommands(world, agents)); t++;
    const g = now(s);
    let frozen = false;
    for (const e of events) {
      const nm = kn[e.kind] ?? String(e.kind);
      let who = -1; let desc = '';
      if (e.kind === K.hitConfirmed) { who = e['target']; desc = `hit ab=${e['ability']} dmg=${e['amount']}`; }
      else if (e.kind === K.snag) { who = e['id']; desc = `snag reason=${e['reason']}`; }
      else if (e.kind === K.recovered) { who = e['id']; desc = `recovered reason=${e['reason']}`; }
      else if (e.kind === K.ccStarted || e.kind === K.ccEnded || e.kind === K.ccResisted) { who = e['id'] ?? e['target']; desc = `${nm} ${JSON.stringify(e)}`; }
      else if (e.kind === K.hitStop) { frozen = true; continue; }
      else if (e.kind === K.matchEnded) winner = e['winner'] ?? -1;
      if (who >= 0) { const L = pend.get(who) ?? []; L.push(`w${t} g${g} ${desc}`); pend.set(who, L); }
    }
    for (let id = 0; id < 64; id++) {
      if (s.kind[id] !== 0 || (s.team[id] !== 0 && s.team[id] !== 1)) continue;
      const alive = (s.hp[id] ?? 0) > 0;
      const rootL = (s.arcade[id * ARCADE_E + ArcadeE.rootUntil] ?? 0) - g, stunL = (s.arcade[id * ARCADE_E + ArcadeE.stunUntil] ?? 0) - g;
      const ctl = alive && (rootL > 0 || stunL > 0);
      const cur = streak.get(id);
      const evs = pend.get(id);
      if (ctl) {
        const c = cur ?? { w: 0, g0: g, log: [] as string[], hs: 0, wl: 0 };
        c.w++;
        if ((s.x[id] ?? 0) <= wallPx || (s.x[id] ?? 0) + (s.w[id] ?? 0) >= ARCADE_ARENA_WIDTH - wallPx) c.wl++;
        if (frozen) c.hs++;
        if (evs) for (const x of evs) c.log.push(x + ` [root${rootL} stun${stunL}]`);
        streak.set(id, c);
      } else if (cur) {
        overall++;
        if (cur.w >= minT && (!naive || s.team[id] === naiveTeam)) all.push({ wl: cur.wl, match: `${a}-${b}#${k}`, id, race: s.team[id] === 0 ? (aIs0 ? a : b) : (aIs0 ? b : a), w: cur.w, g: g - cur.g0, hs: cur.hs, log: cur.log });
        streak.delete(id);
      }
    }
    pend.clear();
    const cur = [0, 1].map((tm) => { let x = 0; for (let id = 0; id < 64; id++) if (s.kind[id] === 0 && s.team[id] === tm) x += Math.max(0, s.hp[id] ?? 0); return x; });
    if (cur[0] !== hp[0] || cur[1] !== hp[1]) lastChange = t; hp = cur;
    if (t - lastChange >= 1500) break;
  }
  if (naive) { naiveRounds++; naiveTicks += t; if (winner === naiveTeam) naiveWins++; const end = [0, 1].map((tm) => { let x = 0; for (let id = 0; id < 64; id++) if (s.kind[id] === 0 && s.team[id] === tm) x += Math.max(0, s.hp[id] ?? 0); return x; }); naiveDealt += hp0[1 - naiveTeam]! - end[1 - naiveTeam]!; naiveTaken += hp0[naiveTeam]! - end[naiveTeam]!; }
}
all.sort((x, y) => y.w - x.w);
console.log(`SIM_VERSION ${SIM_VERSION} level ${level} ${naive ? 'naive-bot vs scripted' : 'scripted round robin'} wallpx ${wallPx}`);
if (naive) console.log('naive matches', naiveRounds, 'naive wins', naiveWins, 'mean ticks', (naiveTicks / Math.max(1, naiveRounds)).toFixed(0), 'mean hp dealt', (naiveDealt / Math.max(1, naiveRounds)).toFixed(0), 'mean hp taken', (naiveTaken / Math.max(1, naiveRounds)).toFixed(0));
console.log('streaks>=', minT, all.length, 'of', overall);
for (const [name, f] of [['with snag root', (x: any) => x.log.some((l: string) => l.includes('snag reason=0'))], ['no snag root', (x: any) => !x.log.some((l: string) => l.includes('snag reason=0'))]] as const) {
  const sub = all.filter(f); const n = Math.max(1, sub.length);
  console.log(name, sub.length, 'mean wall', (sub.reduce((o, x) => o + x.w, 0) / n).toFixed(1), 'mean game', (sub.reduce((o, x) => o + x.g, 0) / n).toFixed(1), 'max wall', Math.max(0, ...sub.map((x) => x.w)), 'max game', Math.max(0, ...sub.map((x) => x.g)));
}
console.log('streaks with a recovered (cap) event', all.filter((x) => x.log.some((l: string) => /recovered reason=[12]/.test(l))).length);
const wlTot = all.reduce((o, x) => o + x.wl, 0), wTot = all.reduce((o, x) => o + x.w, 0);
console.log('time at wall in these streaks', wlTot, 'of', wTot, 'wall ticks (' + (100 * wlTot / Math.max(1, wTot)).toFixed(1) + ' %); streaks with >=50 % at wall', all.filter((x) => x.wl * 2 >= x.w).length, 'max streak wall ticks at wall', Math.max(0, ...all.map((x) => x.wl)));
const sum = all.reduce((o, x) => { o.w += x.w; o.hs += x.hs; o.g += x.g; return o; }, { w: 0, hs: 0, g: 0 });
console.log('mean wall', sum.w / all.length, 'mean game', sum.g / all.length, 'mean hitstop', sum.hs / all.length);
const kinds: Record<string, number> = {};
for (const x of all) for (const l of x.log) { const m = /(hit ab=\S+|snag reason=\d|recovered reason=\d|ccStarted|ccEnded|ccResisted)/.exec(l); if (m) kinds[m[1]!] = (kinds[m[1]!] ?? 0) + 1; }
console.log(JSON.stringify(kinds));
for (const x of all.slice(0, topN)) { console.log(`\n== ${x.match} id${x.id} ${x.race} wall=${x.w} game=${x.g} hitstop=${x.hs} atWall=${x.wl}`); for (const l of x.log.slice(0, 70)) console.log('  ' + l); }
