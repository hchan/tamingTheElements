// TEMPORARY measurement spec (online-many-rematches-1228): removed again after one PC run.
import { type BrowserContext, type CDPSession, expect, type Page, test, type WebSocketRoute } from '@playwright/test';
import { RelayCore, type RelayCtx, type RelayEvent, type Sender } from '../../src/core/relay';
import { InMemoryStore } from '../../src/core/relay/testing';
import { collectErrors } from './parity/helpers';
import { type PreviewServer, startPreview } from './support/preview-server';

const ONLINE_URL = 'https://relay.example.invalid';
const OUT_DIR = 'node_modules/.tte-e2e-online-many';
const BUILD_ENV = { ...process.env, VITE_ONLINE_URL: ONLINE_URL };
const FIGHTS = 6;

test.use({ launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] } });

let server: PreviewServer | undefined;
let origin = '';

test.beforeAll(async () => {
  test.setTimeout(240_000);
  server = await startPreview(OUT_DIR, BUILD_ENV);
  origin = server.origin;
});
test.afterAll(() => {
  server?.stop();
  server = undefined;
});

const INIT = `(() => {
  const live = new Set();
  const si = window.setInterval.bind(window), ci = window.clearInterval.bind(window);
  window.setInterval = (...a) => { const id = si(...a); live.add(id); return id; };
  window.clearInterval = (id) => { live.delete(id); ci(id); };
  window.__intervals = () => live.size;
  const seen = [];
  const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
  const cap = (o) => (typeof o === 'boolean' ? o : !!o?.capture);
  const where = () => (new Error().stack || '').split('\\n').slice(3, 7).map((l) => l.trim().replace(/https?:\\/\\/[^/]+\\//, '')).join(' < ');
  EventTarget.prototype.addEventListener = function (type, fn, o) {
    if (fn && !seen.some((x) => !x.off && x.t.deref() === this && x.type === type && x.fn.deref() === fn && x.cap === cap(o))) seen.push({ t: new WeakRef(this), type, fn: new WeakRef(fn), cap: cap(o), once: !!o?.once, at: where(), signal: o?.signal });
    return add.call(this, type, fn, o);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, o) {
    for (const x of seen) if (x.t.deref() === this && x.type === type && x.fn.deref() === fn && x.cap === cap(o)) x.off = true;
    return rem.call(this, type, fn, o);
  };
  const made = [];
  const ce = Document.prototype.createElement;
  Document.prototype.createElement = function (tag, o) { const e = ce.call(this, tag, o); if (String(tag).toLowerCase() === 'canvas') made.push({ c: new WeakRef(e), at: where() }); return e; };
  const tally = (list) => { const m = {}; for (const k of list) m[k] = (m[k] || 0) + 1; return m; };
  window.__who = () => ({
    listeners: tally(seen.filter((x) => !x.off && !x.signal?.aborted && x.t.deref() && x.fn.deref()).map((x) => { const t = x.t.deref(); return t.constructor.name + (t.id ? '#' + t.id : '') + (t instanceof Node ? (t.isConnected ? '' : '(detached)') : '') + ':' + x.type + (x.once ? '(once)' : '') + ' @ ' + x.at; })),
    canvases: tally(made.filter((x) => x.c.deref()).map((x) => x.at)),
  });
})();`;

class RouteSender implements Sender {
  readonly routes = new Map<string, WebSocketRoute>();
  sockets = 0;
  send(conn: string, text: string): void {
    this.routes.get(conn)?.send(text);
  }
  close(conn: string, code: number): void {
    void this.routes.get(conn)?.close({ code });
  }
}

