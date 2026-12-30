import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { collectErrors, waitForRoute } from './parity/helpers';
import { waitFor } from './support/wait';

// Training page (#training, linked from Help): the options panel and the held-keys display. Headless, real build.
const BANNED = /classic|arcade|ruleset|capture/i;
const GOLDEN = new URL('../fixtures/replays/random-vs-random.replay.json', import.meta.url).pathname;

test('Help links to Training, which shows the panel and live keys', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  await page.locator('li[data-route="training"] a').click();
  await waitForRoute(page, '#training');
  // Six option rows (trainingPanelRows) plus Record dummy (clip rows d601ceb72, ghost row 360613d73): assert ids and labels so a change fails with a clear diff.
  const buttons = page.locator('#trainingPanel button');
  await expect(buttons).toHaveCount(8);
  const actual: string[] = [];
  for (const b of await buttons.all()) actual.push(`${(await b.getAttribute('data-row')) ?? ''}|${(await b.textContent()) ?? ''}`);
  expect(actual).toEqual([
    'reset|Reset position',
    'infiniteMeter|Infinite meter: Off',
    'dummyMode|Dummy: Stand',
    'showHitboxes|Hitboxes: Off',
    'showInputs|Input display: On',
    'ghost|Ghost: Play a match first to save a replay',
    'clipRecord|Record dummy',
    'drillCycle|Next drill',
  ]);
  // Layout: at 1280x800 (the panel grew to 7 buttons; 784 px bottom measured) the panel and keys display sit beside the arena, inside the first screen.
  const arenaBox = await page.locator('#trainingArena').boundingBox();
  const panelBox = await page.locator('#trainingPanel').boundingBox();
  const keysBox = await page.locator('#trainingInput').boundingBox();
  if (!arenaBox || !panelBox || !keysBox) throw new Error('training layout boxes missing');
  expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(800);
  expect(keysBox.y + keysBox.height).toBeLessThanOrEqual(800);
  expect(panelBox.x).toBeGreaterThanOrEqual(arenaBox.x + arenaBox.width - 1);
  await page.locator('[data-row=infiniteMeter]').click();
  await expect(page.locator('[data-row=infiniteMeter]')).toHaveText('Infinite meter: On');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyE');
  await expect(page.locator('#trainingInputKeys')).toHaveText('→ + Dash');
  expect(await page.locator('#menu').innerText()).not.toMatch(BANNED);
  await info.attach('training-1280x720', { body: await page.screenshot({ path: '.scratch/training-page-layout-arena-beside-panel/training.png' }), contentType: 'image/png' });
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('KeyE');
  await expect(page.locator('#trainingInputKeys')).toHaveText('·');
  if (errors.length > 0) throw new Error(errors.join('\n'));
});

