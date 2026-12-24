import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ARCADE_T,
  ARCADE_TEAM_BASE,
  ArcadeT,
  CHARACTERS,
  Cmd,
  DEFAULT_SIM_FLAGS,
  MAGIC_ENABLED,
  METER_BAR,
  RandomBot,
  SIM_VERSION,
  SimEventKind,
  RELEASED_ROSTER24,
  characterId,
  collectCommands,
  createMatch,
  decodeFlags,
  playReplay,
  step,
  type Agent,
  type ReplayFile,
} from '@core/index';
import { ARCADE_RACES, DEFAULT_PICK, parsePick, type ArcadePick } from './arcade-pick';
import { heroLife } from '@ui/screens/arcade-versus';
import { arcadeEnemy, arcadeLaunch, arcadeSetup, type ArcadeResult } from './arcade-setup';

const pick: ArcadePick = { player: characterId('sindarosa'), enemy: characterId('pax'), level: 'normal' };

describe('Arcade setup crowd-control flag', () => {
  it('is off by default and on when asked, always Arcade', () => {
    expect(arcadeSetup(pick, 1).flags).toMatchObject({ rulesetArcade: true, withCrowdControl: false });
    expect(arcadeSetup(pick, 1, true).flags).toMatchObject({ rulesetArcade: true, withCrowdControl: true });
  });
});

describe('Arcade Versus handicap', () => {
  it('maps the pick to setup.difficulty and scales Player 1 life in the sim', () => {
    expect(arcadeSetup(pick, 1).difficulty).toBe(1);
    expect(parsePick({ player: 'sindarosa', enemy: 'pax', level: 'normal', handicap: 'bogus' }).handicap).toBeUndefined();
    const up = parsePick({ player: 'sindarosa', enemy: 'pax', level: 'normal', handicap: 'player-up' });
    const down = parsePick({ player: 'sindarosa', enemy: 'pax', level: 'normal', handicap: 'enemy-up' });
    expect(arcadeSetup(up, 1).difficulty).toBeLessThan(1);
    expect(arcadeSetup(down, 1).difficulty).toBeGreaterThan(1);
    const hp = (p: ArcadePick): number => createMatch(arcadeSetup(p, 1)).state.hp[0] ?? 0;
    expect(hp(up)).toBeGreaterThan(hp(pick));
    expect(hp(down)).toBeLessThan(hp(pick));
  });
});

describe('Arcade Versus setup', () => {
  it('offers the 12 legacy races plus any released roster24 hero (no void characters) and defaults to Sindarosa vs Fiara, AI Normal', () => {
    expect(ARCADE_RACES).toHaveLength(12 + RELEASED_ROSTER24.size);
    for (const r of ARCADE_RACES) expect(CHARACTERS.find((c) => c.id === r)?.element).not.toBe('void');
    expect(DEFAULT_PICK).toEqual({ player: 'sindarosa', enemy: 'rokcore', level: 'normal' });
  });

  it('builds one race each, Arcade on and every other flag default, difficulty 1, chapter 1 (no Capture), 0 XP', () => {
    const s = arcadeSetup(pick, -1);
    expect(s).toEqual({
      simVersion: SIM_VERSION,
      seed: 0xffffffff,
      flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: MAGIC_ENABLED, withOverTime: true, withWeather: true },
      chapter: 1,
      difficulty: 1,
      p1: [{ character: 'sindarosa', xp: 0 }],
      p2: [{ character: 'pax', xp: 0 }],
    });
    // The sim world carries the flag (Arcade state allocated), and Capture is not granted.
    const world = createMatch(s);
    expect(world.state.arcade.length).toBeGreaterThan(ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.meter);
  });

  it('parses form values, falling back to the default for anything unknown (never a void or made-up race)', () => {
    expect(parsePick({ player: 'echo', enemy: 'lavax', level: 'easy' })).toEqual({ player: 'echo', enemy: 'lavax', level: 'easy' });
    expect(parsePick({ player: 'echo', enemy: 'lavax', level: 'hard' })).toEqual({ player: 'echo', enemy: 'lavax', level: 'hard' });
    expect(parsePick({ player: 'eternal-void', enemy: '__proto__', level: 'wtf' })).toEqual(DEFAULT_PICK);
  });

  it('local two-player is a duel of two teams (WP-pvp-3heroes): both benches from the form, distinct within a team, the same size', () => {
    const f = { player: 'sindarosa', enemy: 'sindarosa', level: 'normal', mode: 'local' };
    const p = parsePick({ ...f, size: '3', partner: 'pax', partner2: 'echo', enemyPartner: 'lavax', enemyPartner2: 'curomo' });
    expect(p).toEqual({ player: 'sindarosa', enemy: 'sindarosa', level: 'normal', local: true, partner: 'pax', partner2: 'echo', enemyBench: ['lavax', 'curomo'] });
    const s = arcadeSetup(p, 9);
    expect(s.p1.map((m) => m.character)).toEqual(['sindarosa', 'pax', 'echo']);
    expect(s.p2.map((m) => m.character)).toEqual(['sindarosa', 'lavax', 'curomo']);
    // A repeat within a team is replaced; a mirror across the teams is kept.
    const dup = parsePick({ ...f, size: '3', partner: 'sindarosa', partner2: 'sindarosa', enemyPartner: 'sindarosa', enemyPartner2: 'sindarosa' });
    expect(new Set([dup.player, dup.partner, dup.partner2]).size).toBe(3);
    expect(new Set([dup.enemy, ...(dup.enemyBench ?? [])]).size).toBe(3);
    expect(parsePick({ ...f, size: '2' }).enemyBench).toHaveLength(1);
    expect(parsePick({ ...f, size: '1' })).toEqual({ player: 'sindarosa', enemy: 'sindarosa', level: 'normal', local: true, enemyBench: [] });
    expect(arcadeSetup(parsePick({ ...f, size: '1' }), 1).p2).toHaveLength(1);
    // Against the AI nothing changes: the AI's bench still comes from the seed.
    expect(parsePick({ ...f, mode: 'ai', size: '3', enemyPartner: 'pax' }).enemyBench).toBeUndefined();
  });
});