async function serve(page: Page, name: string, core: RelayCore, sender: RouteSender, ctx: RelayCtx): Promise<void> {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
  await page.route(`${ONLINE_URL}/**`, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const path = new URL(req.url()).pathname;
    const body = path === '/session' ? { session: `s-${name}`, expiresIn: 3600 } : path === '/ticket' ? { ticket: `t-${name}`, url: `wss://relay.example.invalid/ws?ticket=t-${name}` } : undefined;
    if (body === undefined) return route.fulfill({ status: 404, headers: cors });
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  });
  await page.routeWebSocket(/^wss:\/\/relay\.example\.invalid/, (ws) => {
    sender.sockets++;
    sender.routes.set(name, ws);
    ws.onMessage((m) => {
      if (typeof m === 'string') void core.handle(name, m, ctx);
    });
    ws.onClose(() => {
      if (sender.routes.get(name) === ws) sender.routes.delete(name);
      void core.handleClose(name, ctx);
    });
  });
}

/** Live instances (after a GC) of the objects with this prototype; `fn` maps the array of them to a number. */
async function liveOf(cdp: CDPSession, proto: string, fn = 'function(){ return this.length; }'): Promise<number> {
  const p = await cdp.send('Runtime.evaluate', { expression: proto });
  const q = await cdp.send('Runtime.queryObjects', { prototypeObjectId: p.result.objectId as string });
  const n = await cdp.send('Runtime.callFunctionOn', { objectId: q.objects.objectId as string, functionDeclaration: fn, returnByValue: true });
  await cdp.send('Runtime.releaseObject', { objectId: q.objects.objectId as string });
  return n.result.value as number;
}

async function counts(page: Page, cdp: CDPSession): Promise<Record<string, unknown>> {
  await page.evaluate('window.__TTE__?.settled()');
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = (n: string): number => metrics.find((x) => x.name === n)?.value ?? -1;
  const dom = await page.evaluate<Record<string, unknown>>(`(() => {
    const t = (s) => document.querySelector(s)?.textContent?.replace(/\\s+/g, ' ').trim() ?? '';
    const seen = (s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; };
    return {
      els: document.getElementsByTagName('*').length,
      canvases: document.querySelectorAll('canvas').length,
      intervals: window.__intervals(),
      status: t('#quickStatus'),
      link: seen('#quickLink') ? t('#quickLink') : '',
      log: t('#chatLog'),
      note: t('#chatNote'),
      draft: document.querySelector('#chatInput')?.value ?? '',
      heroes: [...document.querySelectorAll('#quickView select, .quick select, select')].map((s) => s.value).join(','),
      rank: /Rank: [A-Za-z ]+/.exec(document.body.innerText)?.[0] ?? '',
      shownButtons: [...document.querySelectorAll('button')].filter((b) => b.getClientRects().length > 0 && b.id.startsWith('quick')).map((b) => b.id).join(' '),
      audioNodes: window.__TTE__?.arena?.arcadeAudio?.()?.nodes ?? -1,
    };
  })()`);
  return {
    nodes: m('Nodes'),
    listeners: m('JSEventListeners'),
    documents: m('Documents'),
    heapMB: Math.round(m('JSHeapUsedSize') / 1e6),
    glLive: await liveOf(cdp, 'WebGL2RenderingContext.prototype', 'function(){ return this.filter((c) => !c.isContextLost()).length; }') + await liveOf(cdp, 'WebGLRenderingContext.prototype', 'function(){ return this.filter((c) => !c.isContextLost()).length; }'),
    glObjects: await liveOf(cdp, 'WebGL2RenderingContext.prototype') + await liveOf(cdp, 'WebGLRenderingContext.prototype'),
    audioContexts: await liveOf(cdp, 'AudioContext.prototype', 'function(){ return this.map((c) => c.state).join(); }'),
    audioGraph: await liveOf(cdp, 'AudioNode.prototype'),
    canvasObjects: await liveOf(cdp, 'HTMLCanvasElement.prototype'),
    socketObjects: await liveOf(cdp, 'WebSocket.prototype'),
    ...dom,
  };
}

