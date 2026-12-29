// TEMPORARY (firefox-safari-menus-1229): menus, saves and settings on Firefox and WebKit. Removed before the idea is done.
import { readFileSync } from 'node:fs';
import { expect, firefox, test, webkit, type BrowserType, type Page } from '@playwright/test';
import { frames, waitFor, waitForArena } from './support/wait';

const GOLDEN = readFileSync(new URL('../fixtures/replays/random-vs-random.replay.json', import.meta.url), 'utf8');

// Page-side code is passed as strings because tsconfig.node has no DOM lib.
const DESC = `const d = (n) => n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (typeof n.className === 'string' && n.className.trim() ? '.' + n.className.trim().split(/\\s+/).join('.') : '');`;

const AUDIT = `(() => { ${DESC}
  const de = document.documentElement; const out = [];
  if (de.scrollWidth > de.clientWidth + 1) out.push('PAGE hscroll ' + de.scrollWidth + '>' + de.clientWidth);
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('.srOnly, [hidden], #game')) continue;
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = e.getBoundingClientRect();
    if (r.width <= 2 || r.height <= 2) continue;
    if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 1) out.push('box hscroll ' + d(e) + ' ' + e.scrollWidth + '>' + e.clientWidth);
    const text = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
    if (!text) continue;
    if (e.clientWidth > 0 && cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) out.push('cut-x ' + d(e) + ' "' + text.slice(0, 30) + '"');
    if (e.clientHeight > 0 && cs.overflowY === 'hidden' && e.scrollHeight > e.clientHeight + 2) out.push('cut-y ' + d(e) + ' "' + text.slice(0, 30) + '"');
    if (r.right > de.clientWidth + 1 || r.left < -1) out.push('offscreen ' + d(e) + ' "' + text.slice(0, 30) + '"');
    if ((e.tagName === 'BUTTON' || e.tagName === 'A' || e.tagName === 'KBD') && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1) out.push('spills ' + d(e) + ' "' + text.slice(0, 30) + '"');
  }
  return out.slice(0, 25);
})()`;

const FOCUS = `(() => { ${DESC}
  const e = document.activeElement; if (!e || e === document.body) return 'BODY';
  const ring = (n) => { if (!n) return false; const s = getComputedStyle(n); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'; };
  const seen = ring(e) || ring(e.closest('label')) || ring(e.labels && e.labels[0]);
  const t = (e.getAttribute('aria-label') || (e.labels && e.labels[0] && e.labels[0].textContent) || e.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 28);
  const r = e.getBoundingClientRect();
  const inView = r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  return d(e) + ' "' + t + '"' + (seen ? '' : ' NO-RING') + (inView ? '' : ' OUT-OF-VIEW');
})()`;

const SEED = `new Promise((resolve, reject) => {
  const open = indexedDB.open('tte-replays', 1);
  open.onupgradeneeded = () => { open.result.createObjectStore('replays', { autoIncrement: true }); };
  open.onerror = () => { reject(new Error('open failed')); };
  open.onsuccess = () => {
    const tx = open.result.transaction('replays', 'readwrite');
    tx.objectStore('replays').add({ savedAt: Date.UTC(2026, 11, 1, 12), replay: ${GOLDEN} });
    tx.oncomplete = () => { open.result.close(); resolve(true); };
    tx.onerror = () => { reject(new Error('add failed')); };
  };
})`;