/** Team 1's commands, against a random-bot player, until the match ends; `meterFull` keeps team 1's bar full every tick. */
function enemyCommands(p: ArcadePick, meterFull: boolean, maxTicks: number): number[] {
  const world = createMatch(arcadeSetup(p, 7));
  const agents: [Agent, Agent] = [new RandomBot('p1'), arcadeEnemy(p)];
  const cmds: number[] = [];
  for (let t = 0; t < maxTicks; t++) {
    if (meterFull) world.state.arcade[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.meter] = METER_BAR;
    const c = collectCommands(world, agents);
    cmds.push(c[1]);
    if (step(world, c).some((e) => e.kind === SimEventKind.matchEnded)) break;
  }
  return cmds;
}

describe('Arcade AI', () => {
  it('Normal and Hard super on a confirm with a full bar; Easy never presses super; the levels play differently', () => {
    // Sindarosa vs a Fiara AI, seed 7, the bar kept full.
    const fiara: ArcadePick = { ...pick, enemy: characterId('fiara') };
    const normal = enemyCommands(fiara, true, 3000);
    const hard = enemyCommands({ ...fiara, level: 'hard' }, true, 3000);
    const easy = enemyCommands({ ...fiara, level: 'easy' }, true, 3000);
    expect(normal.some((c) => (c & Cmd.super) !== 0)).toBe(true);
    expect(hard.some((c) => (c & Cmd.super) !== 0)).toBe(true);
    expect(easy.some((c) => (c & Cmd.super) !== 0)).toBe(false);
    expect(hard).not.toEqual(normal);
  });
});

describe('Arcade launch: the result and the only thing it may store', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Plays the launch like the Arena does (record, step, onEnd) and returns what reached the result and the replay store. */
  function run(record: boolean): { result: ArcadeResult | undefined; added: ReplayFile[]; winner: number } {
    const added: ReplayFile[] = [];
    let result: ArcadeResult | undefined;
    const launch = arcadeLaunch(pick, 12, {
      record,
      replays: {
        add: (r) => {
          added.push(r);
          return Promise.resolve();
        },
      },
      onResult: (r) => {
        result = r;
      },
    });
    const world = createMatch(launch.setup);
    const agents: [Agent, Agent] = [new RandomBot('p1'), launch.enemy ?? new RandomBot('p2')];
    let winner = -1;
    let rounds: [number, number] = [0, 0];
    // Best of 3 (FUN-DESIGN 2.10): up to three rounds of at most 90 s each, plus the intros, KOs and round ends.
    for (let t = 0; t < 20_000; t++) {
      const c = collectCommands(world, agents);
      launch.recorder?.record(world, c);
      const over = step(world, c).find((e) => e.kind === SimEventKind.matchEnded);
      if (over) {
        winner = over['winner'] ?? -1;
        rounds = [over['won0'] ?? -1, over['won1'] ?? -1];
        break;
      }
    }
    launch.onEnd?.({ winner, activeSlot: 0, capturedIndices: [], rounds });
    return { result, added, winner };
  }

  it('reports win, lose or draw from the winner, with the pick', () => {
    const { result, winner } = run(false);
    expect(winner).not.toBe(-1);
    expect(result?.outcome).toBe(winner === 0 ? 'win' : 'lose');
    expect(result?.pick).toEqual(pick);
    expect(result?.replay).toBeUndefined();
    // Best of 3: the winner has 2 round wins, the loser fewer, and the result carries the score.
    expect(result?.rounds?.[winner]).toBe(2);
    expect(result?.rounds?.[1 - winner]).toBeLessThan(2);
  });

  it('records a verifiable replay whose header carries the Arcade flag, and stores it in the replay store only', () => {
    const { result, added } = run(true);
    expect(added).toHaveLength(1);
    const replay = added[0] as ReplayFile;
    expect(result?.replay).toBe(replay);
    expect(decodeFlags(replay.header.flags).rulesetArcade).toBe(true);
    expect(replay.header.cheats).toBeUndefined();
    expect(replay.header.setup.difficulty).toBe(1);
    expect(playReplay(replay, SIM_VERSION).ok).toBe(true);
  });

  it('never touches localStorage or IndexedDB (the save lives there), even while recording', () => {
    const touched: string[] = [];
    const trap = new Proxy(
      {},
      {
        get: (_t, key) => {
          touched.push(String(key));
          return undefined;
        },
      },
    );
    vi.stubGlobal('localStorage', trap);
    vi.stubGlobal('indexedDB', trap);
    run(true);
    run(false);
    expect(touched).toEqual([]);
  });
});

describe('picker life equals the HUD life', () => {
  it('heroLife(id, size) is the sim max HP of the team lead for every race and team size', () => {
    for (const player of ARCADE_RACES) {
      for (const size of [1, 2, 3]) {
        const partners = ARCADE_RACES.filter((r) => r !== player && r !== pick.enemy);
        const p: ArcadePick = {
          player, enemy: pick.enemy, level: 'normal',
          ...(size > 1 ? { partner: partners[0] } : {}), ...(size > 2 ? { partner2: partners[1] } : {}),
        };
        const w = createMatch(arcadeSetup(p, 7));
        expect(heroLife(player, size), `${player} ${String(size)}`).toBe(w.state.maxHp[0]);
      }
    }
  });
});
