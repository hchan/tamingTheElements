import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { framesN, waitForArena } from './support/wait';

// TEMPORARY measurement (ideas/.../long-session-health-1227): twenty short fights in one page. Removed in a later commit.
const FIGHTS = 20;
const SUPER = 1 << 13;
const DIR = process.env['SHOT_DIR'] ?? '.scratch/shots/long-session';
const STOP_STARTING_MS = 500_000;

// Page-side counters. Only ids, counts and WeakRefs are kept, so nothing here holds a finished fight alive.
const INIT = `(() => {
  const s = window.__SOAK__ = { intervals: new Set(), timeouts: new Set(), raf: 0, texMade: 0, texDeleted: 0, ac: [] };
  const si = window.setInterval.bind(window), ci = window.clearInterval.bind(window);
  const st = window.setTimeout.bind(window), ct = window.clearTimeout.bind(window);
  window.setInterval = (f, ms, ...a) => { const id = si(f, ms, ...a); s.intervals.add(id); return id; };
  window.clearInterval = (id) => { s.intervals.delete(id); s.timeouts.delete(id); ci(id); };
  window.setTimeout = (f, ms, ...a) => {
    if (typeof f !== 'function') return st(f, ms, ...a);
    const id = st((...x) => { s.timeouts.delete(id); f(...x); }, ms, ...a); s.timeouts.add(id); return id;
  };
  window.clearTimeout = (id) => { s.timeouts.delete(id); s.intervals.delete(id); ct(id); };
  const raf = window.requestAnimationFrame.bind(window);
  s.rawRaf = raf;
  window.requestAnimationFrame = (f) => { s.raf++; return raf(f); };
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!C) continue;
    const mk = C.prototype.createTexture, del = C.prototype.deleteTexture;
    C.prototype.createTexture = function () { s.texMade++; return mk.call(this); };
    C.prototype.deleteTexture = function (t) { if (t) s.texDeleted++; return del.call(this, t); };
  }
  const AC = window.AudioContext;
  if (AC) window.AudioContext = class extends AC { constructor(...a) { super(...a); s.ac.push(new WeakRef(this)); } };
})();`;

const PROTOS = {
  webgl1: 'WebGLRenderingContext.prototype',
  webgl2: 'WebGL2RenderingContext.prototype',
  audioContexts: 'AudioContext.__proto__.prototype',
  audioNodes: 'AudioNode.prototype',
  audioBuffers: 'AudioBuffer.prototype',
  canvases: 'HTMLCanvasElement.prototype',
  images: 'HTMLImageElement.prototype',
  imageBitmaps: 'ImageBitmap.prototype',
  functions: 'Function.prototype',
  arrays: 'Array.prototype',
} as const;

async function lengthOf(cdp: CDPSession, prototypeObjectId: string): Promise<number> {
  const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId, objectGroup: 'soak' });
  const res = await cdp.send('Runtime.callFunctionOn', { objectId: objects.objectId!, functionDeclaration: 'function () { return this.length; }', returnByValue: true });
  return res.result.value as number;
}

async function countAll(cdp: CDPSession): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const [name, expression] of Object.entries(PROTOS)) {
    const { result } = await cdp.send('Runtime.evaluate', { expression, objectGroup: 'soak' });
    out[name] = result.objectId ? await lengthOf(cdp, result.objectId) : -1;
  }
  await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'soak' });
  return out;
}

/** The Phaser.Game prototype, found once while a fight runs (property names survive the build). */
async function gameProto(cdp: CDPSession): Promise<string> {
  const { result } = await cdp.send('Runtime.evaluate', { expression: 'Object.prototype', objectGroup: 'soak' });
  const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: result.objectId!, objectGroup: 'soak' });
  const found = await cdp.send('Runtime.callFunctionOn', {
    objectId: objects.objectId!,
    functionDeclaration: "function () { const h = Object.prototype.hasOwnProperty; const g = this.find((o) => h.call(o, 'pendingDestroy') && h.call(o, 'textures') && h.call(o, 'loop') && o.textures); return g ? Object.getPrototypeOf(g) : null; }",
    objectGroup: 'keep',
  });
  await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'soak' });
  if (!found.result.objectId) throw new Error('no Phaser game found');
  return found.result.objectId;
}

