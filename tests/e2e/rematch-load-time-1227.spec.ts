import { expect, test, type Page } from '@playwright/test';
import { framesN, waitForArena } from './support/wait';

// TEMPORARY measurement (rematch-load-time-1227): where the time goes between the button and the first playable frame.
// Long gate, no tag: eight fights with the production asset list. Removed in a later commit.

const PROBE = `(() => {
  const P = { on: false };
  window.__P = P;
  const now = () => performance.now();
  const add = (k, ms, t) => { if (!P.on) return; const s = P[k] || (P[k] = { n: 0, ms: 0, first: t, last: 0 }); s.n++; s.ms += ms; s.last = now(); };
  const wrap = (proto, name, key) => { if (!proto) return; const f = proto[name]; if (!f) return; proto[name] = function (...a) { const t = now(); try { return f.apply(this, a); } finally { add(key, now() - t, t); } }; };
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!C) continue;
    wrap(C.prototype, 'texImage2D', 'upload'); wrap(C.prototype, 'generateMipmap', 'upload');
    for (const n of ['compileShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter']) wrap(C.prototype, n, 'shader');
  }
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...a) { const t = now(); const c = gc.call(this, type, ...a); if (/webgl/.test(type) && this.closest && this.closest('#game')) add('context', now() - t, t); return c; };
  const B = window.BaseAudioContext || window.AudioContext;
  if (B) { const dec = B.prototype.decodeAudioData; B.prototype.decodeAudioData = function (...a) { const t = now(); const p = dec.apply(this, a); if (p && p.then) p.then(() => add('audio', 0, t), () => {}); else add('audio', 0, t); return p; }; }
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (P.on && e.startTime >= P.click) { P.long = (P.long || 0) + e.duration; if (e.duration > 150) (P.tasks = P.tasks || []).push([Math.round(e.startTime - P.click), Math.round(e.duration)]); } }).observe({ type: 'longtask', buffered: false });
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button');
    if (!b || !(b.id === 'arcadeRematch' || /Fight!/.test(b.textContent))) return;
    for (const k of Object.keys(P)) delete P[k];
    P.on = true; P.click = now(); P.frames = 0; P.gap = 0; performance.clearResourceTimings(); performance.setResourceTimingBufferSize(2000);
    let prev = P.click;
    const tick = () => {
      const t = now(); P.frames++; P.gap = Math.max(P.gap, t - prev); prev = t;
      if (!P.canvas && document.querySelector('#game canvas')) P.canvas = t;
      const T = window.__TTE__;
      if (P.canvas && !P.arena && T && T.scene === 'Arena' && T.arena) P.arena = t;
      if (P.arena && !P.ready && T.arena && T.arena.viewsReady()) { P.ready = t; requestAnimationFrame(() => requestAnimationFrame(() => { P.shown = now(); P.on = false; })); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, true);
})()`;

const REPORT = `(() => { const P = window.__P; const r = performance.getEntriesByType('resource').filter((e) => e.startTime >= P.click && e.startTime <= P.shown);
  const art = r.filter((e) => /\\.(png|webp|ogg|jpg)(\\?|$)/.test(e.name)); const js = r.filter((e) => /\\.js(\\?|$)/.test(e.name));
  const rel = (t) => (t === undefined ? -1 : Math.round(t - P.click));
  const end = (l) => (l.length ? rel(Math.max(...l.map((e) => e.responseEnd))) : -1);
  const s = (k) => (P[k] ? { n: P[k].n, ms: Math.round(P[k].ms), from: rel(P[k].first), to: rel(P[k].last) } : null);
  return { canvas: rel(P.canvas), fetchEnd: end(art), arena: rel(P.arena), ready: rel(P.ready), shown: rel(P.shown), frames: P.frames, maxGap: Math.round(P.gap), longTasks: Math.round(P.long || 0),
    tasks: P.tasks || [], full: art.filter((e) => e.transferSize > e.encodedBodySize * 0.9).length, revalidated: art.filter((e) => e.transferSize > 0 && e.transferSize < 1000).length, biggest: art.slice().sort((a, b) => b.encodedBodySize - a.encodedBodySize).slice(0, 8).map((e) => [e.name.split('/assets/')[1], Math.round(e.encodedBodySize / 1024), Math.round(e.duration)]), jsFiles: js.length, jsEnd: end(js), artFiles: art.length, artWireKB: Math.round(art.reduce((a, e) => a + e.transferSize, 0) / 1024), artKB: Math.round(art.reduce((a, e) => a + e.encodedBodySize, 0) / 1024),
    context: s('context'), upload: s('upload'), shader: s('shader'), audio: s('audio') }; })()`;

async function measure(page: Page, label: string, click: () => Promise<void>): Promise<void> {
  const t0 = Date.now();
  await click();
  const clicked = Date.now() - t0;
  await waitForArena(page);
  const seen = Date.now() - t0;
  await page.waitForFunction('window.__P.shown !== undefined');
  const r = await page.evaluate<Record<string, unknown>>(REPORT);
  console.log(`RLT ${label} ${JSON.stringify({ testClickMs: clicked, testSawMs: seen, ...r })}`);
}

/** Frames painted in one second on the results page, just before the button is pressed. */
const FPS = `new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 1000 ? requestAnimationFrame(f) : r(Math.round(n * 1000 / (performance.now() - t0))); }; requestAnimationFrame(f); })`;

async function finish(page: Page, waitMs: number): Promise<void> {
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setRoundsWon(1, 0); for (const c of a.characters()) if (c.team === 1) a.setHp(c.id, 0); a.step(600); })()`);
  await expect(page.locator('#arcadeResults')).toBeVisible({ timeout: 30_000 });
  await page.evaluate('window.__TTE__.settled()');
  await framesN(page, 10);
  if (waitMs > 0) await page.evaluate(`new Promise((r) => setTimeout(r, ${String(waitMs)}))`);
  console.log(`RLT resultsFps ${String(await page.evaluate<number>(FPS))}`);
}

for (const [name, waitMs] of [['quick', 0], ['patient', 8000]] as const) {
  test(`time from Rematch to the first playable frame, ${name} on the results page`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.addInitScript(PROBE);
    await page.goto('/?seed=7&ff=arcade,allpacks,audio#arcade');
    await measure(page, `${name}.first`, () => page.getByRole('button', { name: 'Fight!' }).click());
    console.log(`RLT renderer ${await page.evaluate<string>(`(() => { const g = document.createElement('canvas').getContext('webgl2'); const x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '?'; })()`)}`);
    for (let i = 1; i <= 3; i++) {
      await finish(page, waitMs);
      await measure(page, `${name}.rematch${String(i)}`, () => page.locator('#arcadeRematch').click());
    }
  });
}
