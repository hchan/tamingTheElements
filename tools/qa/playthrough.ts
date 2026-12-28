/**
 * QA playthrough: drives real Arcade fights through the dev/test `window.__TTE__` hooks and screenshots the beats a
 * manual-stepped or live QA run cannot reach: a super cut-in, a match end (results) and a 2v2 tag swap, at 1280x720
 * (desktop only; edit SIZES for others). Headless only. Output: .scratch/qa/<beat>-<w>x<h>.png.
 * Usage (E2E_PORT 7900-7999 for QA; one browser slot per checkout):
 *   E2E_PORT=7946 corepack pnpm exec tsx tools/ci/browser-slot.ts -- corepack pnpm exec tsx tools/qa/playthrough.ts
 * QA_BASE_URL reuses a running test-mode server instead of starting one. Exit 1 if a beat is not reached.
 * It builds with `--mode test` (tools/ci/e2e-server.ts), the only build that has `__TTE__`. Page code is strings (no DOM lib).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Page } from '@playwright/test';
import { isCollectedConsoleMessage } from '../../tests/e2e/parity/console-filter';
import { e2ePort } from '../ci/e2e-port';
import { roundsWon, shotPath, superScript, swingScript, tagSwapError, type Size } from './playthrough-pure';

const SUPER = 1 << 13;
const PRIMARY = 16; // Cmd.primary
const INTRO = 91; // round 1 intro ticks (nobody acts before it)
const KO_TO_ROUND_END = 30 + 120 + 60;
const SIZES = [{ width: 1280, height: 720 }]; // desktop only (owner dropped phone and portrait work, 2026-11-18)
const OUT = resolve(process.cwd(), '.scratch/qa');
const ARENA_READY = `window.__TTE__ && window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena && window.__TTE__.arena.viewsReady()`;

const frames = (p: Page): Promise<unknown> => p.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
const step = (p: Page, n: number): Promise<unknown> => p.evaluate(`window.__TTE__.arena.step(${String(n)})`);
const chars = (p: Page, team: number): Promise<{ id: number }[]> =>
  p.evaluate<{ id: number }[]>(`window.__TTE__.arena.characters().filter((c) => c.team === ${String(team)})`);

async function waitUrl(url: string, server: ChildProcess | undefined): Promise<void> {
  for (let i = 0; i < 480; i++) {
    if (server && server.exitCode !== null) throw new Error(`preview server exited (${String(server.exitCode)})`);
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no server at ${url}`);
}

async function openFight(page: Page, size: Size, base: string, team: 1 | 2, race = 'sindarosa'): Promise<void> {
  await page.setViewportSize(size);
  await page.goto(`${base}/?manual=1&seed=7&ff=arcade#arcade`);
  if (team === 2) {
    await page.getByLabel('Team').selectOption('2');
    await page.getByLabel('Your partner (2v2)').selectOption('pax');
  }
  await page.getByLabel('Your race').selectOption(race);
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await page.waitForFunction(ARENA_READY);
  await step(page, INTRO);
}

/** Places the fighters apart, fills the player's bar, presses the super and (when `ko`) leaves the foe at 1 HP so it dies. */
async function superOn(page: Page, ko: boolean, ticks: number): Promise<void> {
  const [me] = await chars(page, 0);
  const [foe] = await chars(page, 1);
  if (!me || !foe) throw new Error('both fighters must be in the arena');
  await page.evaluate(superScript(me.id, foe.id, ko, SUPER, ticks));
}

/** Forces super KOs (retrying, as a super pressed in recovery is ignored) until the player has `wins` round wins or the results are up. */
async function winRound(page: Page, wins: number): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await superOn(page, true, 90 + KO_TO_ROUND_END);
    if (await page.locator('#arcadeResults').isVisible()) return;
    const r = await page.evaluate<{ won: number[] } | undefined>(`window.__TTE__.arena.rounds()`);
    if (roundsWon(r, wins)) return;
    await step(page, 60);
  }
  throw new Error(`round ${String(wins)} not won`);
}