// Long gate (unit-sized UI check, no tag). Each toggle flips label and aria-pressed per press; Reset mounts a fresh game node.
test('Training panel toggles flip state and Reset restarts the match', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?seed=7#training');
  await waitForRoute(page, '#training');
  await expect(page.locator('#trainingArena canvas')).toHaveCount(1);
  // At 720 px the panel is taller than the screen: the lines under the arena must not lie over its lower buttons.
  const panel = await page.locator('#trainingPanel').boundingBox();
  if (!panel) throw new Error('no panel box');
  for (const line of ['.trainingMotion', '.trainingHistory']) {
    const box = await page.locator(line).boundingBox();
    if (!box) throw new Error(`no ${line} box`);
    expect(box.x + box.width, `${line} stays left of the panel`).toBeLessThanOrEqual(panel.x + 1);
  }
  // screens-fit-720-1229: every panel button, Back, the keys and the history are on the first screen, with no page scroll.
  await page.keyboard.down('ArrowRight');
  await expect(page.locator('#inputList1 li').first()).toBeAttached();
  await page.keyboard.up('ArrowRight');
  // training-and-online-fit-leftovers-1229: with all 6 history lines filled the page still scrolled and Motion sat on the edge.
  for (const key of ['ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) {
    await page.keyboard.down(key);
    // The newest history line names the direction once a sim tick has read it, so each press becomes its own line.
    await expect(page.locator('#inputList1 li').first()).toHaveAttribute('aria-label', new RegExp(`^${key.slice(5).toLowerCase()},`));
    await page.keyboard.up(key);
  }
  await expect(page.locator('#inputList1 li')).toHaveCount(6);
  for (const [width, height] of [[1366, 768], [1280, 720]] as const) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(`document.querySelector('#menu').scrollHeight - document.querySelector('#menu').clientHeight`), `no scroll at ${String(width)}x${String(height)}`).toBeLessThanOrEqual(0);
    await expect(page.locator('.trainingMotion'), 'Motion line').toBeInViewport({ ratio: 1 });
    for (const sel of ['[data-row=drillCycle]', '.trainingPage > .menuLink', '#trainingInput', '.trainingHistory']) {
      await expect(page.locator(sel), `${sel} at ${String(width)}x${String(height)}`).toBeInViewport({ ratio: 1 });
    }
  }
  if (process.env['SHOT_DIR']) await page.screenshot({ path: `${process.env['SHOT_DIR']}/training-fixed-1280.png` });
  for (const row of ['clipRecord', 'drillCycle']) await page.locator(`[data-row=${row}]`).click({ trial: true, timeout: 10_000 });
  const toggles = [
    { row: 'infiniteMeter', label: 'Infinite meter', start: false },
    { row: 'showHitboxes', label: 'Hitboxes', start: false },
    { row: 'showInputs', label: 'Input display', start: true },
  ];
  for (const t of toggles) {
    const btn = page.locator(`[data-row=${t.row}]`);
    const word = (on: boolean): string => `${t.label}: ${on ? 'On' : 'Off'}`;
    await expect(btn).toHaveText(word(t.start));
    await expect(btn).toHaveAttribute('aria-pressed', String(t.start));
    await btn.click();
    await expect(btn).toHaveText(word(!t.start));
    await expect(btn).toHaveAttribute('aria-pressed', String(!t.start));
    await btn.click();
    await expect(btn).toHaveText(word(t.start));
    await expect(btn).toHaveAttribute('aria-pressed', String(t.start));
  }
  // Escape pauses the fight and resumes it; it does not leave Training.
  await page.keyboard.press('Escape');
  await expect(page.locator('#pauseOverlay')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#pauseOverlay')).toBeHidden();
  await expect(page).toHaveURL(/#training/);
  // Reset leaves the toggles alone and mounts a fresh game node.
  await page.locator('[data-row=infiniteMeter]').click();
  await waitFor(page, 'the training match to run 50 ticks', `!!window.__TTE__ && !!window.__TTE__.arena && window.__TTE__.arena.tick >= 50`);
  await page.evaluate(`document.querySelector('#game').dataset.old = '1'`);
  await page.locator('[data-row=reset]').click();
  await waitFor(page, 'Reset to mount a fresh game node', `(() => { const g = document.querySelector('#game'); return !!g && g.dataset.old !== '1'; })()`);
  await expect(page.locator('#trainingArena canvas')).toHaveCount(1);
  await expect(page.locator('[data-row=infiniteMeter]')).toHaveText('Infinite meter: On');
  if (errors.length > 0) throw new Error(errors.join('\n'));
});