/** Every Phaser game still in memory: whether it was destroyed, and its textures, sounds and display objects. */
async function games(cdp: CDPSession, proto: string): Promise<unknown> {
  await cdp.send('HeapProfiler.collectGarbage');
  const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: proto, objectGroup: 'soak' });
  const res = await cdp.send('Runtime.callFunctionOn', {
    objectId: objects.objectId!,
    functionDeclaration: `function () { return this.filter((g) => Object.prototype.hasOwnProperty.call(g, 'textures')).map((g) => ({
      running: !!g.isRunning, textures: g.textures && g.textures.list ? Object.keys(g.textures.list).length : 0,
      sounds: g.sound && g.sound.sounds ? g.sound.sounds.length : 0,
      displayObjects: g.scene && g.scene.scenes ? g.scene.scenes.reduce((n, sc) => n + (sc.children ? sc.children.length : 0), 0) : 0,
      tweens: g.scene && g.scene.scenes ? g.scene.scenes.reduce((n, sc) => n + (sc.tweens && sc.tweens.tweens ? sc.tweens.tweens.length : 0), 0) : 0,
    })); }`,
    returnByValue: true,
  });
  await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'soak' });
  return res.result.value;
}

// Heap snapshot grouped by type and name, so what piles up between two fights can be named, with one path that keeps it.
interface Snapshot {
  snapshot: { meta: { node_fields: string[]; node_types: [string[]]; edge_fields: string[]; edge_types: [string[]] } };
  nodes: number[];
  edges: number[];
  strings: string[];
}
interface Heap {
  groups: Map<string, { count: number; size: number }>;
  snap: Snapshot;
  maxId: number;
}

async function takeHeap(cdp: CDPSession): Promise<Heap> {
  const chunks: string[] = [];
  const on = (e: { chunk: string }): void => { chunks.push(e.chunk); };
  cdp.on('HeapProfiler.addHeapSnapshotChunk', on);
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  cdp.off('HeapProfiler.addHeapSnapshotChunk', on);
  const snap = JSON.parse(chunks.join('')) as Snapshot;
  const f = snap.snapshot.meta.node_fields;
  const types = snap.snapshot.meta.node_types[0];
  const groups = new Map<string, { count: number; size: number }>();
  let maxId = 0;
  for (let n = 0; n < snap.nodes.length; n += f.length) {
    const key = groupOf(snap, types, n);
    const g = groups.get(key) ?? { count: 0, size: 0 };
    g.count++;
    g.size += snap.nodes[n + 3]!;
    groups.set(key, g);
    maxId = Math.max(maxId, snap.nodes[n + 2]!);
  }
  return { groups, snap, maxId };
}

function groupOf(snap: Snapshot, types: string[], n: number): string {
  const type = types[snap.nodes[n]!]!;
  if (type.includes('string') || type === 'code' || type === 'array' || type === 'hidden' || type === 'number') return type;
  return `${type} ${snap.strings[snap.nodes[n + 1]!]!.slice(0, 80)}`;
}

