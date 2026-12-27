// @vitest-environment happy-dom
import { Cmd, hash } from '@core/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkNet, type Conditions } from '../../testing/net/online-link-net';
import type { ArenaLaunch } from '../scenes/launch';
import { OnlineWorld, type HeadlessArena, type Player } from './online-links-kit';
import { replayLog } from './online-new-moves-kit';
import { CONNECTION_LOST_TEXT, endText, OPPONENT_AWAY_TEXT, OPPONENT_LEFT_TEXT, resetRestMemory, RESULT_DISAGREE_TEXT } from './online-quick-model';
import { QuickSetup } from './online-quick-setup';

/**
 * Rematches, a cut link and a hidden tab over links that are not clean (online-rematch-rejoin-check-1227). Two real Online
 * screens play through the real relay rules; both games must equal the replay of their command log, a key works from the first
 * tick of a new match and nothing is carried into it, and every wait ends in words.
 */

const h$ = vi.hoisted((): { make: (host: HTMLElement, launch: unknown) => unknown } => ({ make: () => undefined }));
vi.mock('../boot/phaser-config', () => ({ createGame: (host: HTMLElement, launch: ArenaLaunch) => h$.make(host, launch) }));

const TICKS = 1000;
/** From this many ticks before the limit both hold Tag and walk, to the end of the match and beyond. */
const HELD_AT_END = 100;
/** The player who does not open a match presses nothing before this stamp. */
const QUIET = 40;
const TOWARDS = ['ArrowRight', 'ArrowLeft'] as const;
const WALK = [Cmd.right, Cmd.left] as const;
const MOVES: readonly (readonly string[])[] = [['Digit1'], ['Digit2'], ['KeyE'], ['Digit9'], ['KeyV'], ['KeyQ'], ['Digit0'], ['KeyX']];
const TEAMS = [
  [['curomo', 'rokcore', 'wispera'], ['fiara', 'lavax', 'pax']],
  [['sindarosa', 'nykra', 'treenoc'], ['morblass', 'quarrak', 'cyclonius']],
  [['brazgor', 'abyssor', 'durrok'], ['ouroth', 'zephra', 'kindrel']],
] as const;

