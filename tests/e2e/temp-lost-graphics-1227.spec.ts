import { test, type Page } from '@playwright/test';
import { waitFor, waitForArena, frames, framesN } from './support/wait';

// TEMP (lost-graphics-context-1227): a probe that records what happens; removed again on this branch.
const shotDir = process.env['SHOT_DIR'];
const say = (what: string, v: unknown): void => { console.log(`FINDING ${what}: ${JSON.stringify(v)}`); };

const CANVAS = `[...document.querySelectorAll('canvas')].sort((a, b) => b.width - a.width)[0]`;
const lose = (page: Page): Promise<string> =>
  page.evaluate(`new Promise((done) => {
    const c = ${CANVAS};
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    window.__ext = gl.getExtension('WEBGL_lose_context');
    window.__gl = gl;
    window.__canvas = c;
    const t = setTimeout(() => done('no lost event'), 10000);
    c.addEventListener('webglcontextlost', () => { clearTimeout(t); done('lost ' + gl.isContextLost()); }, { once: true });
    window.__ext.loseContext();
  })`);
const restore = (page: Page): Promise<string> =>
  page.evaluate(`new Promise((done) => {
    const t = setTimeout(() => done('no restored event'), 10000);
    window.__canvas.addEventListener('webglcontextrestored', () => { clearTimeout(t); done('restored, lost=' + window.__gl.isContextLost()); }, { once: true });
    window.__ext.restoreContext();
  })`);

const snap = (page: Page): Promise<unknown> =>
  page.evaluate(`(() => {
    const s = window.__TTE__.state();
    const o = document.querySelector('#pauseOverlay');
    const top = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    const a = document.activeElement;
    return { tick: s.tick, paused: s.paused, route: s.mountedRoute, canvases: document.querySelectorAll('canvas').length,
      alerts: [...document.querySelectorAll('[role=alert]')].map((e) => e.textContent),
      pauseShown: !!o && !o.hidden, centre: top ? top.tagName + '#' + top.id + '.' + top.className + ' ' + (top.textContent || '').slice(0, 40) : null,
      focus: a ? a.tagName + '#' + a.id + ' ' + (a.textContent || '').slice(0, 20) : null };
  })()`);
const tickNow = (page: Page): Promise<number> => page.evaluate<number>(`window.__TTE__.state().tick`);

async function shot(page: Page, name: string, hidePause = false): Promise<Buffer> {
  return page.screenshot({ ...(shotDir ? { path: `${shotDir}/${name}.png` } : {}), ...(hidePause ? { style: '.pauseBackdrop{visibility:hidden}' } : {}) });
}

/** Share of pixels that differ clearly, and share of near-black pixels in each picture. */
const compare = (page: Page, a: Buffer, b: Buffer): Promise<unknown> =>
  page.evaluate(`(async () => {
    const load = async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
    const x = await load('${a.toString('base64')}'), y = await load('${b.toString('base64')}');
    let diff = 0, ba = 0, bb = 0; const n = x.length / 4;
    for (let k = 0; k < x.length; k += 4) {
      if (Math.abs(x[k] - y[k]) + Math.abs(x[k + 1] - y[k + 1]) + Math.abs(x[k + 2] - y[k + 2]) > 30) diff++;
      if (x[k] + x[k + 1] + x[k + 2] < 24) ba++;
      if (y[k] + y[k + 1] + y[k + 2] < 24) bb++;
    }
    return { differs: +(diff / n).toFixed(4), blackBefore: +(ba / n).toFixed(4), blackAfter: +(bb / n).toFixed(4) };
  })()`);