/** The groups that grew from `a` to `b`, and for each the shortest strong path from the root to one object made after `a`. */
function diffHeap(a: Heap, b: Heap): unknown {
  const s = b.snap;
  const meta = s.snapshot.meta;
  const nf = meta.node_fields.length;
  const ef = meta.edge_fields.length;
  const first = new Array<number>(s.nodes.length / nf);
  for (let i = 0, e = 0; i < first.length; i++) {
    first[i] = e;
    e += s.nodes[i * nf + 4]! * ef;
  }
  const parent = new Int32Array(first.length).fill(-1);
  const via = new Int32Array(first.length).fill(-1);
  const queue = [0];
  parent[0] = 0;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]!;
    for (let k = 0; k < s.nodes[i * nf + 4]!; k++) {
      const e = first[i]! + k * ef;
      if (meta.edge_types[0][s.edges[e]!] === 'weak') continue;
      const to = s.edges[e + 2]! / nf;
      if (parent[to] !== -1) continue;
      parent[to] = i;
      via[to] = e;
      queue.push(to);
    }
  }
  const types = meta.node_types[0];
  const label = (i: number): string => `${types[s.nodes[i * nf]!]!} ${s.strings[s.nodes[i * nf + 1]!]!.slice(0, 60)}`;
  const pathTo = (i: number): string => {
    const out: string[] = [label(i)];
    for (let c = i, hop = 0; c !== 0 && parent[c] !== -1 && hop < 25; c = parent[c]!, hop++) {
      const e = via[c]!;
      const kind = meta.edge_types[0][s.edges[e]!]!;
      const name = kind === 'element' || kind === 'hidden' ? String(s.edges[e + 1]) : s.strings[s.edges[e + 1]!]!.slice(0, 40);
      out.push(`.${name} of ${label(parent[c]!)}`);
    }
    return out.join(' <- ');
  };
  const rows = [...b.groups].map(([key, g]) => ({ key, count: g.count - (a.groups.get(key)?.count ?? 0), size: g.size - (a.groups.get(key)?.size ?? 0) }));
  const pick = new Set([
    ...[...rows].sort((x, y) => y.size - x.size).slice(0, 20),
    ...rows.filter((r) => r.count >= 10).sort((x, y) => y.count - x.count).slice(0, 40),
  ]);
  return [...pick].map((r) => {
    const paths: string[] = [];
    for (let i = first.length - 1; i > 0 && paths.length < 2; i--) {
      if (s.nodes[i * nf + 2]! > a.maxId && parent[i] !== -1 && groupOf(s, types, i * nf) === r.key) paths.push(pathTo(i));
    }
    return { ...r, paths };
  });
}

interface Row {
  fight: number;
  how: string;
  pick: string;
  [k: string]: unknown;
}

/** The listeners on window and document by event type: what a finished fight left on the page itself. */
async function globalListeners(cdp: CDPSession): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const expression of ['window', 'document']) {
    const { result } = await cdp.send('Runtime.evaluate', { expression, objectGroup: 'soak' });
    const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId! });
    for (const l of listeners) out[`${expression}.${l.type}`] = (out[`${expression}.${l.type}`] ?? 0) + 1;
  }
  await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'soak' });
  return out;
}

async function atRest(page: Page, cdp: CDPSession): Promise<Record<string, unknown>> {
  await page.evaluate('window.__TTE__.settled()');
  // The result montage and its timers end; then count what stays.
  await framesN(page, 40);
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = (n: string): number => metrics.find((x) => x.name === n)?.value ?? -1;
  const inPage = await page.evaluate<Record<string, unknown>>(`(async () => {
    const s = window.__SOAK__;
    const before = s.raf; for (let i = 0; i < 20; i++) await new Promise((r) => s.rawRaf(r)); const loops = (s.raf - before) / 20;
    const ac = s.ac.map((w) => w.deref()).filter(Boolean);
    return { battleListeners: window.__TTE__.listeners(), domElements: document.getElementsByTagName('*').length, bodyChildren: document.body.children.length,
      intervals: s.intervals.size, timeouts: s.timeouts.size, rafPerFrame: loops, audioContextsMade: s.ac.length, audioContextsAlive: ac.length,
      audioContextsOpen: ac.filter((c) => c.state !== 'closed').length, storageKeys: window.localStorage.length };
  })()`);
  return {
    heapMB: +(m('JSHeapUsedSize') / 1048576).toFixed(2),
    nodes: m('Nodes'),
    listeners: m('JSEventListeners'),
    documents: m('Documents'),
    ...inPage,
    alive: await countAll(cdp),
    global: await globalListeners(cdp),
  };
}

