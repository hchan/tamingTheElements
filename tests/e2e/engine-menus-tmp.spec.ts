// TEMPORARY (firefox-safari-menus-1229): check the Help and volume-knob fixes and the replay page. Removed before the idea is done.
import { readFileSync } from 'node:fs';
import { chromium, expect, firefox, test, webkit, type BrowserType } from '@playwright/test';
import { SWIFTSHADER_ARGS } from '../../tools/ci/e2e-gl';
import { frames, waitFor } from './support/wait';

const GOLDEN = readFileSync(new URL('../fixtures/replays/random-vs-random.replay.json', import.meta.url), 'utf8');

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

// Headings and lessons must never share pixels, and the lessons stay as wide as the two columns under them.
const HELP_BOXES = `(() => {
  const l = document.querySelector('section.helpLessons').getBoundingClientRect();
  const c = document.querySelector('.helpColumns').getBoundingClientRect();
  const over = [...document.querySelectorAll('.helpColumns h2')].filter((h) => {
    const r = h.getBoundingClientRect();
    return r.width > 0 && r.top < l.bottom - 1 && r.bottom > l.top + 1 && r.left < l.right - 1 && r.right > l.left + 1;
  }).map((h) => h.textContent);
  return { lessons: [Math.round(l.left), Math.round(l.width), Math.round(l.bottom)], columns: [Math.round(c.left), Math.round(c.width), Math.round(c.top)], over };
})()`;

const REPLAY_BOXES = `(() => {
  const c = document.querySelector('#game canvas').getBoundingClientRect();
  return { scrollY: Math.round(window.scrollY), page: document.documentElement.scrollHeight, view: innerHeight, canvasTop: Math.round(c.top), canvasH: Math.round(c.height) };
})()`;

async function check(engine: BrowserType, baseURL: string): Promise<string[]> {
  const name = engine.name();
  const say = (m: string): void => {
    process.stdout.write(`[${name}] ${m}\n`);
  };
  const browser = await engine.launch({ args: name === 'chromium' ? SWIFTSHADER_ARGS : [] });
  const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  page.setDefaultTimeout(8_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message.slice(0, 200)}`));
  const dir = process.env['SHOT_DIR'];
  const shot = async (n: string, fullPage = false): Promise<void> => {
    if (dir) await page.screenshot({ path: `${dir}/${name}-${n}.png`, fullPage });
  };
  const route = (hash: string): Promise<void> => waitFor(page, `route ${hash}`, `window.__TTE__ && window.__TTE__.state().mountedRoute === ${JSON.stringify(hash)}`, { timeout: 30_000 });
  const fresh = async (hash: string): Promise<void> => {
    await page.goto(`/?seed=7${hash}`);
    await page.reload();
    await route(hash);
  };

  for (const [w, h] of [[1280, 720], [900, 600]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await fresh('#help');
    await page.locator('nav.helpJump').waitFor();
    await frames(page);
    const boxes = await page.evaluate<{ over: string[] }>(HELP_BOXES);
    say(`help ${String(w)}: ${JSON.stringify(boxes)}`);
    if (boxes.over.length > 0) errors.push(`help ${String(w)} overlap ${boxes.over.join(',')}`);
    await page.locator('section.helpLessons').scrollIntoViewIfNeeded();
    await shot(`help-first-${String(w)}`);
    if (w === 1280) await shot('help-full', true);
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  await fresh('#settings');
  const vol = page.locator('#volume-music');
  await vol.waitFor();
  const panel = page.locator('#settingsAudio');
  await panel.screenshot({ path: `${dir ?? 'test-results'}/${name}-slider-after.png` });
  const before = await vol.inputValue();
  const box = await vol.boundingBox();
  if (box) await page.mouse.click(box.x + box.width * 0.3, box.y + box.height / 2);
  say(`slider click: ${before} -> ${await vol.inputValue()}; box ${JSON.stringify(box)}`);
  await panel.screenshot({ path: `${dir ?? 'test-results'}/${name}-slider-moved.png` });
  await page.addStyleTag({ content: `#menu .settingsOption input[type='range'] { -webkit-appearance: auto; appearance: auto; }` });
  await panel.screenshot({ path: `${dir ?? 'test-results'}/${name}-slider-old.png` });

  if (name !== 'firefox') {
    await fresh('#help');
    await page.evaluate(SEED);
    await page.evaluate(`window.location.hash = '#replay'`);
    await route('#replay');
    const recent = page.locator('.replayRecent button').first();
    await recent.focus();
    await page.keyboard.press('Enter');
    await waitFor(page, 'replay canvas', `!!document.querySelector('#game canvas') && /Play/i.test(document.querySelector('#replayStatus').textContent)`, { timeout: 30_000 });
    await frames(page);
    say(`replay open: ${JSON.stringify(await page.evaluate(REPLAY_BOXES))}`);
    await shot('replay-open');
    await page.locator('#replayCopyText').click();
    await page.waitForTimeout(500);
    say(`replay after copy: ${JSON.stringify(await page.evaluate(REPLAY_BOXES))}`);
  }

  await browser.close();
  say(`errors: ${errors.join(' ; ') || 'none'}`);
  return errors;
}

for (const engine of [webkit, firefox, chromium]) {
  test(`menu fixes on ${engine.name()}`, async ({ baseURL }) => {
    test.setTimeout(90_000);
    expect(await check(engine, baseURL ?? '')).toEqual([]);
  });
}
