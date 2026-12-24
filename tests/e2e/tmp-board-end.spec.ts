// THROWAWAY (board-full-game-end-1224): plays Board games to their end. Deleted before the final commit.
import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { characters, collectErrors, killEnemy } from './parity/helpers';
import { frames, waitFor, waitForArena } from './support/wait';
import { aiBoardMove, enableDemoPowerPoints, newBoardRun, playMove, playerMove, serializeBoardRun } from './tmp-board-end-plan';

const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots/board-full-game-end';
const KEY = 'tte.board.v1';
type Run = ReturnType<typeof newBoardRun>;
interface Cur { x: number; y: number }

test.use({ viewport: { width: 1280, height: 720 } });

async function hold(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await frames(page);
  await page.keyboard.up(key);
  await frames(page);
}

/** Reads the cursor back after every press: a key held over the repeat delay on a loaded PC steps twice, as it would for a person. */
async function walk(page: Page, _cur: Cur, x: number, y: number): Promise<void> {
  for (let i = 0; i < 80; i++) {
    const c = await page.evaluate<Cur>('({ x: window.__tmpBoard.model.cursor.x, y: window.__tmpBoard.model.cursor.y })');
    if (c.x === x && c.y === y) return;
    await hold(page, c.x < x ? 'ArrowRight' : c.x > x ? 'ArrowLeft' : c.y < y ? 'ArrowDown' : 'ArrowUp');
  }
  throw new Error(`the cursor never reached ${String(x)},${String(y)}`);
}

interface Live {
  fighting: boolean;
  card: boolean;
  over: boolean;
  selected: number;
  pending: { pieceId: number; targetId: number; x: number; y: number } | null;
  state: Run['state'];
}

const live = (page: Page): Promise<Live> => page.evaluate<Live>(`(() => { const s = window.__tmpBoard; return JSON.parse(JSON.stringify({ fighting: s.fighting, card: s.cardText !== undefined, over: s.over, selected: s.model.cursor.selected, pending: s.pending ?? null, state: s.model.run.state })); })()`);

/** A whole game from the game's own state, so no expected position is assumed: real key presses for the player, the computer on its own. */
async function playLive(page: Page): Promise<{ state: Run['state']; real: number; hooked: number; moves: number }> {
  let real = 0;
  let hooked = 0;
  let moves = 0;
  for (let i = 0; i < 600; i++) {
    await waitFor(page, 'the player turn, a contest, a card or the end', `(() => { const s = window.__tmpBoard; if (s.fighting || s.cardText !== undefined) return true; const st = s.model.run.state; return st.endedBy === null && st.turn === 0 && s.pending === undefined; })()`);
    const now = await live(page);
    if (now.fighting) {
      const m = now.pending;
      if (m === null) throw new Error('fighting with no pending move');
      const attacker = now.state.pieces.find((p) => p.id === m.pieceId);
      const defender = now.state.pieces.find((p) => p.id === m.targetId);
      if (attacker === undefined || defender === undefined) throw new Error('contest without both pieces');
      const how: How = attacker.side === 1 && real === 0 ? 'idle' : 'hook';
      if (how === 'idle') real++; else hooked++;
      await fight(page, how);
      const after = (await live(page)).state.pieces;
      const left = [attacker, defender].filter((p) => after.some((q) => q.id === p.id));
      const [winner] = left;
      const health = after.find((q) => q.id === winner?.id)?.hp;
      console.log(`fight ${String(real + hooked)} (${how}): round ${String(now.state.round)}, side ${String(attacker.side)} ${attacker.hero.id} attacks ${defender.hero.id}; ${winner?.hero.id ?? 'nobody'} (side ${String(winner?.side)}) stays with ${String(health)}`);
      expect(left.length, 'exactly one of the two contestants stays').toBe(1);
      if (how === 'hook') expect(winner?.side, 'the hooked fight is won by the player').toBe(0);
      await pause(page, 600);
      if ((await live(page)).card && !(await live(page)).over) await hold(page, 'Space');
      continue;
    }
    if (now.card) {
      if (now.over) return { state: now.state, real, hooked, moves };
      await pause(page, 600);
      await hold(page, 'Space');
      continue;
    }
    const m = playerMove({ state: now.state } as unknown as Run, 'hunt');
    const piece = now.state.pieces.find((p) => p.id === m.pieceId);
    if (piece === undefined) throw new Error('no piece');
    await walk(page, { x: 0, y: 0 }, piece.x, piece.y);
    await hold(page, 'Space');
    await waitFor(page, `piece ${String(m.pieceId)} is selected`, `window.__tmpBoard.model.cursor.selected === ${String(m.pieceId)}`);
    await walk(page, { x: 0, y: 0 }, m.x, m.y);
    await hold(page, 'Space');
    await waitFor(page, 'the move is taken', `(() => { const s = window.__tmpBoard; const st = s.model.run.state; return s.fighting || s.cardText !== undefined || st.turn !== 0 || st.round !== ${String(now.state.round)}; })()`);
    moves++;
  }
  throw new Error('the game did not end');
}