/** A few seconds of the real fight, with the player pressing keys: frame intervals in ms. */
async function playLive(page: Page): Promise<{ frames: number; medianMs: number; p95Ms: number }> {
  await page.evaluate(`(() => { const s = window.__SOAK__; const t = s.times = []; s.sampling = true; const f = (now) => { t.push(now); if (s.sampling) s.rawRaf(f); }; s.rawRaf(f); })()`);
  const codes = await page.evaluate<Record<string, string[]>>('window.__TTE__.arena.boundCodes()');
  const keys = Object.values(codes).map((c) => c[0]).filter((c): c is string => !!c && !/Escape|Tab|Enter|Control|Meta|Alt|KeyM/.test(c));
  for (let i = 0; i < 6; i++) {
    const k = keys[i % Math.max(1, keys.length)];
    if (k) await page.keyboard.down(k);
    await framesN(page, 3);
    if (k) await page.keyboard.up(k);
  }
  return page.evaluate(`(() => { const s = window.__SOAK__; s.sampling = false; const d = s.times.slice(1).map((x, i) => x - s.times[i]).sort((a, b) => a - b); s.times = [];
    return { frames: d.length, medianMs: +(d[Math.floor(d.length / 2)] ?? 0).toFixed(1), p95Ms: +(d[Math.floor(d.length * 0.95)] ?? 0).toFixed(1) }; })()`);
}

async function koToResults(page: Page): Promise<void> {
  const results = page.locator('#arcadeResults');
  await page.evaluate('window.__TTE__.arena.step(100)');
  for (let i = 0; i < 12; i++) {
    const ended = await page.evaluate<boolean>(`(async () => { const a = window.__TTE__.arena; if (!a) return true;
      const me = a.characters().find((c) => c.team === 0); const foe = a.characters().find((c) => c.team === 1);
      if (!me || !foe) { a.step(200); return false; }
      a.setRoundsWon(1, 0); a.place(me.id, 300, 360, 0); a.place(foe.id, ${String(i % 2 === 0 ? 360 : 900)}, 360, 4); a.setMeter(0, 3000); a.setHp(foe.id, 1);
      a.step(1, [${String(SUPER)}, 0]); a.step(300); return false; })()`);
    if (ended) break;
    await framesN(page, 3);
    if (await results.isVisible()) break;
  }
  if (!(await results.isVisible())) console.log(`no results yet ${JSON.stringify(await page.evaluate('window.__TTE__.arena?.characters()'))}`);
  await expect(results).toBeVisible({ timeout: 20_000 });
}

interface Pick {
  player: string;
  enemy: string;
  stage: string;
  size: string;
}
const A: Pick = { player: 'sindarosa', enemy: 'pax', stage: 'fire', size: '1' };

async function choose(page: Page, p: Pick): Promise<void> {
  await page.locator('#arcadeSize').selectOption(p.size);
  await page.getByLabel('Your race').selectOption(p.player);
  await page.getByLabel('AI race').selectOption(p.enemy);
  await page.locator('#arcadeStage').selectOption(p.stage);
}

