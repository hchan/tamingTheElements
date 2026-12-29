import { readFileSync } from 'node:fs';
import { test, type Page } from '@playwright/test';
import { waitFor } from './support/wait';

const file = (n: string): string => new URL(`../fixtures/replays/${n}.replay.json`, import.meta.url).pathname;
const dir = process.env['SHOT_DIR'] ?? '.scratch/shots';
const say = (k: string, v: unknown): void => { console.log(`LOOK ${k} ${JSON.stringify(v)}`); };

const state = (page: Page): Promise<unknown> => page.evaluate(`(() => ({
  status: document.querySelector('#replayStatus').textContent,
  progress: document.querySelector('#replayProgress').textContent,
  inputs: document.querySelector('#replayInputs').textContent,
}))()`);

const layout = (page: Page): Promise<unknown> => page.evaluate(`(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
  const q = (s) => document.querySelector(s);
  const bar = q('.replayBar');
  const hit = (e) => { const b = e.getBoundingClientRect(); const t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!t && (e === t || e.contains(t)); };
  return {
    win: [innerWidth, innerHeight], page: document.documentElement.scrollHeight, bar: r(bar), barScroll: [bar.scrollHeight, bar.clientHeight],
    canvas: r(q('#game canvas')), columns: [...document.querySelectorAll('#inputDisplay .inputCol')].map((c) => ({ box: r(c), seen: hit(c) })),
  };
})()`);

/** Each control: hit by the pointer after ordinary scrolling (the page to top or end, the bar to the control). */
const reach = (page: Page): Promise<unknown> => page.evaluate(`(() => {
  const list = [...document.querySelectorAll('#replayViewer button, #replayViewer a, #replayViewer input, #replayViewer textarea')];
  const bad = [];
  const hit = (e) => { const b = e.getBoundingClientRect(); const t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!t && (e === t || e.contains(t)); };
  for (const e of list) {
    const bar = e.closest('.replayBar');
    let ok = false;
    if (bar) { bar.scrollTop = 0; const b = e.getBoundingClientRect(), k = bar.getBoundingClientRect(); bar.scrollTop = Math.max(0, b.bottom - k.bottom); ok = hit(e); bar.scrollTop = 0; }
    else { for (const y of [0, 1e6, document.documentElement.scrollHeight - innerHeight - 40]) { scrollTo(0, y); if (hit(e)) { ok = true; break; } } scrollTo(0, 0); }
    if (!ok) bad.push(e.id || e.textContent);
  }
  return { total: list.length, unreachable: bad };
})()`);

async function tabWalk(page: Page): Promise<unknown> {
  await page.evaluate(`(() => { document.activeElement?.blur(); scrollTo(0, 0); document.querySelector('.replayBar').scrollTop = 0; })()`);
  const seen: string[] = [];
  const hidden: string[] = [];
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(`(() => { const e = document.activeElement; if (!e || e === document.body) return null;
      const b = e.getBoundingClientRect(); const t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      return { id: e.id || e.textContent.slice(0, 20), seen: !!t && (e === t || e.contains(t)) }; })()`) as { id: string; seen: boolean } | null;
    if (!f) continue;
    if (seen.includes(f.id)) break;
    seen.push(f.id);
    if (!f.seen) hidden.push(f.id);
  }
  await page.evaluate(`scrollTo(0, 0)`);
  return { order: seen, focusedButHidden: hidden };
}