async function panelHoldsCaption(page: Page, name: string): Promise<void> {
  const fit = await page.evaluate<{ bottom: number; panel: number; key: number }>(`(() => { const a = window.__tmpBoard.art; const c = a.box.caption; return { bottom: c.y + c.height, panel: a.box.y + a.statusHeight, key: a.box.keyY }; })()`);
  console.log(`${name}: caption bottom ${String(fit.bottom)}, panel bottom ${String(fit.panel)}, side key top ${String(fit.key)}`);
  expect(fit.bottom).toBeLessThanOrEqual(fit.panel);
  expect(fit.panel).toBeLessThanOrEqual(fit.key);
}

async function shot(page: Page, name: string): Promise<void> {
  await frames(page);
  mkdirSync(DIR, { recursive: true });
  await page.screenshot({ path: `${DIR}/${name}.png` });
}

const saved = (page: Page): Promise<string | null> => page.evaluate<string | null>(`localStorage.getItem('${KEY}')`);
const cardShown = (page: Page): Promise<boolean> => page.evaluate<boolean>('window.__TTE__.board.cardShown()');

async function pause(page: Page, ms: number): Promise<void> {
  await page.evaluate('window.__from = performance.now()');
  await waitFor(page, `${String(ms)} ms have passed`, `performance.now() - window.__from >= ${String(ms)}`);
}

async function textures(page: Page): Promise<{ faces: number; game: string; ember: boolean }> {
  return page.evaluate(`(() => { const s = window.__tmpBoard; const k = s.textures.getTextureKeys(); return { faces: k.filter((n) => n.startsWith('board:face:')).length, game: s.scale.width + 'x' + s.scale.height, ember: k.includes('board:ember') }; })()`);
}

async function startBoard(page: Page, url: string, save?: string): Promise<void> {
  await page.goto(url);
  if (save !== undefined) await page.evaluate(([k, v]) => { (globalThis as unknown as { localStorage: { setItem(a: string, b: string): void } }).localStorage.setItem(k as string, v as string); }, [KEY, save]);
  await page.locator('#boardToggle').check();
  await page.locator('#arcadeStart').click();
  await page.locator('#game canvas').waitFor();
  await waitFor(page, 'Board scene is up', `!!(window.__TTE__ && window.__TTE__.board)`);
  await page.evaluate(`window.__TTE__.settled()`);
  await frames(page);
}

const step = (page: Page, n: number): Promise<unknown> => page.evaluate(`window.__TTE__.arena.step(${String(n)})`);

/** How a contest is settled. hook: the computer's health is zeroed in two rounds. idle: the real sim and computer AI, no player input. giveup: the pause menu. */
type How = 'hook' | 'idle' | 'giveup';

