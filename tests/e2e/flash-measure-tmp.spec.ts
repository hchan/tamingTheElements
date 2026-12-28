import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// TEMPORARY measurement (idea calm-fight-options-1227): removed in a later commit.
// Page-side code is passed as strings because tsconfig.node has no DOM lib.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/flash';

const KIT = `(() => {
  const realRaf = window.requestAnimationFrame.bind(window);
  const realCancel = window.cancelAnimationFrame.bind(window);
  const realPerf = performance.now.bind(performance);
  const realDate = Date.now.bind(Date);
  let virt = false, vnow = 0, base = 0, next = 1000000;
  const q = new Map();
  window.requestAnimationFrame = (cb) => { if (!virt) return realRaf(cb); q.set(++next, cb); return next; };
  window.cancelAnimationFrame = (i) => { if (!q.delete(i)) realCancel(i); };
  performance.now = () => virt ? vnow : realPerf();
  Date.now = () => virt ? base + Math.round(vnow) : realDate();

  const W = 192, H = 108, N = W * H, KEEP = 3;
  const lin = new Float32Array(256);
  for (let v = 0; v < 256; v++) { const s = v / 255; lin[v] = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }
  const chan = () => ({ lo: new Float32Array(N), hi: new Float32Array(N), dir: new Int8Array(N), at: new Int32Array(N).fill(-1000), satLo: new Uint8Array(N), satHi: new Uint8Array(N) });
  let lum = chan(), red = chan(), frameNo = 0;
  function step(c, i, v, sat, thr, isRed) {
    if (frameNo === 0) { c.lo[i] = c.hi[i] = v; c.satLo[i] = c.satHi[i] = sat; return; }
    const d = c.dir[i];
    if (d >= 0 && v > c.hi[i]) { c.hi[i] = v; c.satHi[i] = sat; }
    if (d <= 0 && v < c.lo[i]) { c.lo[i] = v; c.satLo[i] = sat; }
    if (d !== 1 && v - c.lo[i] >= thr && (isRed ? (sat || c.satLo[i]) : c.lo[i] < 0.8)) { c.dir[i] = 1; c.at[i] = frameNo; c.hi[i] = v; c.satHi[i] = sat; }
    else if (d !== -1 && c.hi[i] - v >= thr && (isRed ? (sat || c.satHi[i]) : v < 0.8)) { c.dir[i] = -1; c.at[i] = frameNo; c.lo[i] = v; c.satLo[i] = sat; }
  }

  const small = document.createElement('canvas'); small.width = W; small.height = H;
  const sctx = small.getContext('2d', { willReadFrequently: true });
  let thumbs = [], marks = [], rows = [], stills = {};
  const game = () => document.querySelector('#game canvas');

  function inject(spec, i) {
    const cv = game();
    const gl = cv.getContext('webgl2') || cv.getContext('webgl');
    const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING), clear = gl.getParameter(gl.COLOR_CLEAR_VALUE), sc = gl.isEnabled(gl.SCISSOR_TEST), box = gl.getParameter(gl.SCISSOR_BOX), mask = gl.getParameter(gl.COLOR_WRITEMASK);
    const c = Math.floor(i / spec.half) % 2 ? spec.a : spec.b;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true);
    gl.scissor(0, 0, Math.round(cv.width * spec.area), cv.height);
    gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.clearColor(clear[0], clear[1], clear[2], clear[3]);
    gl.scissor(box[0], box[1], box[2], box[3]); if (!sc) gl.disable(gl.SCISSOR_TEST);
    gl.colorMask(mask[0], mask[1], mask[2], mask[3]);
  }

  function analyse() {
    sctx.drawImage(game(), 0, 0, W, H);
    const d = sctx.getImageData(0, 0, W, H).data;
    let mean = 0;
    for (let i = 0, p = 0; i < N; i++, p += 4) {
      const r = lin[d[p]], g = lin[d[p + 1]], b = lin[d[p + 2]];
      const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      mean += L;
      const sum = r + g + b;
      step(lum, i, L, 0, 0.1, false);
      step(red, i, Math.max(0, r - g - b) * 320, sum > 0.01 && r / sum >= 0.8 ? 1 : 0, 20, true);
    }
    const share = (c, dir) => { let n = 0; for (let i = 0; i < N; i++) if (c.dir[i] === dir && c.at[i] > frameNo - KEEP) n++; return Math.round(n / N * 1000) / 1000; };
    const out = [share(lum, 1), share(lum, -1), share(red, 1), share(red, -1), Math.round(mean / N * 1000) / 1000];
    frameNo++;
    return out;
  }

  async function probe() {
    const a = window.__TTE__.arena;
    const fx = a.fx(), hit = a.hitFx(), shock = await a.shockFx(), cam = await a.camera(), hz = await a.hazard();
    return {
      shaking: a.shaking() ? 1 : 0,
      shake: Math.abs(hit.shakeX) + Math.abs(hit.shakeY),
      streaks: hit.streaks,
      zoom: Math.round(cam.camZoom * 1000) / 1000,
      particles: a.stageAmbient().particles,
      wash: shock ? shock.wash : 0,
      split: shock ? shock.split : 0,
      rings: shock ? shock.rings : 0,
      pops: shock ? shock.pops : 0,
      bodyWash: Math.max(0, ...fx.tints.map((t) => t.wash)),
      banner: fx.banner,
      hazard: hz && hz[0] ? hz[0].kind + ':' + hz[0].phase : '',
    };
  }

  window.__fx = {
    async start() {
      window.__TTE__.arena.ageFx(true);
      vnow = realPerf(); base = realDate() - Math.round(vnow); virt = true;
      for (let i = 0; i < 500 && q.size === 0; i++) await new Promise((r) => setTimeout(r, 10));
      if (q.size === 0) throw new Error('the game loop never asked for a virtual frame');
    },
    /** n ticks, one drawn frame every two ticks (40 ms). first: the commands of the first tick, rest: of the others (undefined = the AI plays that side). */
    async run(label, n, first, rest, opts) {
      const o = opts || {};
      marks.push([rows.length, label]);
      const a = window.__TTE__.arena;
      for (let i = 0; i < n; i += 2) {
        if (o.heal && i % 40 === 0) for (const c of a.characters()) a.setHp(c.id, c.maxHp);
        a.step(1, i === 0 ? first : rest);
        a.step(1, rest);
        vnow += 40;
        const cbs = [...q.values()]; q.clear();
        for (const cb of cbs) cb(vnow);
        if (o.inject) inject(o.inject, i / 2);
        const m = analyse();
        if (o.stills && o.stills.some((s) => s === i || s === i + 1)) stills[label + '-' + i] = game().toDataURL('image/jpeg', 0.8);
        if (rows.length % 20 === 0) { const k = document.createElement('canvas'); k.width = 320; k.height = 180; const x = k.getContext('2d'); x.drawImage(game(), 0, 0, 320, 180); x.fillStyle = '#000'; x.fillRect(0, 0, 150, 16); x.fillStyle = '#fff'; x.font = '12px sans-serif'; x.fillText(rows.length + ' ' + label, 3, 12); thumbs.push(k); }
        rows.push({ m, p: await probe() });
        await new Promise((r) => setTimeout(r, 0));
      }
    },
    report() {
      const cols = 5, sheet = document.createElement('canvas');
      sheet.width = cols * 320; sheet.height = Math.max(1, Math.ceil(thumbs.length / cols)) * 180;
      const x = sheet.getContext('2d');
      thumbs.forEach((t, i) => x.drawImage(t, (i % cols) * 320, Math.floor(i / cols) * 180));
      return { rows, marks, stills, sheet: sheet.toDataURL('image/png') };
    },
  };
})()`;

