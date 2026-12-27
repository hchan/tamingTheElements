import { loadavg } from 'node:os';
import type { Page } from '@playwright/test';

// Page-side code is passed as strings because tsconfig.node has no DOM lib.
/** Page-side expression: the arena scene is up and its views are ready. */
export const ARENA_READY = `window.__TTE__ && window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena && window.__TTE__.arena.viewsReady()`;

/** The heading of the error page the game puts up when a fight cannot start: the arena never comes up after it. */
export const BATTLE_FAILED_TITLE = 'The battle could not start';

/**
 * `waitForArena`'s predicate: throws while that error page is up (which ends `waitForFunction` at once), else ARENA_READY.
 * For a part that did not load it adds the browser's own message (the page's `data-cause`), which names the file.
 */
const ARENA_WAIT_PREDICATE = `(() => { const h = document.querySelector('[role="alert"] h1');
  if (h && h.textContent === '${BATTLE_FAILED_TITLE}') { const c = h.parentElement?.getAttribute('data-cause'); throw new Error(h.textContent + ': ' + h.nextElementSibling?.textContent + (c ? ' [cause: ' + c.split('\\n')[0] + ']' : '')); }
  return ${ARENA_READY}; })()`;

/** Page-side snapshot of the test hook, as a JSON string (never throws page-side). */
const APP_SNAPSHOT = `(() => { try { const t = window.__TTE__; if (!t) return 'no __TTE__'; const s = typeof t.state === 'function' ? t.state() : {}; return JSON.stringify({ ready: t.ready, scene: t.scene, state: s }); } catch (e) { return 'snapshot failed: ' + String(e); } })()`;

/** Best-effort app state for failure messages: resolves to a string within `ms`, never rejects, never hangs. */
export async function appSnapshot(page: Page, ms = 2_000): Promise<string> {
  try {
    const guard = new Promise<string>((resolve) => {
      setTimeout(() => {
        resolve('snapshot unavailable (page busy or closed)');
      }, ms).unref();
    });
    const snap = page.evaluate<string>(APP_SNAPSHOT).catch((e: unknown) => `snapshot unavailable (${String(e).slice(0, 80)})`);
    return await Promise.race([snap, guard]);
  } catch {
    return 'snapshot unavailable';
  }
}

/** Resolves after two animation frames (page-side), so a step or DOM change has been painted. Shared by the specs; do not inline it. */
export const frames = (page: Page): Promise<unknown> => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');

/** Resolves after `n` animation frames (page-side, at least one). Shared by the specs; do not inline it. */
export const framesN = (page: Page, n: number): Promise<unknown> =>
  page.evaluate(`new Promise((r) => { let n = ${String(n)}; const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); })`);

const firstLine = (e: unknown): string => (e instanceof Error ? (e.message.split('\n')[0] ?? '') : String(e));

export interface WaitOptions {
  /** Omit to keep the configured actionTimeout (30 s), exactly as a bare `page.waitForFunction`. */
  timeout?: number;
}

/**
 * `page.waitForFunction` with a self-explaining failure: names what was awaited, the predicate and the app state at the time.
 * Same predicate and timeout semantics as the bare call, so migrating a wait here never weakens it.
 */
export async function waitFor(page: Page, what: string, predicate: string, opts: WaitOptions = {}): Promise<void> {
  try {
    await page.waitForFunction(predicate, undefined, opts.timeout === undefined ? undefined : { timeout: opts.timeout });
  } catch (cause) {
    const reason = firstLine(cause);
    if (page.isClosed()) {
      throw new Error(`stopped waiting for ${what}: the page is already closed (the test timed out, or the page crashed)\n  cause: ${reason}`, { cause });
    }
    const snap = await appSnapshot(page);
    const after = opts.timeout === undefined ? 'the action timeout' : `${String(opts.timeout)} ms`;
    throw new Error(`timed out after ${after} waiting for ${what}\n  predicate: ${predicate.slice(0, 160)}\n  app: ${snap}\n  cause: ${reason}`, {
      cause,
    });
  }
}

/** What the page reported when the arena wait timed out (any field may be absent when the page was busy or gone). */
export interface ArenaFacts {
  scene?: string;
  hasArena?: boolean;
  viewsReady?: boolean;
  /** `arena.rounds()` was defined (the Arcade round view is mounted); false or absent in Classic, where it is legitimately undefined. */
  roundsDefined?: boolean;
}

/**
 * Pure: the one-line diagnosis appended to the arena timeout. `viewsReady` is `(!arcadeHud || rounds defined) && HUD scene active`,
 * so when it is false and the rounds half is satisfied the HUD scene half is the one that never came up.
 */
export function arenaTimeoutDetail(load1: number, f: ArenaFacts): string {
  const load = `load1=${Number.isFinite(load1) ? load1.toFixed(2) : '?'}`;
  if (f.scene !== 'Arena') return `${load}; scene=${f.scene ?? 'unknown'} (arena scene never became active)`;
  if (f.hasArena !== true) return `${load}; scene=Arena but __TTE__.arena missing`;
  if (f.viewsReady === true) return `${load}; viewsReady=true (became ready after the timeout)`;
  const half = f.roundsDefined === true ? 'HUD scene not active (rounds view is up)' : 'rounds view undefined (Arcade lazy views not mounted, or HUD scene not active in Classic)';
  return `${load}; viewsReady=false: ${half}`;
}

const ARENA_FACTS = `(async () => { try { const t = window.__TTE__; const a = t && t.arena; const r = a ? await a.rounds() : undefined; return JSON.stringify({ scene: t && t.scene, hasArena: !!a, viewsReady: a ? a.viewsReady() : false, roundsDefined: r !== undefined }); } catch (e) { return '{}'; } })()`;

async function arenaFacts(page: Page, ms = 2_000): Promise<ArenaFacts> {
  try {
    const guard = new Promise<string>((resolve) => {
      setTimeout(() => {
        resolve('{}');
      }, ms).unref();
    });
    const raw = await Promise.race([page.evaluate<string>(ARENA_FACTS).catch(() => '{}'), guard]);
    return JSON.parse(raw) as ArenaFacts;
  } catch {
    return {};
  }
}

/**
 * Default arena wait: above the 30 s action timeout, which the PC full lane hit about 1 run in 10 (cutin lavax, roster24-pick kindrel,
 * 2026-12-16: scene build plus hero sheet loads on SwiftShader under load), yet below the 60 s default test timeout so the diagnosis still prints.
 */
export const ARENA_WAIT_MS = 55_000;

/**
 * Waits for the paused arena (scene Arena, views ready). It fails at once, with the game's own words, when the error page is up,
 * and says so when the page is closed; a timeout names the host load and which half of viewsReady was false.
 */
export async function waitForArena(page: Page, opts: WaitOptions = {}): Promise<void> {
  try {
    await waitFor(page, 'arena ready (scene Arena, views ready)', ARENA_WAIT_PREDICATE, { timeout: opts.timeout ?? ARENA_WAIT_MS });
  } catch (cause) {
    if (page.isClosed()) throw cause;
    const reason = cause instanceof Error ? firstLine(cause.cause) : '';
    const at = reason.indexOf(BATTLE_FAILED_TITLE);
    if (at >= 0) throw new Error(`${reason.slice(at)}\n  (the game showed its error page while the test waited for the arena)`, { cause });
    const detail = arenaTimeoutDetail(loadavg()[0] ?? Number.NaN, await arenaFacts(page));
    const msg = cause instanceof Error ? cause.message : String(cause);
    throw new Error(`${msg}\n  arena: ${detail}`, { cause });
  }
}