async function fight(page: Page, how: How): Promise<void> {
  await waitForArena(page);
  await step(page, 5);
  expect((await characters(page)).length).toBe(2);
  if (how === 'hook') {
    for (let round = 0; round < 2; round++) {
      await step(page, 100);
      await killEnemy(page);
      await step(page, 210);
    }
  } else if (how === 'idle') {
    for (let i = 0; i < 80; i++) {
      const left = await page.evaluate<boolean>(`(() => { try { if (window.__TTE__.board.cardShown()) return false; window.__TTE__.arena.stepLive(250); return true; } catch { return false; } })()`);
      await frames(page);
      if (!left) break;
    }
  } else {
    await step(page, 100);
    await page.keyboard.press('Escape');
    await waitFor(page, 'the manual hold is released', 'window.__TTE__.state().paused === false');
    await page.keyboard.press('Escape');
    await expect(page.locator('#pauseOverlay')).toBeVisible();
    await page.locator('#pauseGiveUp').click();
    await page.locator('#pauseGiveUp').click();
  }
  await waitFor(page, 'the result card shows', 'window.__TTE__?.board?.cardShown() === true');
}

/** Plays from `run` (a mirror of the game on screen) until it ends; every player move is real key presses. */
async function playToEnd(page: Page, run: Run, style: 'hunt' | 'quiet', cur: Cur, playerFights: How = 'hook'): Promise<void> {
  let lostOne = false;
  for (let i = 0; i < 400 && run.state.endedBy === null; i++) {
    const mine = run.state.turn === 0;
    const m = mine ? playerMove(run, style) : aiBoardMove(run);
    if (m === undefined) throw new Error('no move');
    if (mine) {
      await waitFor(page, 'the game is at the expected position', `${String(run.fights === 0 && i === 0)} || localStorage.getItem('${KEY}') === ${JSON.stringify(serializeBoardRun(run))}`);
      const piece = run.state.pieces.find((p) => p.id === m.pieceId);
      if (piece === undefined) throw new Error('no piece');
      await walk(page, cur, piece.x, piece.y);
      await hold(page, 'Space');
      await walk(page, cur, m.x, m.y);
      await hold(page, 'Space');
    } else {
      cur.x = m.x;
      cur.y = m.y;
    }
    let attackerWins = true;
    if (m.targetId !== -1) {
      let how: How = mine ? playerFights : 'hook';
      if (!mine && !lostOne) { how = 'idle'; lostOne = true; }
      attackerWins = mine ? how === 'hook' : how === 'idle';
      console.log(`fight ${String(run.fights + 1)}: round ${String(run.state.round)}, ${mine ? 'player' : 'computer'} attacks, settled by ${how}`);
      await fight(page, how);
      if (how === 'idle') {
        // A fight left to the sim: read who is still on the board rather than assume it.
        const now = JSON.parse((await saved(page)) ?? '{"pieces":[]}') as { pieces: number[][] };
        attackerWins = now.pieces.some((p) => p[0] === m.pieceId);
        console.log(`  real sim result: the ${mine ? 'player' : 'computer'} (attacker) ${attackerWins ? 'won' : 'lost'}`);
      }
      playMove(run, m, attackerWins);
      await pause(page, 450);
      if (await cardShown(page)) await hold(page, 'Space');
    } else {
      playMove(run, m);
      // Wait for the move to be written before going on (the computer's next move is read off the same position).
      if (run.state.endedBy === null && run.state.turn === 0) await waitFor(page, `the computer's move is saved`, `localStorage.getItem('${KEY}') === ${JSON.stringify(serializeBoardRun(run))}`);
    }
  }
  console.log(`ended: ${String(run.state.endedBy)}, winner ${String(run.state.winner)}, round ${String(run.state.round)}, pieces ${String(run.state.pieces.length)}`);
}

