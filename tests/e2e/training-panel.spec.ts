import { expect, test } from '@playwright/test';
import { collectErrors, waitForRoute } from './parity/helpers';
import { waitFor } from './support/wait';

// Training page (#training, linked from Help): the options panel and the held-keys display. Headless, real build.
const BANNED = /classic|arcade|ruleset|capture/i;

test('Help links to Training, which shows the panel and live keys', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?seed=7#help');
  await waitForRoute(page, '#help');
  await page.locator('li[data-route="training"] a').click();
  await waitForRoute(page, '#training');
  // Six option rows (trainingPanelRows) plus Record dummy (clip rows d601ceb72, ghost row 360613d73): assert ids and labels so a change fails with a clear diff.
  const buttons = page.locator('#trainingPanel button');
  await expect(buttons).toHaveCount(7);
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