test('temporary look at the replay viewer', async ({ page }) => {
  test.setTimeout(240_000);
  const base = JSON.parse(readFileSync(file('arcade-tag3'), 'utf8')) as { header: { simVersion: number } };
  const one = JSON.parse(readFileSync(file('random-vs-random'), 'utf8')) as unknown;
  await page.goto('/#main');
  await page.evaluate(([three, solo, old]) => new Promise<void>((done, fail) => {
    const open = indexedDB.open('tte-replays', 1);
    open.onupgradeneeded = () => { open.result.createObjectStore('replays', { autoIncrement: true }); };
    open.onsuccess = () => {
      const tx = open.result.transaction('replays', 'readwrite');
      [old, three, three, three, solo].forEach((replay, i) => { tx.objectStore('replays').add({ savedAt: i + 1, replay }); });
      tx.oncomplete = () => { open.result.close(); done(); };
      tx.onerror = () => { fail(new Error('seed')); };
    };
  }), [base, one, { ...base, header: { ...base.header, simVersion: 1 } }]);
  await page.goto('/#replay');
  await page.locator('#replayFile').setInputFiles(file('random-vs-random'));
  await waitFor(page, 'arena up', `window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena`);
  await page.locator('#replayPause').click();
  await page.locator('.replayRecent button').first().waitFor();

  for (const [w, h] of [[1280, 720], [640, 360], [1280, 500], [900, 450], [1280, 400]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForFunction(`(() => { const c = document.querySelector('#game canvas').getBoundingClientRect(); const g = document.querySelector('#game').getBoundingClientRect();
      return (Math.abs(c.width - g.width) < 3 || Math.abs(c.height - g.height) < 3) && c.width <= g.width + 2 && c.height <= g.height + 2; })()`, undefined, { timeout: 8_000 }).catch(() => say('canvas never fitted', [w, h]));
    say(`layout ${w}x${h}`, await layout(page));
    await page.screenshot({ path: `${dir}/top-${w}x${h}.png` });
    await page.evaluate(`scrollTo(0, 1e6)`);
    await page.screenshot({ path: `${dir}/end-${w}x${h}.png` });
    say(`end overlaps ${w}x${h}`, await page.evaluate(`(() => {
      const r = (e) => e.getBoundingClientRect();
      const over = [r(document.querySelector('.replayBar')), ...[...document.querySelectorAll('#inputDisplay:not([hidden]) .inputCol')].map(r)];
      return [...document.querySelectorAll('.replayShare > *')].filter((e) => { const b = r(e); return over.some((o) => b.left < o.right - 1 && b.right > o.left + 1 && b.top < o.bottom - 1 && b.bottom > o.top + 1); }).map((e) => e.id);
    })()`));
    await page.evaluate(`scrollTo(0, 0)`);
    say(`reach ${w}x${h}`, await reach(page));
    say(`tab ${w}x${h}`, await tabWalk(page));
  }

  await page.setViewportSize({ width: 1280, height: 720 });
  say('paused', await state(page));
  await page.locator('#replayStep').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  say('after two keyboard steps', await state(page));
  await page.locator('#replayInputs').click();
  say('inputs off', await state(page));
  await page.locator('.replayRecent button').nth(1).click();
  say('recent opened while paused, at once', await state(page));
  await page.locator('#replayStatus').filter({ hasText: 'Playing' }).waitFor();
  say('recent opened while paused, loaded', await state(page));
  await page.locator('#replayPause').click();
  await page.locator('.replayRecent button').last().click();
  say('refused recent while paused', await state(page));
  await page.locator('#replayStep').click();
  say('then step', await state(page));
  await page.locator('#replayPlay').click();
  await page.locator('#replayStatus').filter({ hasText: 'Playing' }).waitFor();
  say('then play', await state(page));

  await page.locator('#replayFile').setInputFiles(file('random-vs-random'));
  await page.locator('#replayProgress').filter({ hasText: '/ 1500' }).waitFor();
  await page.locator('#replayStatus').filter({ hasText: 'Playing 1x' }).waitFor();
  // Columns full of history, on the shortest window: the picture shows whether they fit above the bar.
  await page.locator('#replayInputs').click();
  await page.setViewportSize({ width: 640, height: 360 });
  await page.waitForFunction(`document.querySelectorAll('#inputList1 li').length >= 6 || document.querySelectorAll('#inputList2 li').length >= 6`, undefined, { timeout: 40_000 }).catch(() => say('short history', true));
  await page.locator('#replayPause').click();
  await page.screenshot({ path: `${dir}/history-640x360.png` });
  await page.locator('#replayPlay').click();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.locator('#replay2x').click();
  await page.locator('#replayStatus').filter({ hasText: 'Playing 2x' }).waitFor();
  await page.locator('#replayRestart').click();
  await page.locator('#replayProgress').filter({ hasText: /frame \d{1,2} \// }).waitFor();
  say('2x then restart', await state(page));
  await page.locator('#replay2x').click();
  await page.locator('#replayStatus').filter({ hasText: 'finished' }).waitFor({ timeout: 90_000 });
  say('finished', await state(page));
  await page.locator('#replay2x').click();
  say('2x after finish', await state(page));
  await page.locator('#replayPlay').click();
  await page.locator('#replayStatus').filter({ hasText: 'Playing' }).waitFor();
  say('play after finish', await state(page));
});