async function walkEngine(engine: BrowserType, baseURL: string): Promise<void> {
  const name = engine.name();
  const say = (m: string): void => {
    process.stdout.write(`[${name}] ${m}\n`);
  };
  const browser = await engine.launch({ args: [] });
  const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  page.setDefaultTimeout(8_000);
  let where = 'start';
  const problems: string[] = [];
  const note = (m: string): void => {
    problems.push(`${where}: ${m}`);
  };
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') note(`console.${m.type()}: ${m.text().slice(0, 240)}`);
  });
  page.on('pageerror', (e) => note(`PAGEERROR ${(e.stack ?? e.message).slice(0, 400)}`));
  page.on('requestfailed', (r) => note(`requestfailed ${new URL(r.url()).pathname} ${r.failure()?.errorText ?? ''}`));
  page.on('response', (r) => {
    if (r.status() >= 400) note(`http ${String(r.status())} ${new URL(r.url()).pathname}`);
  });
  const dir = process.env['SHOT_DIR'];
  const shot = async (n: string, fullPage = false): Promise<void> => {
    if (dir) await page.screenshot({ path: `${dir}/${name}-${n}.png`, fullPage }).catch((e: unknown) => note(`no picture ${n}: ${String(e).slice(0, 120)}`));
  };
  const route = (hash: string): Promise<void> => waitFor(page, `route ${hash}`, `window.__TTE__ && window.__TTE__.state().mountedRoute === ${JSON.stringify(hash)}`, { timeout: 15_000 });
  const audit = async (label: string): Promise<void> => {
    const found = await page.evaluate<string[]>(AUDIT);
    say(`audit ${label}: ${found.length === 0 ? 'clean' : found.join(' ; ')}`);
  };
  const narrow = async (label: string): Promise<void> => {
    await page.setViewportSize({ width: 900, height: 600 });
    await frames(page);
    await audit(`${label} @900x600`);
    await page.setViewportSize({ width: 1280, height: 720 });
    await frames(page);
  };
  const tabs = async (label: string, n: number): Promise<void> => {
    const seen: string[] = [];
    for (let i = 0; i < n; i++) {
      await page.keyboard.press('Tab');
      await frames(page);
      seen.push(await page.evaluate<string>(FOCUS));
    }
    say(`tab ${label}: ${seen.join(' | ')}`);
  };
  const step = async (label: string, fn: () => Promise<void>): Promise<void> => {
    where = label;
    const t0 = Date.now();
    try {
      await fn();
      say(`STEP ${label}: done in ${String(Date.now() - t0)} ms`);
    } catch (e) {
      say(`STEP ${label}: FAILED ${String(e).split('\n').slice(0, 4).join(' / ').slice(0, 500)}`);
      await shot(`x-failed-${label}`);
    }
  };
  const fresh = async (hash: string): Promise<void> => {
    await page.goto(`/?seed=7${hash}`);
    await page.reload();
    await route(hash);
  };

  await step('menu', async () => {
    await page.goto('/?seed=7');
    await page.getByRole('heading', { level: 1, name: 'Taming the Elements' }).waitFor({ timeout: 30_000 });
    say(await page.evaluate<string>('navigator.userAgent'));
    say(`webgl ${String(await page.evaluate<boolean>(`!!document.createElement('canvas').getContext('webgl2') || !!document.createElement('canvas').getContext('webgl')`))}`);
    await route('#main').catch(() => undefined);
    await frames(page);
    await audit('menu');
    await tabs('menu', 8);
    await shot('01-menu');
    await narrow('menu');
  });

  let kept = { volume: '', size: '', key: '' };
  const chosenSize = `(() => { const c = document.querySelector('input[name=displaySettings]:checked'); return c ? c.value + ' ' + c.labels[0].textContent.trim() : ''; })()`;
  const firstKey = page.locator('table.keyBindingTable button.menuButton').first();
  await step('settings-change', async () => {
    await fresh('#main');
    await page.locator('.mainMenuList').getByText('Settings', { exact: true }).click();
    await route('#settings');
    await page.locator('#volume-music').waitFor();
    await audit('settings');
    await shot('02-settings');
    await shot('02b-settings-full', true);
    await tabs('settings', 24);
    await narrow('settings');
    const vol = page.locator('#volume-music');
    const before = await vol.inputValue();
    await vol.focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
    kept.volume = await vol.inputValue();
    say(`volume ${before} -> ${kept.volume}`);
    await shot('03-settings-slider-focus');
    const sizeBefore = await page.evaluate<string>(chosenSize);
    await page.locator('input[name=displaySettings]:checked').focus();
    await page.keyboard.press('ArrowUp');
    kept.size = await page.evaluate<string>(chosenSize);
    say(`size ${sizeBefore} -> ${kept.size}`);
    await shot('04-settings-size-focus');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await route('#main');
    await shot('05-menu-after-save');
    await audit('menu at the new size');
  });

  await step('key-binding', async () => {
    await fresh('#settings');
    await page.locator('#keyBindingsLink').click();
    await route('#keyBindings');
    await firstKey.waitFor();
    await audit('key bindings');
    say(`first key: ${(await firstKey.getAttribute('aria-label')) ?? ''}`);
    await firstKey.focus();
    await page.keyboard.press('Enter');
    await frames(page);
    say(`while waiting: ${await firstKey.innerText()}`);
    await page.keyboard.press('KeyJ');
    await frames(page);
    kept.key = (await firstKey.getAttribute('aria-label')) ?? '';
    say(`after J: ${kept.key}; focus ${await page.evaluate<string>(FOCUS)}`);
    await shot('06-key-bindings');
    await shot('06b-key-bindings-full', true);
    await tabs('key bindings', 6);
    await narrow('key bindings');
  });

  await step('after-reload', async () => {
    await fresh('#settings');
    await page.locator('#volume-music').waitFor();
    const volume = await page.locator('#volume-music').inputValue();
    const size = await page.evaluate<string>(chosenSize);
    say(`after reload: volume ${volume} (want ${kept.volume}), size ${size} (want ${kept.size})`);
    await shot('07-settings-after-reload');
    await fresh('#keyBindings');
    await firstKey.waitFor();
    const key = (await firstKey.getAttribute('aria-label')) ?? '';
    say(`after reload: key ${key} (want ${kept.key})`);
    if (volume !== kept.volume || size !== kept.size || key !== kept.key) note('SETTING NOT KEPT');
  });

  await step('versus', async () => {
    await fresh('#main');
    await page.locator('.mainMenuList').getByText('Versus', { exact: true }).click();
    await page.getByRole('button', { name: 'Fight!' }).waitFor({ timeout: 20_000 });
    await frames(page);
    await audit('versus');
    await shot('08-versus');
    await tabs('versus', 18);
    const tile = page.locator('.heroTile', { hasText: 'Treenoc' });
    await tile.focus();
    await page.keyboard.press('Enter');
    await frames(page);
    say(`Treenoc pressed=${(await tile.getAttribute('aria-pressed')) ?? ''}, fight enabled=${String(await page.getByRole('button', { name: 'Fight!' }).isEnabled())}`);
    await shot('09-versus-picked');
    await audit('versus picked');
    await narrow('versus');
  });

  await step('tour-board', async () => {
    await fresh('#main');
    await page.locator('.mainMenuList').getByText('World Tour', { exact: true }).click();
    await page.getByLabel('Hero 1 (lead)').waitFor({ timeout: 20_000 });
    await audit('tour pick');
    await shot('10-tour-pick');
    await page.getByLabel('Hero 1 (lead)').selectOption('sindarosa');
    await page.getByLabel('Hero 2').selectOption('pax');
    await page.getByLabel('Hero 3').selectOption('curomo');
    await page.getByRole('button', { name: 'Start tour' }).click();
    await page.locator('#tourStage').waitFor();
    await frames(page);
    await audit('tour board');
    await shot('11-tour-board');
    await shot('11b-tour-board-full', true);
    await tabs('tour board', 8);
    await narrow('tour board');
  });

  await step('tour-fight', async () => {
    await page.getByRole('button', { name: 'Fight' }).click();
    await page.locator('#game canvas, [role=alert]').first().waitFor({ timeout: 20_000 });
    await waitForArena(page, { timeout: 30_000 }).catch(async (e: unknown) => {
      say(`no arena: ${(await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 240)}`);
      throw e;
    });
    await waitFor(page, 'some fight ticks', 'window.__TTE__.arena.tick > 100', { timeout: 20_000 });
    await shot('12-fight');
    const fs = page.locator('#fullscreenToggle');
    say(`fullscreen button count=${String(await fs.count())} enabled=${String(await page.evaluate<boolean>('!!document.fullscreenEnabled'))}`);
    if ((await fs.count()) > 0) {
      const t0 = await page.evaluate<number>('window.__TTE__.arena.tick');
      await fs.click();
      await page.waitForTimeout(700);
      say(`after click: fullscreen=${String(await page.evaluate<boolean>('!!document.fullscreenElement'))} tick ${String(t0)} -> ${String(await page.evaluate<number>('window.__TTE__.arena ? window.__TTE__.arena.tick : -1'))}; focus ${await page.evaluate<string>(FOCUS)}`);
      await shot('13-fight-fullscreen');
      await page.keyboard.press('KeyF');
      await page.waitForTimeout(400);
      say(`after F: fullscreen=${String(await page.evaluate<boolean>('!!document.fullscreenElement'))}`);
    }
  });

  await step('help', async () => {
    await fresh('#help');
    await page.locator('nav.helpJump').waitFor();
    await audit('help');
    await shot('14-help');
    await tabs('help', 12);
    for (const [i, label] of ['How to fight', 'Controls', 'Choosing your heroes', 'Moves', 'Ways to play', 'The Board', 'Reading the arena'].entries()) {
      await page.locator('nav.helpJump').getByRole('button', { name: label, exact: true }).click();
      await page.waitForTimeout(600);
      const focus = await page.evaluate<string>(FOCUS);
      const top = await page.evaluate<number>('Math.round(document.activeElement.getBoundingClientRect().top)');
      say(`help ${label}: focus ${focus}, top ${String(top)}`);
      await audit(`help ${label}`);
      await shot(`15-help-${String(i + 1)}`);
    }
    await shot('16-help-all-open', true);
    await narrow('help all open');
    for (const r of ['guide', 'wiki', 'about']) {
      await fresh(`#${r}`);
      await page.waitForTimeout(500);
      await audit(r);
      await shot(`17-${r}`);
    }
  });

  await step('replay', async () => {
    await fresh('#help');
    await page.evaluate(SEED);
    await page.evaluate(`window.location.hash = '#replay'`);
    await route('#replay');
    const recent = page.locator('.replayRecent button').first();
    await recent.waitFor();
    await audit('replay list');
    await shot('18-replay-list');
    await tabs('replay', 8);
    await recent.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(3_000);
    say(`replay status: ${(await page.locator('#replayStatus').innerText().catch(() => '')).slice(0, 160)}; canvas ${String(await page.locator('#game canvas').count())}`);
    await audit('replay open');
    await shot('19-replay-open');
    await page.locator('#replayCopyText').click();
    await page.waitForTimeout(800);
    say(`after Copy: ${(await page.locator('#replayStatus').innerText().catch(() => '')).slice(0, 160)}`);
    await shot('20-replay-copy');
    await page.evaluate(`window.location.hash = '#main'`);
    await route('#main');
  });

  say(`problems (${String(problems.length)}):`);
  for (const p of [...new Set(problems)].slice(0, 50)) say(`  ${p}`);
  await browser.close();
}

for (const engine of [webkit, firefox]) {
  test(`menus, saves and settings on ${engine.name()}`, async ({ baseURL }) => {
    test.setTimeout(150_000);
    expect(baseURL).toBeTruthy();
    await walkEngine(engine, baseURL ?? '');
  });
}