async function pickAndReady(pages: Page[]): Promise<void> {
  await Promise.all(pages.map((p) => p.locator('#quickReady').click()));
  await Promise.all(pages.map((p) => expect(p.locator('#game canvas').first()).toBeVisible({ timeout: 30_000 })));
}

async function matched(pages: Page[]): Promise<void> {
  await Promise.all(pages.map(async (p) => {
    await expect(p.locator('#quickStatus')).toContainText('Opponent found', { timeout: 30_000 });
    await expect(p.locator('#quickReady')).toBeVisible();
  }));
}

for (const rematch of [true]) {
  test(`many Online fights in one page, rematch relay ${String(rematch)}`, async ({ browser }) => {
    test.setTimeout(300_000);
    const sender = new RouteSender();
    const events: RelayEvent[] = [];
    const ctx: RelayCtx = { now: () => Date.now(), randomInt: (n) => Math.floor(Math.random() * n) };
    const core = new RelayCore(new InMemoryStore(() => ctx.now()), sender, { rematch, chat: true, onEvent: (e) => { events.push(e); } });
    const opened: BrowserContext[] = [];
    const errors: string[][] = [];
    const warnings: string[] = [];
    const pages = await Promise.all(['a', 'b'].map(async (name) => {
      const context = await browser.newContext({ viewport: { width: 640, height: 360 } });
      opened.push(context);
      const page = await context.newPage();
      await page.addInitScript(INIT);
      errors.push(collectErrors(page));
      page.on('console', (msg) => { if (/context|audio|warn/i.test(msg.text())) warnings.push(`${name}: ${msg.text().slice(0, 160)}`); });
      await serve(page, name, core, sender, ctx);
      await page.goto(`${origin}/?matchticks=60&stallticks=1500&ff=netbot#online`);
      await expect(page.locator('#quickFind')).toBeVisible({ timeout: 30_000 });
      return page;
    }));
    const [a, b] = pages as [Page, Page];
    const cdp = await (opened[0] as BrowserContext).newCDPSession(a);
    await cdp.send('Performance.enable');
    const log = async (label: string): Promise<void> => {
      console.log(`COUNT rematch=${String(rematch)} ${label} sockets=${String(sender.sockets)} ${JSON.stringify(await counts(a, cdp))}`);
    };
    await a.locator('#quickFind').click();
    await expect(a.locator('#quickStatus')).toContainText('Looking for an opponent', { timeout: 20_000 });
    await b.locator('#quickFind').click();
    await matched(pages);
    await log('0 pick');
    for (let fight = 1; fight <= FIGHTS; fight++) {
      await pickAndReady(pages);
      if (await a.locator('#chatToggle').isVisible()) {
        await a.locator('#chatToggle').click();
        await a.locator('#chatInput').fill(`hello ${String(fight)}`);
        await a.locator('#chatInput').press('Enter');
        await a.locator('#chatInput').press('Escape');
      }
      await log(`${String(fight)} fight`);
      await Promise.all(pages.map((p) => expect(p.locator('#quickAgain')).toBeVisible({ timeout: 60_000 })));
      await log(`${String(fight)} end`);
      if (fight === FIGHTS) break;
      await a.locator('#quickAgain').click();
      await b.locator('#quickAgain').click();
      await matched(pages);
      await log(`${String(fight)} pick`);
      console.log(`WHO ${String(fight)} ${JSON.stringify(await a.evaluate('window.__who()'))}`);
    }
    await a.locator('#quickBack').click();
    await expect(a).toHaveURL(/#main$/);
    await log('left');
    console.log(`COUNT rematch=${String(rematch)} relay matches=${String(events.filter((e) => e.kind === 'match-start').length)} desyncs=${String(events.filter((e) => e.kind === 'desync').length)} warnings=${JSON.stringify(warnings.slice(0, 30))} errors=${JSON.stringify(errors.flat().slice(0, 20))}`);
    for (const c of opened) await c.close();
    expect(errors.flat()).toEqual([]);
  });
}