interface Probe { shaking: number; shake: number; streaks: number; zoom: number; particles: number; wash: number; split: number; rings: number; pops: number; bodyWash: number; banner: string; hazard: string }
interface Report { rows: { m: number[]; p: Probe }[]; marks: [number, string][]; stills: Record<string, string>; sheet: string }

/** Large-area opposing transitions over `thr` of the picture; flashes = pairs; the worst one-second window (25 drawn frames = 50 ticks). */
function flashes(rows: Report['rows'], upCol: number, thr: number): { worst: number; at: number; total: number; transitions: number[] } {
  const t: number[] = [];
  let last = 0;
  rows.forEach((r, i) => {
    const u = r.m[upCol] ?? 0;
    const d = r.m[upCol + 1] ?? 0;
    const dir = u > thr && u >= d && last !== 1 ? 1 : d > thr && last !== -1 ? -1 : u > thr && last !== 1 ? 1 : 0;
    if (dir !== 0) { t.push(i); last = dir; }
  });
  let worst = 0;
  let at = -1;
  for (const s of t) {
    const n = Math.floor(t.filter((x) => x >= s && x < s + 25).length / 2);
    if (n > worst) { worst = n; at = s; }
  }
  return { worst, at, total: Math.floor(t.length / 2), transitions: t.slice(0, 60) };
}