async function checkEndCard(page: Page, spoken: string, name: string): Promise<void> {
  await expect(page.locator('#liveRegionAssertive')).toContainText(spoken, { timeout: 8000 });
  expect(await cardShown(page)).toBe(true);
  expect(await saved(page), 'the finished game is forgotten').toBeNull();
  await shot(page, name);
  await panelHoldsCaption(page, name);
  const before = await textures(page);
  const small = await page.locator('#game canvas').boundingBox();
  await page.setViewportSize({ width: 900, height: 600 });
  await pause(page, 600);
  await shot(page, `${name}-900x600`);
  expect((await page.locator('#game canvas').boundingBox())?.width, 'the canvas followed the window').toBeLessThan(small?.width ?? 0);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await pause(page, 600);
  await shot(page, `${name}-1920x1080`);
  expect(await cardShown(page)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 720 });
  await pause(page, 600);
  expect(await cardShown(page)).toBe(true);
  const after = await textures(page);
  console.log(`${name}: textures before ${JSON.stringify(before)} after three window sizes ${JSON.stringify(after)}`);
  expect(after).toEqual(before);
}

async function newGameFromCard(page: Page, seed: number): Promise<void> {
  await hold(page, 'Enter');
  await waitFor(page, 'the end card is gone', 'window.__TTE__.board.cardShown() === false');
  await expect(page.locator('#liveRegionAssertive')).toContainText('New game. Your turn.');
  expect(await saved(page), 'a new game is not written before a move').toBeNull();
  const run = newBoardRun(seed);
  enableDemoPowerPoints(run);
  const cur = { x: 4, y: 4 };
  const m = playerMove(run, 'quiet');
  const piece = run.state.pieces.find((p) => p.id === m.pieceId);
  await walk(page, cur, piece?.x ?? 0, piece?.y ?? 0);
  await hold(page, 'Space');
  await walk(page, cur, m.x, m.y);
  await hold(page, 'Space');
  playMove(run, m);
  await waitFor(page, `the new game's first move is saved with seed ${String(seed)}`, `(localStorage.getItem('${KEY}') ?? '').startsWith('{"v":1,"seed":${String(seed)},')`);
}

async function menuFromCard(page: Page): Promise<void> {
  await hold(page, 'Escape').catch(() => undefined);
  await waitFor(page, 'the main menu', `window.__TTE__.state().mountedRoute === '#main'`);
  await page.evaluate(`window.__TTE__.settled()`);
  await expect(page.locator('#game canvas')).toHaveCount(0);
  await shot(page, 'menu-after-end-card');
  expect(await saved(page)).toBeNull();
}

test('wipe-out from a fresh game, then New game', async ({ page }) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  await startBoard(page, '/?manual=1&seed=8#arcade');

  // Mid-game texture counts: real window sizes first, then a forced game size change (which no shipped code path does).
  const start = await textures(page);
  await page.setViewportSize({ width: 800, height: 600 });
  await pause(page, 600);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await pause(page, 600);
  await page.setViewportSize({ width: 1280, height: 720 });
  await pause(page, 600);
  console.log(`window resizes: ${JSON.stringify(start)} -> ${JSON.stringify(await textures(page))}`);
  for (const [w, h] of [[800, 600], [1920, 1080], [1280, 720]]) {
    await page.evaluate(`window.__tmpBoard.scale.setGameSize(${String(w)}, ${String(h)})`);
    await frames(page);
    console.log(`forced game size ${String(w)}x${String(h)}: ${JSON.stringify(await textures(page))}`);
    await shot(page, `forced-${String(w)}x${String(h)}`);
    expect((await textures(page)).faces).toBe(16);
  }

  const end = await playLive(page);
  const left = [0, 1].map((side) => end.state.pieces.filter((p) => p.side === side).length);
  console.log(`ended: ${String(end.state.endedBy)}, winner ${String(end.state.winner)}, round ${String(end.state.round)}, pieces ${JSON.stringify(left)}, player moves ${String(end.moves)}, real fights ${String(end.real)}, hooked fights ${String(end.hooked)}`);
  expect(end.state.endedBy).toBe('wipe');
  expect(end.state.winner).toBe(0);
  expect(left[0]).toBeGreaterThan(0);
  expect(left[1]).toBe(0);
  await checkEndCard(page, 'Game over. You win. The computer has no heroes left. Enter or A for a new game, Escape or B for the menu.', 'end-wipe');
  await newGameFromCard(page, 9);
  await page.evaluate(`window.__TTE__.settled()`);
  expect(errors).toEqual([]);
});