beforeEach(() => {
  resetRestMemory();
  window.history.replaceState(null, '', `?matchticks=${String(TICKS)}`);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

/** The Online screen always picks three heroes; a smaller team is what an older peer could still send. */
function teamsOf(size: number): void {
  // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the spied instance as `this`
  const ready = QuickSetup.prototype.ready;
  vi.spyOn(QuickSetup.prototype, 'ready').mockImplementation(function (this: QuickSetup, pick) {
    ready.call(this, { ...pick, bench: (pick.bench ?? []).slice(0, size - 1) });
  });
}

interface Table {
  readonly w: OnlineWorld;
  readonly a: Player;
  readonly b: Player;
  /** The first stamp each side was asked for, per match. */
  readonly firstStamp: [number[], number[]];
}

const limit = (): number => Number(new URLSearchParams(window.location.search).get('matchticks'));

const sideOf = (p: Player, match: number): 0 | 1 => p.arenas[match]?.session.side ?? 0;

/** Both players paired and on the pick screen. */
async function sitDown(seed: number, link: Conditions, size: number): Promise<Table> {
  teamsOf(size);
  const w = new OnlineWorld(new LinkNet(seed, link));
  h$.make = (h, l) => w.createGame(h, l as ArenaLaunch);
  const [a, b] = w.players;
  const firstStamp: [number[], number[]] = [[], []];
  w.players.forEach((p) => {
    p.keys = (match, stamp) => {
      const side = sideOf(p, match);
      firstStamp[side][match] ??= stamp;
      if (stamp >= limit() - HELD_AT_END) return ['Digit9', TOWARDS[side]];
      if (stamp < QUIET) return side === match % 2 ? [TOWARDS[side]] : [];
      const i = Math.floor(stamp / 24) + side * 3;
      if (stamp % 24 >= 10) return i % 3 === 0 ? [TOWARDS[side]] : [];
      return MOVES[(i * 5 + match) % MOVES.length] ?? [];
    };
  });
  a.click('quickFind');
  await w.run(200);
  b.click('quickFind');
  await w.until('the pick screen', () => a.can('quickReady') && b.can('quickReady'), 3000);
  return { w, a, b, firstStamp };
}

/** Both pick and the match runs until both arenas are up. */
async function begin({ w, a, b }: Table, match: number): Promise<void> {
  const teams = TEAMS[match % TEAMS.length] ?? TEAMS[0];
  a.pick(teams[0]);
  b.pick(teams[1]);
  a.click('quickReady');
  b.click('quickReady');
  await w.until('the arena', () => a.arenas.length > match && b.arenas.length > match && !!a.arena && !!b.arena, 5000);
}

async function playAgain({ w, a, b }: Table): Promise<void> {
  a.click('quickAgain');
  b.click('quickAgain');
  await w.until('the rematch', () => a.can('quickReady') && b.can('quickReady'), 8000);
}

/** The match ends on both screens, and both games are the replay of one command log. */
async function finish({ w, a, b, firstStamp }: Table, match: number, size: number): Promise<HeadlessArena> {
  const over = (p: Player): boolean => !!p.arenas[match]?.end && p.can('quickAgain');
  await w.until('the end', () => over(a) && over(b), 250_000);
  const [x, y] = [a.arenas[match], b.arenas[match]];
  if (!x?.end || !y) throw new Error('no match');
  expect([a.arenas.length, b.arenas.length]).toEqual([match + 1, match + 1]);
  expect(y.matchId).toBe(x.matchId);
  expect(y.setup).toEqual(x.setup);
  expect([x.setup.p1.length, x.setup.p2.length]).toEqual([size, size]);
  expect([x.session.status, y.session.status]).toEqual(['ended', 'ended']);
  expect([x.session.desync, y.session.desync]).toEqual([undefined, undefined]);
  const log = x.session.commandLog();
  expect(y.session.commandLog()).toEqual(log);
  expect(y.session.checkpoints()).toEqual(x.session.checkpoints());
  const truth = replayLog(x.setup, log);
  expect([hash(x.world.state), hash(y.world.state)]).toEqual([truth.hash, truth.hash]);
  expect(y.end).toEqual(x.end);
  expect(sideOf(a, match)).not.toBe(sideOf(b, match));
  for (const p of [a, b]) expect(p.said).toContain(endText(x.end.winner, sideOf(p, match), x.end.rounds));
  // Nothing comes over from the match before, and a key counts from the first tick this match takes one.
  const opener = match % 2;
  const from = firstStamp[opener]?.[match] ?? -1;
  expect((log[opener]?.[from] ?? 0) & (WALK[opener] ?? 0)).not.toBe(0);
  expect(log[opener]?.slice(0, from).filter(Boolean)).toEqual([]);
  expect(log[1 - opener]?.slice(0, QUIET).filter(Boolean)).toEqual([]);
  return x;
}

const REMATCHES = [
  { name: '3v3, clean link', seed: 11, size: 3, matches: 2, link: { latencyMs: 20, jitterMs: 0, loss: 0 } },
  { name: '2v2, 200 ms with jitter and loss', seed: 12, size: 2, matches: 3, link: { latencyMs: 100, jitterMs: 60, loss: 0.05 } },
  // Long enough for a knockout: the other cases run out the clock and draw.
  { name: '1v1, a link that stalls', seed: 13, size: 1, matches: 2, ticks: 9000, winner: true, link: { latencyMs: 60, jitterMs: 20, loss: 0, stallEveryMs: 3000, stallMs: 700 } },
];

describe('Online: rematches on bad links', () => {
  it.each(REMATCHES)('$name: $matches matches in a row', async ({ seed, size, matches, link, ticks = TICKS, winner = false }) => {
    window.history.replaceState(null, '', `?matchticks=${String(ticks)}`);
    const t = await sitDown(seed, link, size);
    const ids: number[] = [];
    for (let match = 0; match < matches; match++) {
      if (match > 0) await playAgain(t);
      await begin(t, match);
      if (match > 0) {
        await t.w.run(400);
        expect(t.a.link.replayOld() + t.b.link.replayOld()).toBeGreaterThan(50); // input frames of the old match, very late
      }
      const done = await finish(t, match, size);
      ids.push(done.matchId);
      if (winner) expect(done.end?.winner).toBeGreaterThanOrEqual(0);
    }
    expect(new Set(ids).size).toBe(matches);
    t.w.dispose();
  });
});

const CUTS = [
  { name: '3v3, a 3 s cut', seed: 21, size: 3, cuts: [3000, 0], link: { latencyMs: 60, jitterMs: 30, loss: 0.02 } },
  { name: '2v2, a 6 s cut, longer than the match timeout', seed: 22, size: 2, cuts: [6000, 0], link: { latencyMs: 40, jitterMs: 10, loss: 0 } },
  { name: '1v1, a 6 s cut of the second player', seed: 23, size: 1, cuts: [0, 6000], link: { latencyMs: 100, jitterMs: 50, loss: 0.05 } },
  { name: '3v3, both cut, one for 1 s and one for 6 s', seed: 24, size: 3, cuts: [1000, 6000], link: { latencyMs: 40, jitterMs: 10, loss: 0 } },
];

describe('Online: rejoin after a cut link', () => {
  it.each(CUTS)('$name: both finish the same match, then play again', async ({ seed, size, cuts, link }) => {
    const t = await sitDown(seed, link, size);
    await begin(t, 0);
    await t.w.run(3000);
    ([0, 1] as const).forEach((side) => { const ms = cuts[side]; if (ms) t.w.players[side].link.cut(ms); });
    await finish(t, 0, size);
    expect([...t.a.said, ...t.b.said]).not.toContain(CONNECTION_LOST_TEXT);
    await playAgain(t);
    await begin(t, 1);
    await finish(t, 1, size);
    t.w.dispose();
  });

  it('a cut longer than the rejoin window ends in words on both screens', async () => {
    const t = await sitDown(25, { latencyMs: 40, jitterMs: 10, loss: 0 }, 3);
    await begin(t, 0);
    await t.w.run(3000);
    t.a.link.cut(30_000);
    await t.w.until('both screens', () => t.a.can('quickAgain') || t.a.can('quickFind'), 25_000);
    await t.w.until('the other', () => t.b.can('quickAgain'), 25_000);
    expect(t.b.said).toContain(OPPONENT_AWAY_TEXT);
    expect(t.b.text).toBe(OPPONENT_LEFT_TEXT);
    expect(t.a.text).toBe(CONNECTION_LOST_TEXT);
    t.w.dispose();
  });

  it('a link lost as the match ends: the one who stays is not told the games differed', async () => {
    const t = await sitDown(26, { latencyMs: 40, jitterMs: 10, loss: 0 }, 3);
    await begin(t, 0);
    await t.w.until('the end', () => !!t.a.arena?.end && !!t.b.arena?.end, 40_000);
    t.a.link.cut(30_000); // the first player's RESULT is still on its way
    await t.w.run(20_000);
    const x = t.b.arenas[0];
    expect(t.b.said).not.toContain(RESULT_DISAGREE_TEXT);
    expect(t.b.text).toBe(endText(x?.end?.winner ?? -1, sideOf(t.b, 0), x?.end?.rounds));
    t.w.dispose();
  });
});

describe('Online: a hidden tab mid-match', () => {
  it('8 s hidden on a lossy link: the match waits and ends the same on both', async () => {
    const t = await sitDown(31, { latencyMs: 80, jitterMs: 40, loss: 0.05 }, 2);
    await begin(t, 0);
    await t.w.run(3000);
    t.w.setHidden(1, true);
    await t.w.run(8000);
    expect(t.a.arena?.session.status).toBe('remote-paused');
    t.w.setHidden(1, false);
    await finish(t, 0, 2);
    t.w.dispose();
  });

  it('hidden longer than the pause allowance: both screens say how it ended', async () => {
    const t = await sitDown(32, { latencyMs: 40, jitterMs: 10, loss: 0 }, 3);
    await begin(t, 0);
    await t.w.run(3000);
    t.w.setHidden(1, true);
    await t.w.until('the visible player', () => t.a.can('quickAgain'), 40_000);
    expect(t.a.text).toBe(CONNECTION_LOST_TEXT);
    t.w.setHidden(1, false);
    await t.w.until('the returning player', () => t.b.can('quickAgain'), 40_000);
    expect(t.b.text).toBe(CONNECTION_LOST_TEXT);
    t.w.dispose();
  });
});
