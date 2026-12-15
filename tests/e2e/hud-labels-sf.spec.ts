import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { waitForArena } from './support/wait';

// The fighting-game layout preset reaches the match HUD: the Charge box reads H and Cleanse reads ';' (QA r14).
// Screenshot goes to /<name> for a human look when SHOT_DIR is set.
const SHOT_DIR = process.env['SHOT_DIR']; // optional human-look screenshots; none taken otherwise
const SHOTS = SHOT_DIR ? join(SHOT_DIR, 'hud-labels') : undefined;

test('SF preset: match HUD follows the layout', async ({ page }) => {
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}#keyBindings`);
  await page.evaluate(`document.getElementById('presetFighting').click()`);
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('fiara');
  await page.getByLabel('AI race').selectOption('sindarosa');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(100)`);
  await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  const slots = await page.evaluate<{ kind: string; label: string }[]>(`window.__TTE__.arena.actionSlots()`);
  const labelOf = (kind: string): string | undefined => slots.find((s) => s.kind === kind)?.label;
  expect(labelOf('charge'), 'the Charge box shows the SF preset key H').toBe('H');
  expect(labelOf('cleanse'), 'the Cleanse box shows the SF preset key ;').toBe(';');
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'sf-preset-hud.png') });
  expect(errors).toEqual([]);
});