function record(page: Page): string[] {
  const log: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log.push(`${m.type()}: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => log.push(`PAGEERROR ${e.stack ?? e.message}`));
  return log;
}
const report = (log: string[]): void => {
  const counts = new Map<string, number>();
  for (const l of log) counts.set(l, (counts.get(l) ?? 0) + 1);
  say('console', [...counts].slice(0, 20));
};

async function enterFight(page: Page): Promise<void> {
  await page.goto('/?seed=7&ff=arcade#arcade');
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await waitFor(page, 'the fight to run', `window.__TTE__.state().tick > 80`);
}

async function tabbed(page: Page): Promise<unknown[]> {
  const tabs: unknown[] = [];
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    tabs.push(await page.evaluate(`(() => { const a = document.activeElement; return a.tagName + '#' + a.id + ' ' + (a.textContent || '').slice(0, 20); })()`));
  }
  return tabs;
}

test.describe.configure({ timeout: 180_000 });

test('running fight: lose and restore', async ({ page }) => {
  const log = record(page);
  await enterFight(page);
  say('run.before', await snap(page));
  await shot(page, 'run-1-before');
  say('run.lose', await lose(page));
  await frames(page);
  const at = await tickNow(page);
  say('run.lost', await snap(page));
  await framesN(page, 90);
  say('run.held', { at, later: await tickNow(page) });
  await shot(page, 'run-2-lost');
  say('run.restore', await restore(page));
  await frames(page);
  say('run.justAfter', await snap(page));
  await shot(page, 'run-3-just-after');
  await waitFor(page, 'the fight to go on', `window.__TTE__.state().tick > ${String(at + 100)}`);
  say('run.after', await snap(page));
  say('run.glError', await page.evaluate(`window.__gl.getError()`));
  await shot(page, 'run-4-after');
  // A second loss on the same game.
  say('run.lose2', await lose(page));
  await frames(page);
  say('run.lost2', await snap(page));
  say('run.restore2', await restore(page));
  const t2 = await tickNow(page);
  await waitFor(page, 'the fight to go on again', `window.__TTE__.state().tick > ${String(t2 + 60)}`);
  say('run.after2', await snap(page));
  await shot(page, 'run-5-after-second');
  report(log);
});

test('paused fight: lose and restore', async ({ page }) => {
  const log = record(page);
  await enterFight(page);
  await page.keyboard.press('Escape');
  await waitFor(page, 'paused', `window.__TTE__.state().paused === true`);
  await framesN(page, 60);
  await shot(page, 'paused-1-before-dialog');
  const a = await shot(page, 'paused-2-before-nodialog', true);
  say('paused.lose', await lose(page));
  await frames(page);
  say('paused.lost', await snap(page));
  await shot(page, 'paused-3-lost');
  say('paused.restore', await restore(page));
  await framesN(page, 30);
  say('paused.after', await snap(page));
  await shot(page, 'paused-4-after-dialog');
  const b = await shot(page, 'paused-5-after-nodialog', true);
  say('paused.pictureCompare', await compare(page, a, b));
  await page.keyboard.press('Escape');
  await waitFor(page, 'resumed', `window.__TTE__.state().paused === false`);
  const t = await tickNow(page);
  await waitFor(page, 'ticking after resume', `window.__TTE__.state().tick > ${String(t + 40)}`);
  await shot(page, 'paused-6-resumed');
  report(log);
});

test('keys while the notice is up', async ({ page }) => {
  const log = record(page);
  await enterFight(page);
  await lose(page);
  await frames(page);
  say('keys.tabsRunning', await tabbed(page));
  await page.evaluate(`document.activeElement.blur()`);
  await page.keyboard.press('Escape');
  await framesN(page, 10);
  say('keys.afterEscape', await snap(page));
  await shot(page, 'keys-1-escape-while-lost');
  say('keys.tabsAfterEscape', await tabbed(page));
  await restore(page);
  await framesN(page, 10);
  say('keys.restored', await snap(page));
  await shot(page, 'keys-2-restored');
  report(log);
});

test('paused and lost: Enter and Space do nothing unseen, and the keyboard alone leaves', async ({ page }) => {
  const log = record(page);
  await enterFight(page);
  await page.keyboard.press('Escape');
  await waitFor(page, 'paused', `window.__TTE__.state().paused === true`);
  await lose(page);
  await frames(page);
  say('kb.lost', await snap(page));
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await framesN(page, 10);
  say('kb.afterEnterSpace', await snap(page));
  say('kb.tabs', await tabbed(page));
  await shot(page, 'kb-1-tabbed');
  await restore(page);
  await framesN(page, 10);
  say('kb.restored', await snap(page));
  await page.keyboard.press('Escape');
  await waitFor(page, 'resumed by Escape', `window.__TTE__.state().paused === false`);
  await lose(page);
  await frames(page);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await waitFor(page, 'main menu', `window.__TTE__.state().mountedRoute === '#main'`);
  say('kb.left', await snap(page));
  report(log);
});

test('Back to menu while lost, then a new fight', async ({ page }) => {
  const log = record(page);
  await enterFight(page);
  await lose(page);
  await frames(page);
  await page.getByRole('link', { name: 'Back to menu' }).click();
  await waitFor(page, 'main menu', `window.__TTE__.state().mountedRoute === '#main'`);
  await framesN(page, 30);
  say('menu.after', await snap(page));
  await shot(page, 'menu-1-after-back');
  await page.evaluate(`window.location.hash = '#arcade'`);
  await page.getByRole('button', { name: /^Fight/ }).click();
  await waitForArena(page);
  await waitFor(page, 'the new fight to run', `window.__TTE__.state().tick > 80`);
  say('menu.newFight', await snap(page));
  await shot(page, 'menu-2-new-fight');
  report(log);
});

test('main menu has no graphics context to lose', async ({ page }) => {
  await page.goto('/?seed=7#main');
  await waitFor(page, 'main menu', `window.__TTE__ && window.__TTE__.state().mountedRoute === '#main'`);
  await framesN(page, 60);
  say('menu.canvases', await page.evaluate(`[...document.querySelectorAll('canvas')].map((c) => c.width + 'x' + c.height + ' ' + c.id)`));
});

test('blocked storage: Escape pauses and resumes a running fight', async ({ page }) => {
  const log = record(page);
  await page.addInitScript(`
    const blocked = () => { throw new DOMException('The operation is insecure.', 'SecurityError'); };
    for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { configurable: true, get: blocked });
    IDBFactory.prototype.open = blocked;
  `);
  await enterFight(page);
  say('storage.blocked', await page.evaluate(`(() => { try { window.localStorage.getItem('x'); return 'readable'; } catch (e) { return e.name; } })()`));
  await page.keyboard.press('Escape');
  await waitFor(page, 'paused', `window.__TTE__.state().paused === true`);
  say('storage.paused', await snap(page));
  await shot(page, 'storage-1-paused');
  const t = await tickNow(page);
  await framesN(page, 30);
  say('storage.held', { t, later: await tickNow(page) });
  await page.keyboard.press('Escape');
  await waitFor(page, 'resumed', `window.__TTE__.state().paused === false`);
  await waitFor(page, 'ticking', `window.__TTE__.state().tick > ${String(t + 60)}`);
  say('storage.resumed', await snap(page));
  await shot(page, 'storage-2-resumed');
  report(log);
});