test('twenty fights in one page: what stays behind', async ({ page }) => {
  test.setTimeout(580_000);
  await page.setViewportSize({ width: 640, height: 360 });
  const started = Date.now();
  const messages: string[] = [];
  page.on('pageerror', (e) => messages.push(`[pageerror] ${e.stack ?? e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') messages.push(`[${m.type()}] ${m.text().slice(0, 200)}`);
  });
  await page.addInitScript(INIT);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  await page.goto('/?seed=7&ff=arcade#arcade');
  const races = await page.getByLabel('Your race').evaluate<string[]>((el: unknown) => [...(el as { options: Iterable<{ value: string }> }).options].map((o) => o.value).filter((v) => v !== ''));
  const other = races.filter((r) => r !== A.player && r !== A.enemy);
  const pickOf = (i: number, stage: string, size = '1'): Pick => ({ player: other[i % other.length]!, enemy: other[(i + 1) % other.length]!, stage, size });
  const changes: Record<number, Pick> = { 6: pickOf(0, 'water'), 9: pickOf(2, 'air'), 11: pickOf(4, 'earth', '2'), 14: pickOf(7, 'water', '2'), 16: A };
  const throughMenu = new Set([8, 13, 18]);
  const rows: Row[] = [];
  let pick = A;
  let proto: string | undefined;
  const heaps = new Map<number, Heap>();
  mkdirSync(DIR, { recursive: true });
  const save = (): void => {
    writeFileSync(`${DIR}/long-session.json`, JSON.stringify({ viewport: page.viewportSize(), rows, messages }, null, 1));
  };

  for (let fight = 1; fight <= FIGHTS && Date.now() - started < STOP_STARTING_MS; fight++) {
    const t0 = Date.now();
    let how = 'rematch';
    const change = changes[fight];
    if (fight === 1) {
      how = 'first';
      await choose(page, A);
      await page.getByRole('button', { name: 'Fight!' }).click();
    } else if (change) {
      how = 'change';
      pick = change;
      await page.locator('#arcadeChange').click();
      await choose(page, pick);
      await page.getByRole('button', { name: 'Fight!' }).click();
    } else if (throughMenu.has(fight)) {
      how = 'menu';
      await page.evaluate(`window.location.hash = '#main'`);
      await page.evaluate('window.__TTE__.settled()');
      await framesN(page, 10);
      await page.evaluate(`window.location.hash = '#arcade'`);
      await page.getByRole('button', { name: 'Fight!' }).click();
    } else {
      await page.locator('#arcadeRematch').click();
    }
    const clickedMs = Date.now() - t0;
    console.log(`starting fight ${String(fight)} ${pick.player} v ${pick.enemy} ${pick.stage} ${pick.size}`);
    await waitForArena(page);
    const bootMs = Date.now() - t0;
    const tex0 = await page.evaluate<number>('window.__SOAK__.texMade');
    const live = await playLive(page);
    await page.evaluate('window.__TTE__.arena.step(1)');
    proto ??= await gameProto(cdp);
    const inFight = {
      games: await games(cdp, proto),
      synthNodes: await page.evaluate<number>('window.__TTE__.arena.arcadeAudio().then((a) => a.nodes)'),
      battleListeners: await page.evaluate<number>('window.__TTE__.listeners()'),
      domElements: await page.evaluate<number>(`document.getElementsByTagName('*').length`),
      texturesMadeWhileLive: (await page.evaluate<number>('window.__SOAK__.texMade')) - tex0,
      texturesNet: await page.evaluate<number>('window.__SOAK__.texMade - window.__SOAK__.texDeleted'),
    };
    await koToResults(page);
    const rest = await atRest(page, cdp);
    if (fight === 5 || fight === 12 || fight === FIGHTS) {
      heaps.set(fight, await takeHeap(cdp));
      const base = heaps.get(5);
      if (base && fight !== 5) writeFileSync(`${DIR}/heap-diff-5-${String(fight)}.json`, JSON.stringify(diffHeap(base, heaps.get(fight)!), null, 1));
    }
    rows.push({ fight, how, pick: `${pick.player} v ${pick.enemy} ${pick.stage} ${pick.size}`, clickedMs, bootMs, live, inFight, rest, gamesAtRest: await games(cdp, proto), seconds: Math.round((Date.now() - started) / 1000) });
    save();
    console.log(`fight ${String(fight)} ${how} ${JSON.stringify({ heap: rest['heapMB'], nodes: rest['nodes'], listeners: rest['listeners'], s: Math.round((Date.now() - started) / 1000) })}`);
  }
  save();
  expect(rows.length).toBe(FIGHTS);
  expect(messages.filter((m) => m.startsWith('[pageerror]'))).toEqual([]);
});