// Long gate (visual, one page load). Two replays are seeded into the local replay store (the IndexedDB the app saves to), then the one
// Ghost row walks Off -> Newest P1 -> Newest P2 -> Replay 2 of 2 P1 -> P2 -> Off.
test('Training Ghost row walks the saved replays once a replay is saved', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  const replay: unknown = JSON.parse(readFileSync(GOLDEN, 'utf8'));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  // Noon UTC: the label shows the local day, which is this one from UTC-11 to UTC+11.
  const savedAt = [Date.UTC(2026, 10, 30, 12), Date.UTC(2026, 11, 1, 12)];
  await page.evaluate(`new Promise((resolve, reject) => {
    const open = indexedDB.open('tte-replays', 1);
    open.onupgradeneeded = () => { open.result.createObjectStore('replays', { autoIncrement: true }); };
    open.onerror = () => { reject(new Error('open failed')); };
    open.onsuccess = () => {
      const tx = open.result.transaction('replays', 'readwrite');
      for (const t of ${JSON.stringify(savedAt)}) tx.objectStore('replays').add({ savedAt: t, replay: ${JSON.stringify(replay)} });
      tx.oncomplete = () => { resolve(true); };
      tx.onerror = () => { reject(new Error('add failed')); };
    };
  })`);
  await page.locator('li[data-route="training"] a').click();
  await waitForRoute(page, '#training');
  const ghost = page.locator('[data-row=ghost]');
  await expect(ghost, 'Ghost row is enabled with the seeded replays').toHaveText('Ghost: Off', { timeout: 15_000 });
  await waitFor(page, 'the training match to run 50 ticks before the shots', `!!window.__TTE__ && !!window.__TTE__.arena && window.__TTE__.arena.tick >= 50`);
  // The Ghost row dates use U+2011 non-breaking hyphens (00c5bfef0) so a date never wraps mid-date.
  const walk = ['Ghost: Newest, Lavax vs Pax (2026‑12‑01) P1', 'Ghost: Newest, Lavax vs Pax (2026‑12‑01) P2', 'Ghost: Replay 2 of 2, Lavax vs Pax (2026‑11‑30) P1', 'Ghost: Replay 2 of 2, Lavax vs Pax (2026‑11‑30) P2', 'Ghost: Off'];
  for (const [i, text] of walk.entries()) {
    // Each Ghost choice restarts the match: before a shot, mark the old game node and wait for the fresh one to run (a restart is a black frame).
    const shoot = i === 0 || i === 2;
    if (shoot) await page.evaluate(`document.querySelector('#game').dataset.old = '1'`);
    await ghost.click();
    await expect(ghost, `Ghost step ${String(i + 1)} reads ${text}`).toHaveText(text);
    if (shoot) await waitFor(page, `Ghost step ${String(i + 1)} restarts the match and it runs 50 ticks`, `(() => { const g = document.querySelector('#game'); return !!g && g.dataset.old !== '1' && !!window.__TTE__ && !!window.__TTE__.arena && window.__TTE__.arena.tick >= 50; })()`);
    if (i === 0) await info.attach('training-ghost-enabled', { body: await page.screenshot({ path: '.scratch/training-ghost-enabled-shot/ghost-newest-p1.png' }), contentType: 'image/png' });
    if (i === 2) await page.screenshot({ path: '.scratch/training-ghost-enabled-shot/ghost-replay-2-of-2.png' });
  }
  expect(await page.locator('#menu').innerText()).not.toMatch(BANNED);
  if (errors.length > 0) throw new Error(errors.join('\n'));
});

// Long gate (layout, one page load). At 1024x768 the arena is small, the action bar wraps into two rows and has no empty end.
test('Training at 1024x768 keeps the fullscreen button off the action bar', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/?seed=7#training');
  await waitForRoute(page, '#training');
  await waitFor(page, 'the action bar is laid out', `(document.querySelector('#trainingArena #game')?.style.getPropertyValue('--bar-lift') ?? '') !== ''`);
  const gap = await page.evaluate<number>(`(() => {
    const game = document.querySelector('#trainingArena #game');
    const barTop = game.querySelector('canvas').getBoundingClientRect().bottom - parseFloat(game.style.getPropertyValue('--bar-lift'));
    return barTop - document.getElementById('fullscreenToggle').getBoundingClientRect().bottom;
  })()`);
  const shotDir = process.env['SHOT_DIR'];
  if (shotDir) await page.screenshot({ path: `${shotDir}/training-1024x768.png` });
  expect(gap, 'px between the fullscreen button and the top of the action bar').toBeGreaterThanOrEqual(0);
});
