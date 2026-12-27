/** Throwaway capture spec (replay-viewer-stray-icon-1227); removed again in a later commit. */
import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import { waitFor } from './support/wait';

const fixture = (name: string): string => new URL(`../fixtures/replays/${name}.replay.json`, import.meta.url).pathname;
const REPLAYS: readonly (readonly [string, string, number])[] = [
  ['classic-1v1', 'random-vs-random', 300],
  ['classic-2v2', 'random-2v2-ch3', 300],
  ['versus-1v1', 'arcade-1v1', 700],
  ['versus-2v2', 'arcade-tag', 900],
];
const tag = process.env['SHOT_TAG'] ?? 'before';

for (const size of ['default', 'Largest']) {
  test(`replay viewer pictures at ${size} size`, async ({ page }) => {
    test.setTimeout(420_000);
    const dir = process.env['SHOT_DIR'] ?? 'test-results';
    if (size !== 'default') {
      await page.goto('/#settings');
      await page.getByLabel(size, { exact: false }).first().check();
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await waitFor(page, 'saved', `window.location.hash === '#main'`);
    }
    for (const [label, file, ticks] of REPLAYS) {
      await page.goto(`/?shot=${label}#replay`);
      await page.locator('#replayFile').waitFor();
      if (label === 'classic-1v1') await page.screenshot({ path: `${dir}/${tag}-empty-${size}.png` });
      await page.locator('#replayFile').setInputFiles(fixture(file));
      await waitFor(page, 'arena', `window.__TTE__.scene === 'Arena' && !!window.__TTE__.arena`, 90_000);
      await waitFor(page, 'controls', `/tick \\d/.test(document.getElementById('replayProgress').textContent)`, 90_000);
      await page.locator('#replayPause').click();
      const stepTo = (n: number): Promise<unknown> => page.evaluate((to) => {
        const now = (): number => Number(/tick (\d+)/.exec(document.getElementById('replayProgress')?.textContent ?? '')?.[1] ?? 0);
        const step = document.getElementById('replayStep') as HTMLButtonElement;
        const from = now();
        for (let i = from; i < to; i++) step.click();
      }, n);
      await stepTo(ticks);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${dir}/${tag}-${label}-${size}.png` });
      const texts = await page.evaluate(`(() => { const a = window.__TTE__.arena; return { hud: a.hudTextSizes(), labels: a.heroLabels() }; })()`);
      writeFileSync(`${dir}/${tag}-${label}-${size}.json`, JSON.stringify(texts));
      await stepTo(5000);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${dir}/${tag}-${label}-end-${size}.png` });
    }
  });
}
