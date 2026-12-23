import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitFor } from './support/wait';

// e2e-30min-cheaper-boot-1221 S1: where does one page boot spend its time under SwiftShader? Measurement spec (P2, like
// gpu-layer-cost): boots the menu and the arena demo 3 times each and prints a per-phase table (ms) as BOOT-PROFILE lines and
// test annotations. Uses only browser timing APIs plus the existing __TTE__ hook, no src marks. The only assertion is that
// every phase was observed. Page code is passed as strings (no DOM lib).

const RUNS = 3;

/** Init script: samples the app every 5 ms and records the first time each milestone is seen (performance.now ms). */
const INIT = `(() => {
  const m = (window.__boot = { t: {}, scenes: {} });
  const mark = (k) => { if (!(k in m.t)) m.t[k] = performance.now(); };
  setInterval(() => {
    const tte = window.__TTE__;
    if (tte) {
      mark('tteHook');
      if (tte.scene && !(tte.scene in m.scenes)) m.scenes[tte.scene] = performance.now();
      if (tte.ready) mark('tteReady');
      try { if (tte.arena && tte.arena.viewsReady()) mark('arenaViews'); } catch (e) { /* not yet */ }
    }
    if (document.querySelector('#game canvas')) mark('canvas');
    const menu = document.getElementById('menu');
    if (menu) { mark('menuEl'); if (menu.querySelector('button, a')) mark('menuInteractive'); }
  }, 5);
})()`;

const SNAP = `(() => {
  const nav = performance.getEntriesByType('navigation')[0];
  const paint = Object.fromEntries(performance.getEntriesByType('paint').map((p) => [p.name, p.startTime]));
  const res = performance.getEntriesByType('resource').map((r) => ({ n: r.name, i: r.initiatorType, s: r.startTime, e: r.responseEnd, b: r.transferSize || r.encodedBodySize || 0 }));
  return { nav: { respEnd: nav.responseEnd, dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd }, paint, res, boot: window.__boot };
})()`;

interface Res { n: string; i: string; s: number; e: number; b: number }
interface Snap { nav: { respEnd: number; dcl: number; load: number }; paint: Record<string, number>; res: Res[]; boot: { t: Record<string, number>; scenes: Record<string, number> } }
type Row = Record<string, number>;

/** Pack of an asset URL: the first two path segments under /assets/, e.g. img/hud, audio, snd. */
function packOf(url: string): string {
  const p = new URL(url).pathname;
  const i = p.indexOf('/assets/');
  if (i < 0) return 'other';
  const parts = p.slice(i + 8).split('/');
  return parts.length > 2 ? `${parts[0] ?? ''}/${parts[1] ?? ''}` : (parts[0] ?? 'other');
}

function summarise(s: Snap, readyKey: string): Row {
  const row: Row = {};
  const scripts = s.res.filter((r) => r.i === 'script' || /\.js(\?|$)/.test(r.n));
  const assets = s.res.filter((r) => r.n.includes('/assets/') && r.i !== 'script' && !/\.js(\?|$)/.test(r.n));
  const firstAsset = Math.min(...assets.map((r) => r.s), Infinity);
  const lastScript = Math.max(...scripts.map((r) => r.e), 0);
  row['nav.responseEnd'] = s.nav.respEnd;
  row['nav.domContentLoaded'] = s.nav.dcl;
  row['scripts.fetchEnd'] = lastScript;
  row['scripts.count'] = scripts.length;
  row['firstPaint'] = s.paint['first-contentful-paint'] ?? s.paint['first-paint'] ?? 0;
  row['firstAssetRequest'] = Number.isFinite(firstAsset) ? firstAsset : 0;
  row['phaserBoot(scriptsEnd->firstAsset)'] = Number.isFinite(firstAsset) ? firstAsset - lastScript : 0;
  const t = s.boot.t;
  for (const [k, v] of Object.entries(s.boot.scenes)) row[`scene.${k}`] = v;
  for (const [k, v] of Object.entries(t)) row[`mark.${k}`] = v;
  row['ready'] = t[readyKey] ?? 0;
  const packs = new Map<string, { n: number; s: number; e: number; b: number }>();
  for (const r of assets) {
    const k = packOf(r.n);
    const p = packs.get(k) ?? { n: 0, s: Infinity, e: 0, b: 0 };
    p.n += 1;
    p.s = Math.min(p.s, r.s);
    p.e = Math.max(p.e, r.e);
    p.b += r.b;
    packs.set(k, p);
  }
  for (const [k, p] of packs) {
    row[`pack.${k}.n`] = p.n;
    row[`pack.${k}.start`] = p.s;
    row[`pack.${k}.end`] = p.e;
    row[`pack.${k}.kb`] = p.b / 1024;
  }
  return row;
}

async function boot(page: Page, url: string, ready: string, readyKey: string): Promise<Row> {
  await page.addInitScript(INIT);
  await page.goto(url);
  await waitFor(page, `boot ready (${readyKey})`, ready);
  const s = await page.evaluate<Snap>(SNAP);
  return summarise(s, readyKey);
}

function report(label: string, rows: Row[]): void {
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))].sort();
  const lines = keys.map((k) => {
    const f = (v: number | undefined): string => (v === undefined ? '-' : v.toFixed(0)).padStart(7);
    return `${k.padEnd(44)} ${rows.map((r) => f(r[k])).join(' ')}`;
  });
  const text = lines.join('\n');
  console.log(`BOOT-PROFILE ${label} (ms since navigation start, ${String(rows.length)} boots)\n${text}`);
  test.info().annotations.push({ type: `boot-profile ${label}`, description: text });
}

test('boot profile: menu and arena demo, 3 boots each', async ({ browser }) => {
  test.setTimeout(180_000);
  const menu: Row[] = [];
  const arena: Row[] = [];
  const baseURL = test.info().project.use.baseURL;
  for (let i = 0; i < RUNS; i++) {
    const ctx = await browser.newContext({ baseURL });
    const page = await ctx.newPage();
    const errors = collectErrors(page);
    menu.push(await boot(page, '/', `!!document.querySelector('#menu button, #menu a')`, 'menuInteractive'));
    expect(errors).toEqual([]);
    await ctx.close();
  }
  for (let i = 0; i < RUNS; i++) {
    const ctx = await browser.newContext({ baseURL });
    const page = await ctx.newPage();
    const errors = collectErrors(page);
    arena.push(
      await boot(page, '/?ff=arenaDemo&manual=1&seed=7', `window.__TTE__ && window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena && window.__TTE__.arena.viewsReady()`, 'arenaViews'),
    );
    expect(errors).toEqual([]);
    await ctx.close();
  }
  report('menu', menu);
  report('arena', arena);
  expect(menu.every((r) => (r['ready'] ?? 0) > 0)).toBe(true);
  expect(arena.every((r) => (r['ready'] ?? 0) > 0)).toBe(true);
});