function save(name: string, url: string): void {
  writeFileSync(`${DIR}/${name}`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
}

async function finish(page: Page, name: string): Promise<{ rows: Report['rows']; summary: Record<string, unknown> }> {
  const r = await page.evaluate<Report>('window.__fx.report()');
  mkdirSync(DIR, { recursive: true });
  save(`${name}-sheet.png`, r.sheet);
  for (const [k, v] of Object.entries(r.stills)) save(`${name}-${k}.jpg`, v);
  const max = (f: (x: Report['rows'][number]) => number, rows = r.rows): number => rows.reduce((a, x) => Math.max(a, f(x)), 0);
  const count = (f: (p: Probe) => boolean): number => r.rows.filter((x) => f(x.p)).length;
  const phases = r.marks.map(([from, label], i) => {
    const rows = r.rows.slice(from, r.marks[i + 1]?.[0] ?? r.rows.length);
    return `${String(from)} ${label}: up ${String(max((x) => x.m[0] ?? 0, rows))} down ${String(max((x) => x.m[1] ?? 0, rows))} red ${String(max((x) => Math.max(x.m[2] ?? 0, x.m[3] ?? 0), rows))}`;
  });
  const zooms = r.rows.map((x) => x.p.zoom);
  const summary = {
    name,
    frames: r.rows.length,
    lum25: flashes(r.rows, 0, 0.25),
    lum10: flashes(r.rows, 0, 0.1),
    red25: flashes(r.rows, 2, 0.25),
    red05: flashes(r.rows, 2, 0.05),
    maxArea: [max((x) => x.m[0] ?? 0), max((x) => x.m[1] ?? 0)],
    maxRedArea: [max((x) => x.m[2] ?? 0), max((x) => x.m[3] ?? 0)],
    shakingFrames: count((p) => p.shaking === 1),
    maxShakePx: max((x) => x.p.shake),
    zoom: [Math.min(...zooms), Math.max(...zooms)],
    maxParticles: max((x) => x.p.particles),
    maxKoWash: max((x) => x.p.wash),
    maxSplit: max((x) => x.p.split),
    maxRings: max((x) => x.p.rings),
    maxStreaks: max((x) => x.p.streaks),
    maxPops: max((x) => x.p.pops),
    maxBodyWash: max((x) => x.p.bodyWash),
    banners: [...new Set(r.rows.map((x) => x.p.banner).filter(Boolean))],
    hazards: [...new Set(r.rows.map((x) => x.p.hazard).filter(Boolean))],
    phases,
  };
  console.log(`FLASH ${JSON.stringify(summary)}`);
  writeFileSync(`${DIR}/${name}.json`, JSON.stringify({ summary, marks: r.marks, rows: r.rows }));
  return { rows: r.rows, summary };
}

const SUPER = 1 << 13;
const WEATHER = 1 << 14;
const ASSIST = 1 << 17;
const AI = '[undefined, undefined]';

const run = (page: Page, label: string, n: number, first: string, rest = AI, opts = '{ heal: true }'): Promise<void> =>
  page.evaluate(`window.__fx.run(${JSON.stringify(label)}, ${String(n)}, ${first}, ${rest}, ${opts})`);
const arena = (page: Page, js: string): Promise<unknown> => page.evaluate(`(() => { const a = window.__TTE__.arena; ${js} })()`);

/** The busiest stretch of a team fight, kept short so one run holds the PC lane for a few minutes only. */
async function fight(page: Page, name: string): Promise<void> {
  const full = `a.setMeter(0, 1000); a.setMeter(1, 1000);`;
  const call = `a.setWeatherCharge(0, 1000); a.setWeatherCharge(1, 1000);`;
  await run(page, 'intro', 40, '[0, 0]', '[0, 0]', '{ stills: [30] }');
  await arena(page, call);
  await run(page, 'weather-call', 80, `[${String(WEATHER)}, undefined]`, AI, '{ heal: true, stills: [40] }');
  for (let i = 0; i < 2; i++) {
    await arena(page, full);
    await run(page, `super-${String(i)}`, 90, i % 2 ? `[undefined, ${String(SUPER)}]` : `[${String(SUPER)}, undefined]`, AI, '{ heal: true, stills: [4, 10, 30, 60] }');
    await run(page, `assist-${String(i)}`, 60, `[${String(ASSIST)}, ${String(ASSIST)}]`, AI, '{ heal: true, stills: [4, 12, 40] }');
  }
  await arena(page, full);
  await run(page, 'double-super', 100, `[${String(SUPER)}, ${String(SUPER)}]`, AI, '{ heal: true, stills: [4, 20, 50] }');
  await run(page, 'hazards', 200, AI, AI, '{ heal: true, stills: [60, 160] }');
  await run(page, 'ko-wait', 40, '[0, 0]', '[0, 0]', '{ heal: true }');
  await arena(page, 'a.setRoundsWon(1, 0);');
  for (let i = 0; i < 12; i++) {
    await arena(page, `${full} const [me, ...rest] = a.characters(); const foe = rest.find((c) => c.team !== me.team); if (foe) { a.place(me.id, 700, 380, 0); a.place(foe.id, 820, 380, 4); for (const c of a.characters()) if (c.team !== me.team) a.setHp(c.id, 1); }`);
    await run(page, `ko-${String(i)}`, 24, `[${String(i % 2 ? 16 : SUPER)}, 0]`, '[0, 0]', '{ stills: [4, 12] }');
    const alive = (await arena(page, `const cs = a.characters(); return cs.some((c) => c.team !== cs[0].team && c.hp > 0);`)) as boolean;
    if (!alive) break;
  }
  await run(page, 'ko-after', 160, '[0, 0]', '[0, 0]', '{ stills: [2, 10, 40, 120] }');
  await finish(page, name);
}

type Mode = 'normal' | 'os-reduce' | 'setting-reduce';

async function enter(page: Page, mode: Mode, team: boolean): Promise<void> {
  await page.emulateMedia({ reducedMotion: mode === 'os-reduce' ? 'reduce' : 'no-preference' });
  await page.addInitScript(KIT);
  const base = '/?manual=1&seed=7&ff=arcade';
  if (mode === 'setting-reduce') {
    await page.goto(`${base}#settings`);
    await page.getByLabel('Reduce motion').check();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await waitFor(page, 'main menu mounted', `window.__TTE__.state().mountedRoute === '#main'`);
    await page.evaluate(`window.location.hash = '#arcade'`);
  } else {
    await page.goto(`${base}#arcade`);
  }
  if (team) {
    await page.getByLabel('Team').selectOption('2');
    await page.getByLabel('Your race').selectOption('rokcore');
    await page.getByLabel('Your partner (2v2)').selectOption('curomo');
    await page.getByLabel('AI race').selectOption('fiara');
  } else {
    await page.getByLabel('Your race').selectOption('fiara');
    await page.getByLabel('AI race').selectOption('pax');
  }
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  expect(await page.evaluate<string>('document.documentElement.dataset.reduceMotion')).toBe(String(mode !== 'normal'));
  await page.evaluate('window.__fx.start()');
}

test('flash-tmp: the detector catches injected flashes', async ({ page }) => {
  test.setTimeout(900_000);
  await enter(page, 'normal', false);
  await run(page, 'clean', 60, '[0, 0]', '[0, 0]');
  const inj = (area: number, a: string, b: string): string => `{ inject: { half: 2, area: ${String(area)}, a: ${a}, b: ${b} }, stills: [0, 4] }`;
  await run(page, 'inject-30', 60, '[0, 0]', '[0, 0]', inj(0.3, '[1,1,1]', '[0,0,0]'));
  await run(page, 'gap-a', 40, '[0, 0]', '[0, 0]');
  await run(page, 'inject-20', 60, '[0, 0]', '[0, 0]', inj(0.2, '[1,1,1]', '[0,0,0]'));
  await run(page, 'gap-b', 40, '[0, 0]', '[0, 0]');
  await run(page, 'inject-red', 60, '[0, 0]', '[0, 0]', inj(0.6, '[1,0,0]', '[0,0,0]'));
  const { rows } = await finish(page, 'proof');
  const part = (from: number): Report['rows'] => rows.slice(from, from + 30);
  const got = { clean: flashes(part(0), 0, 0.25).worst, i30: flashes(part(30), 0, 0.25).worst, i20: flashes(part(80), 0, 0.25).worst, red: flashes(part(130), 2, 0.25).worst };
  console.log(`FLASH proof ${JSON.stringify(got)}`);
  expect.soft(got.i30, '30% of the picture at 6 Hz').toBeGreaterThan(3);
  expect.soft(got.i20, '20% of the picture stays under the area rule').toBeLessThanOrEqual(3);
  expect.soft(got.red, 'saturated red at 6 Hz').toBeGreaterThan(3);
});

test('flash-tmp: busy team fight 2v2-setting-reduce ko wash live', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('/?manual=1&seed=7&ff=arcade#arcade');
  await page.getByLabel('Your race').selectOption('fiara');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  const seen = await page.evaluate<string>(`(async () => {
    const a = window.__TTE__.arena; a.ageFx(true);
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (let i = 0; i < 100; i++) a.step(1, [0, 0]);
    await frame();
    a.setMeter(0, 1000);
    const [me, foe] = a.characters(); a.place(me.id, 700, 380, 0); a.place(foe.id, 820, 380, 4); a.setHp(foe.id, 1);
    const out = [];
    for (let i = 0; i < 200; i++) {
      a.step(1, i === 0 ? [${String(SUPER)}, 0] : [0, 0]);
      await frame();
      const s = await a.shockFx(), cam = await a.camera();
      const hp = a.characters().find((c) => c.id === foe.id)?.hp ?? -1;
      if (s && (s.washAge >= 0 || s.rings > 0 || cam.camZoom > 1.001)) out.push([i, hp, Math.round(s.washAge), Math.round(s.wash * 100) / 100, s.rings, Math.round(cam.camZoom * 1000) / 1000].join('/'));
    }
    return out.join(' ');
  })()`);
  console.log(`FLASH wash-live tick/hp/washAge/wash/rings/zoom ${seen}`);
});

for (const mode of ['setting-reduce'] as const) {
  const name = `2v2-${mode}`;
  test(`flash-tmp: busy team fight ${name}`, async ({ page }) => {
    test.setTimeout(600_000);
    const errors = collectErrors(page);
    await enter(page, mode, true);
    await fight(page, name);
    expect(errors).toEqual([]);
  });
}