/** A saved game in round `round`, played on by the Board when it opens without a seed. */
function lateRun(seed: number, round: number): Run {
  const run = newBoardRun(seed);
  run.state.round = round;
  return run;
}

async function resume(page: Page, run: Run): Promise<{ x: number; y: number }> {
  await startBoard(page, '/?manual=1#arcade', serializeBoardRun(run));
  await expect(page.locator('#liveRegion')).toContainText(`Game resumed, round ${String(run.state.round)}. Your turn.`);
  enableDemoPowerPoints(run);
  return { x: 4, y: 4 };
}

test('round limit, the computer ahead, then Main Menu', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const run = lateRun(3, 39);
  await playToEnd(page, run, 'quiet', await resume(page, run));
  expect(run.state.endedBy).toBe('cap');
  await checkEndCard(page, `Game over. The computer wins. Round limit: the computer's team has more health in total, 955 to 780.`, 'end-cap-computer');
  await menuFromCard(page);
  // Back on the Board there is nothing to resume.
  await startBoard(page, '/?manual=1&seed=5#arcade');
  expect(await cardShown(page)).toBe(false);
  await expect(page.locator('#liveRegion, #liveRegionAssertive').filter({ hasText: 'resumed' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('round limit, the player ahead, then New game', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const run = lateRun(4, 39);
  await playToEnd(page, run, 'quiet', await resume(page, run));
  expect(run.state.endedBy).toBe('cap');
  await checkEndCard(page, 'Game over. You win. Round limit: your team has more health in total, 985 to 844.', 'end-cap-player');
  await newGameFromCard(page, 5);
  expect(errors).toEqual([]);
});

test('the player is wiped out by giving up the last fight, then Main Menu', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const run = lateRun(5, 20);
  const [mine] = run.state.pieces.filter((p) => p.side === 0);
  const [a, b] = run.state.pieces.filter((p) => p.side === 1);
  if (mine === undefined || a === undefined || b === undefined) throw new Error('pieces');
  Object.assign(mine, { x: 0, y: 0 });
  Object.assign(a, { x: 0, y: 1 });
  Object.assign(b, { x: 8, y: 8 });
  run.state.pieces = [mine, a, b];
  await playToEnd(page, run, 'hunt', await resume(page, run), 'giveup');
  expect(run.state.endedBy).toBe('wipe');
  await checkEndCard(page, 'Game over. The computer wins. You have no heroes left.', 'end-wipe-computer');
  await menuFromCard(page);
  expect(errors).toEqual([]);
});

test('round limit with equal health is a draw', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  const run = lateRun(5, 40);
  const mine = run.state.pieces.find((p) => p.side === 0 && p.hero.element !== 'earth');
  const theirs = run.state.pieces.find((p) => p.side === 1 && p.hero.element !== 'earth');
  if (mine === undefined || theirs === undefined) throw new Error('pieces');
  Object.assign(mine, { x: 0, y: 0, hp: 50 });
  Object.assign(theirs, { x: 8, y: 8, hp: 50 });
  run.state.pieces = [mine, theirs];
  await playToEnd(page, run, 'quiet', await resume(page, run));
  expect(run.state.endedBy).toBe('cap');
  await checkEndCard(page, 'Game over. Draw. Round limit: both teams have 50 health in total.', 'end-cap-draw');
  await menuFromCard(page);
  expect(errors).toEqual([]);
});
