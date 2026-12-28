import { mkdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { collectErrors, waitForRoute } from './parity/helpers';
import { waitFor } from './support/wait';

// Temporary probe (replays-training-new-moves-1227): removed in the next commit.
const data = JSON.parse(readFileSync('tests/e2e/zz-probe-1227.data.json', 'utf8')) as { team: string; hash: string; shortTicks: number };

function shot(page: Page, name: string, dir: string): Promise<Buffer> {
  mkdirSync(dir, { recursive: true });
  return page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
}

const file = (json: string): { name: string; mimeType: string; buffer: Buffer } => ({ name: 'f.replay.json', mimeType: 'application/json', buffer: Buffer.from(json) });

test('probe: team replay file, old version and share link', async ({ page }, info) => {
  test.setTimeout(900_000);
  const dir = process.env['SHOT_DIR'] ?? info.outputDir;
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  const header = (JSON.parse(data.team) as { header: { tickCount: number; simVersion: number } }).header;
  await page.goto('/?seed=7#replay');
  await page.locator('#replayFile').setInputFiles(file(data.team));
  await waitFor(page, 'replay arena', `window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena`);
  await page.locator('#replay2x').click();
  await waitFor(page, 'mid replay', `window.__TTE__.state().tick >= 900`, { timeout: 240_000 });
  await shot(page, '1-team-mid', dir);
  await expect(page.locator('#replayStatus')).toContainText(/OK|DIVERGED/, { timeout: 420_000 });
  await shot(page, '2-team-end', dir);
  await expect(page.locator('#replayStatus')).toContainText('OK');
  expect(await page.evaluate<number>(`window.__TTE__.state().tick`)).toBe(header.tickCount);

  const old = JSON.parse(data.team) as { header: { simVersion: number } };
  old.header.simVersion -= 1;
  await page.locator('#replayFile').setInputFiles(file(JSON.stringify(old)));
  await expect(page.locator('#replayStatus')).toContainText('different version');
  await shot(page, '3-old-version', dir);

  await page.goto('about:blank');
  await page.goto(`/?seed=7${data.hash}`);
  await waitFor(page, 'linked replay arena', `window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena`);
  await page.locator('#replay2x').click();
  await expect(page.locator('#replayStatus')).toContainText(/OK|DIVERGED/, { timeout: 420_000 });
  await shot(page, '4-link-end', dir);
  await expect(page.locator('#replayStatus')).toContainText('OK');
  expect(await page.evaluate<number>(`window.__TTE__.state().tick`)).toBe(data.shortTicks);
  expect(errors).toEqual([]);
});

test('probe: Training records Tab run and Cleanse', async ({ page }, info) => {
  test.setTimeout(600_000);
  const dir = process.env['SHOT_DIR'] ?? info.outputDir;
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?seed=7#training');
  await waitForRoute(page, '#training');
  const tick = (): Promise<number> => page.evaluate<number>(`window.__TTE__.arena.tick`);
  const until = async (n: number): Promise<void> => { await waitFor(page, `tick ${String(n)}`, `window.__TTE__.arena.tick >= ${String(n)}`, { timeout: 120_000 }); };
  await waitFor(page, 'training match', `!!window.__TTE__ && !!window.__TTE__.arena && window.__TTE__.arena.tick >= 250`, { timeout: 180_000 });
  const xs = (): Promise<{ id: number; team: number; x: number }[]> => page.evaluate(`window.__TTE__.arena.characters()`);
  const xOf = async (team: number): Promise<number> => (await xs()).find((c) => c.team === team)?.x ?? Number.NaN;

  await page.locator('[data-row=clipRecord]').click();
  await page.evaluate(`document.activeElement && document.activeElement.blur()`);
  const x0 = await xOf(0);
  await page.keyboard.down('Tab');
  await until((await tick()) + 40);
  await page.keyboard.up('Tab');
  const x1 = await xOf(0);
  await page.keyboard.down('Equal');
  await until((await tick()) + 6);
  await page.keyboard.up('Equal');
  await expect(page.locator('.trainingFrameData', { hasText: 'Cleanse' })).toHaveCount(1);
  await shot(page, '5-training-cleanse', dir);
  await until((await tick()) + 40);
  await page.locator('[data-row=clipStop]').click();
  process.stdout.write(`PROBE player x ${String(x0)} -> ${String(x1)}; clip ${await page.locator('[data-row=clipStatus]').innerText()}\n`);
  process.stdout.write(`PROBE rows ${(await page.locator('.trainingFrameData').allInnerTexts()).join(' | ')}\n`);

  // The dummy needs its own magic and Run Away ready; the player stays idle, so what moves is the dummy.
  await until((await tick()) + 700);
  const mode = page.locator('[data-row=dummyMode]');
  const d0 = await xOf(1);
  for (let i = 0; i < 6 && !/Playback/.test(await mode.innerText()); i++) await mode.click();
  await expect(mode).toContainText('Playback');
  await expect(page.locator('.trainingFrameData', { hasText: 'Cleanse' })).toHaveCount(2, { timeout: 120_000 });
  const d1 = await xOf(1);
  await shot(page, '6-training-playback', dir);
  process.stdout.write(`PROBE dummy x ${String(d0)} -> ${String(d1)}\n`);
  process.stdout.write(`PROBE rows ${(await page.locator('.trainingFrameData').allInnerTexts()).join(' | ')}\n`);
  expect(Math.abs(x1 - x0), 'Tab ran the player').toBeGreaterThanOrEqual(8);
  expect(Math.abs(d1 - d0), 'the dummy ran in playback').toBeGreaterThanOrEqual(8);
  expect(errors).toEqual([]);
});
