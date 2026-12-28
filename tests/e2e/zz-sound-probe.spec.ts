import { readdirSync, statSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { waitForArena } from './support/wait';

// TEMPORARY measurement probe (fight-sound-check-1227): what a player really hears. Removed once measured.

const files: Record<number, string> = {};
for (const dir of ['snd', 'audio']) {
  for (const f of readdirSync(`public/assets/${dir}`).filter((n) => n.endsWith('.ogg'))) {
    files[statSync(`public/assets/${dir}/${f}`).size] = f.replace('.ogg', '');
  }
}

// Page side: taps every live context's destination and logs every source start.
const INIT = `(() => {
  // Draw nothing: SwiftShader takes most of a second per frame on the busy PC, which would distort both timing and the meter.
  for (const G of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) for (const m of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'clear']) if (G && G.prototype[m]) G.prototype[m] = function () {};
  const S = window.__snd = { ctxs: [], starts: [], files: ${JSON.stringify(files)} };
  const ids = new WeakMap();
  const idOf = (c) => { let i = ids.get(c); if (i === undefined) { i = S.ctxs.length; ids.set(c, i); S.ctxs.push({ c, tap: null, peak: 0, full: 0, hot: 0, n: 0, sq: 0, run: 0, longest: 0 }); } return i; };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) {
      const ctx = this.context; const e = S.ctxs[idOf(ctx)];
      if (!e.tap) {
        e.tap = ctx.createGain(); connect.call(e.tap, ctx.destination);
        const sp = ctx.createScriptProcessor(1024, 2, 2); e.sp = sp;
        sp.onaudioprocess = (ev) => {
          for (let ch = 0; ch < ev.inputBuffer.numberOfChannels; ch++) {
            const d = ev.inputBuffer.getChannelData(ch);
            for (let k = 0; k < d.length; k++) { const a = Math.abs(d[k]); if (a > e.peak) e.peak = a; if (a >= 0.999) { e.full++; e.run++; if (e.run > e.longest) e.longest = e.run; } else e.run = 0; if (a >= 0.9) e.hot++; e.sq += a * a; e.n++; }
          }
        };
        const z = ctx.createGain(); z.gain.value = 0; connect.call(e.tap, sp); connect.call(sp, z); connect.call(z, ctx.destination);
      }
      connect.call(this, e.tap, ...rest); return dest;
    }
    this.__to = dest;
    return connect.call(this, dest, ...rest);
  };
  const setAt = AudioParam.prototype.setValueAtTime;
  AudioParam.prototype.setValueAtTime = function (v, t) { if (this.__v === undefined) this.__v = v; return setAt.call(this, v, t); };
  const expo = AudioParam.prototype.exponentialRampToValueAtTime;
  AudioParam.prototype.exponentialRampToValueAtTime = function (v, t) { (this.__r ||= []).push(v); return expo.call(this, v, t); };
  const decode = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (data, ok, err) {
    const name = S.files[data.byteLength];
    const tag = (b) => { b.__name = name; return b; };
    return decode.call(this, data, ok && ((b) => ok(tag(b))), err).then(tag);
  };
  const log = (src, when) => {
    const c = src.context; if (c instanceof OfflineAudioContext) return;
    let n;
    if (src instanceof OscillatorNode) {
      const r = src.__to && src.__to.gain && src.__to.gain.__r;
      n = r && (r.includes(0.18) || r.includes(0.1)) ? 'music' : src.type.slice(0, 3) + Math.round(src.frequency.__v ?? src.frequency.value);
    } else {
      const b = src.buffer;
      n = b && b.__name ? b.__name : 'noise' + Math.round((src.__to && src.__to.frequency && (src.__to.frequency.__v ?? src.__to.frequency.value)) || 0);
      if (b && b.length <= 1) return;
    }
    S.starts.push({ c: idOf(c), n, at: Math.round(performance.now()), d: Math.round(((when || c.currentTime) - c.currentTime) * 1000) });
  };
  for (const P of [AudioBufferSourceNode.prototype, OscillatorNode.prototype]) {
    const start = P.start;
    P.start = function (...a) { log(this, a[0]); return start.apply(this, a); };
  }
  S.stats = () => S.ctxs.map((e, i) => { const o = { c: i, state: e.c.state, peak: +e.peak.toFixed(3), rms: e.n ? +Math.sqrt(e.sq / e.n).toFixed(4) : 0, full: e.full, longest: e.longest, hot: e.hot, sec: +(e.n / 2 / e.c.sampleRate).toFixed(1) }; e.peak = 0; e.full = 0; e.hot = 0; e.n = 0; e.sq = 0; e.longest = 0; e.run = 0; return o; });
  S.take = () => S.starts.splice(0);
  S.count = () => { const o = {}; for (const s of S.starts.splice(0)) o[s.c + ':' + s.n] = (o[s.c + ':' + s.n] || 0) + 1; return o; };
})()`;

const say = (label: string, v: unknown): void => { console.log(`SND ${label} ${JSON.stringify(v)}`); };
const sleep = (page: Page, ms: number): Promise<unknown> => page.evaluate(`new Promise((r) => setTimeout(r, ${String(ms)}))`);
/** Level and source counts over the next `ms`. */
async function listen(page: Page, label: string, ms = 1500, act = ''): Promise<void> {
  await page.evaluate(`(window.__snd.stats(), window.__snd.take())`);
  if (act) await page.evaluate(act);
  await sleep(page, ms);
  say(label, await page.evaluate(`({ stats: window.__snd.stats().filter((s) => s.state !== 'closed' || s.peak > 0), starts: window.__snd.count(), contexts: window.__snd.ctxs.map((e) => e.c.state) })`));
}
async function fight(page: Page, manual: boolean): Promise<void> {
  await page.goto(`/?seed=7${manual ? '&manual=1' : ''}&ff=arcade,audio#arcade`);
  await page.getByLabel('Your race').selectOption('curomo');
  await page.getByLabel('AI race').selectOption('wispera');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.keyboard.press('Shift');
  await sleep(page, 1500);
}
const hash = (page: Page, h: string): Promise<unknown> => page.evaluate(`window.location.hash = '${h}'`);

/** Steps `n` live ticks, one per frame, mashing Player 1's keys; returns the ticks on which something sounded or HP fell. */
const trace = (page: Page, n: number): Promise<unknown[]> =>
  page.evaluate<unknown[]>(`(async () => {
    const a = window.__TTE__.arena; const out = []; const keys = ['Digit1','Digit2','Digit3','Digit4','Digit6','Digit7','Digit8','Digit5'];
    const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code.replace('Digit', ''), bubbles: true }));
    const hp = () => Object.fromEntries(a.characters().map((c) => [c.id + (c.team ? 'b' : 'a'), c.hp]));
    let prev = hp(); window.__snd.take(); window.__TTE__.sfxLog.splice(0);
    for (let i = 0; i < ${String(n)}; i++) {
      if (i % 20 === 0) key('keydown', keys[(i / 20) % keys.length]);
      if (i % 20 === 3) key('keyup', keys[((i - 3) / 20) % keys.length]);
      if (i === 200) { a.setMeter(0, 3000); a.setMeter(1, 3000); }
      a.stepLive(1);
      const now = hp(); const drop = [];
      for (const k in prev) if (now[k] !== undefined && now[k] < prev[k]) drop.push(k + '-' + Math.round(prev[k] - now[k]));
      prev = now;
      const s = window.__snd.take().filter((x) => x.n !== 'music').map((x) => x.c + ':' + x.n + (x.d > 5 ? '+' + x.d : ''));
      const l = window.__TTE__.sfxLog.splice(0);
      if (s.length || drop.length) out.push([a.tick, drop.join(' '), s.join(' '), l.join(' ')]);
      await new Promise((r) => requestAnimationFrame(r));
    }
    return out;
  })()`);

test('sound probe', async ({ page }) => {
  test.setTimeout(400_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(INIT);

  // Menu, sliders, reload and volume 0 were measured in the first run; this run starts at the fight.
  await page.goto('/?seed=7#main');
  await page.keyboard.press('Tab');
  await page.evaluate(`window.__frames = 0; (function f() { window.__frames++; requestAnimationFrame(f); })()`);
  await sleep(page, 2000);
  say('menu-fps', await page.evaluate(`window.__frames / 2`));

  await fight(page, true);
  await listen(page, 'fight-idle-music100', 3000);
  const t = await trace(page, 600);
  say('trace-len', t.length);
  for (let i = 0; i < t.length; i += 25) say('trace', t.slice(i, i + 25));
  say('trace-stats', await page.evaluate(`window.__snd.stats()`));

  // 6. KO, round end, match end, results, rematch, back.
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.setRoundsWon(1, 0); window.__snd.take(); window.__TTE__.sfxLog.splice(0); })()`);
  await page.evaluate(`(() => { const a = window.__TTE__.arena; for (const c of a.characters()) if (c.team === 1) a.setHp(c.id, 0); a.step(1); })()`);
  say('ko-tick', await page.evaluate(`window.__snd.count()`));
  const end = await page.evaluate<unknown>(`(async () => { const a = window.__TTE__.arena; const out = []; for (let i = 0; i < 400 && window.__TTE__.arena === a; i++) { a.step(1); const s = window.__snd.take().filter((x) => x.n !== 'music').map((x) => x.c + ':' + x.n); if (s.length) out.push([i, s.join(' ')]); await new Promise((r) => requestAnimationFrame(r)); } return out; })()`);
  say('after-ko', end);
  await page.locator('#arcadeRematch').waitFor({ timeout: 60_000 });
  say('results-arrival', await page.evaluate(`window.__snd.count()`));
  await listen(page, 'results', 3000);
  await page.locator('#arcadeRematch').click();
  await waitForArena(page);
  await sleep(page, 2000);
  await listen(page, 'rematch-idle', 3000);
  await hash(page, '#main');
  await page.evaluate(`window.__TTE__.settled()`);
  await sleep(page, 1000);
  await listen(page, 'back-at-menu', 3000);

  // 8. A busy fight in real time.
  await fight(page, false);
  await page.evaluate(`(() => { const keys = ['Digit1','Digit2','Digit3','Digit4','Digit6','Digit7','Digit8','Digit5']; let i = 0;
    const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code.replace('Digit', ''), bubbles: true }));
    key('keydown', 'ArrowRight');
    window.__mash = setInterval(() => { const k = keys[i++ % keys.length]; key('keydown', k); setTimeout(() => key('keyup', k), 80); if (i % 25 === 1) { const a = window.__TTE__.arena; a.setMeter(0, 3000); a.setMeter(1, 3000); for (const c of a.characters()) a.setHp(c.id, c.maxHp); } }, 200);
    window.__snd.stats(); window.__snd.take(); })()`);
  for (let i = 0; i < 3; i++) {
    await sleep(page, 8000);
    say(`busy-${String(i)}`, await page.evaluate(`({ tick: window.__TTE__.arena?.tick, stats: window.__snd.stats().filter((s) => s.state !== 'closed' || s.peak > 0), starts: window.__snd.count() })`));
  }
  await page.evaluate(`clearInterval(window.__mash)`);

  say('errors', errors);
  expect(errors).toEqual([]);
});