async function run(page: Page, base: string): Promise<string[]> {
  const shots: string[] = [];
  const shot = async (name: string, size: Size): Promise<void> => {
    const path = shotPath(OUT, name, size);
    await page.screenshot({ path });
    shots.push(path);
  };
  for (const size of SIZES) {
    // 1) Super cut-in, then the match end (two rounds won by forced super KOs) in a 1v1.
    await openFight(page, size, base, 1);
    await superOn(page, false, 5);
    await page.waitForFunction(`window.__TTE__.arena.superFx().then((f) => !!f)`, undefined, { timeout: 15_000 });
    await frames(page);
    await shot('super-cutin', size);
    await step(page, 120); // let the player's super recovery end
    await winRound(page, 1);
    await step(page, 71); // round 2's intro
    await winRound(page, 2);
    await page.locator('#arcadeResults').waitFor({ timeout: 15_000 });
    await frames(page);
    await shot('match-end', size);
    // 2) Tag swap in a 2v2 (the 3 key is the tag; live ticks let the keyboard agent act).
    await openFight(page, size, base, 2);
    await page.keyboard.down('Digit3');
    await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
    await page.keyboard.up('Digit3');
    await frames(page);
    const tag = await page.evaluate<{ call: string } | undefined>(`window.__TTE__.arena.tag()`);
    const tagErr = tagSwapError(tag, size);
    if (tagErr) throw new Error(tagErr);
    await shot('tag-swap', size);
    // 3) The Tag slot after a melee swing: the hero is frozen in cast recovery, and the slot must stay enabled (no STUN word).
    await openFight(page, size, base, 2, 'curomo');
    const [mine] = await chars(page, 0);
    const [foe] = await chars(page, 1);
    if (!mine || !foe) throw new Error('both fighters must be in the arena');
    await page.evaluate(swingScript(mine.id, foe.id, PRIMARY));
    await frames(page);
    await shot('tag-slot-recovery', size);
  }
  return shots;
}

export const USAGE = `Usage: tsx tools/qa/playthrough.ts [-h|--help]
Drives real Arcade fights headlessly and screenshots beats to .scratch/qa/. Takes no other arguments (QA_BASE_URL and E2E_PORT are env).`;

export type Parsed = { kind: 'run' } | { kind: 'help' } | { kind: 'error'; message: string };

/** Pure argv check (argv excludes node and the script). Only -h/--help exist; anything else is an error. */
export function parseArgs(argv: readonly string[]): Parsed {
  const bad = argv.find((a) => a !== '-h' && a !== '--help');
  if (bad !== undefined) return { kind: 'error', message: bad.startsWith('-') ? `unknown flag: ${bad}` : `unexpected argument: ${bad}` };
  return argv.length > 0 ? { kind: 'help' } : { kind: 'run' };
}

export interface Deps {
  start: () => Promise<void>;
  out: (line: string) => void;
  err: (line: string) => void;
}

/** Validates argv before `deps.start` (server, browser) is ever called. Returns the exit code. */
export async function main(argv: readonly string[], deps: Deps): Promise<number> {
  const parsed = parseArgs(argv);
  if (parsed.kind === 'help') {
    deps.out(USAGE);
    return 0;
  }
  if (parsed.kind === 'error') {
    deps.err(`${parsed.message}\n${USAGE}`);
    return 2;
  }
  try {
    await deps.start();
    return 0;
  } catch (e) {
    deps.err(e instanceof Error ? e.message : String(e));
    return 1;
  }
}

async function playthrough(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  let server: ChildProcess | undefined;
  let base = process.env['QA_BASE_URL'] ?? '';
  if (!base) {
    const port = e2ePort(process.cwd());
    server = spawn('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-server.ts', port], { stdio: ['pipe', 'inherit', 'inherit'] });
    base = `http://localhost:${port}`;
  }
  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    await waitUrl(base, server);
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // A broken view is only logged: the fight goes on without it.
    page.on('console', (m) => { if (isCollectedConsoleMessage(m.type(), m.text())) errors.push(m.text()); });
    for (const s of await run(page, base)) console.log(`shot: ${s}`);
    if (errors.length > 0) throw new Error(`page errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
    server?.kill('SIGTERM');
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  void main(process.argv.slice(2), { start: playthrough, out: console.log, err: console.error }).then((code) => process.exit(code));
}
