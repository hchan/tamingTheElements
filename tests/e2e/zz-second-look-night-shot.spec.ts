import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { START } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// TEMPORARY (unseen-screens-second-look-1227): the NIGHT word in the sky badge was not pictured. Removed after use.
// Long gate (no tag): visual only.

const DIR = '.scratch/shots/second-look';

for (const [w, h] of [[1280, 720], [900, 506], [900, 700]] as const) {
  test(`night badge ${String(w)}x${String(h)}`, async ({ page }) => {
    test.setTimeout(500_000);
    mkdirSync(DIR, { recursive: true });
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByRole('button', { name: /^Fight/ }).click();
    await waitForArena(page);
    await page.evaluate(`window.__TTE__.arena.step(110, [0, 0])`);
    await page.getByRole('button', { name: 'Got it' }).click({ timeout: 45_000 }).catch(() => undefined);
    const seen: string[] = [];
    let word = '';
    for (let i = 0; i < 240 && word !== 'NIGHT'; i++) {
      await page.evaluate(`window.__TTE__.arena.step(25, [0, 0])`);
      await frames(page);
      word = await page.evaluate<string>(`Promise.resolve(window.__TTE__.arena.weather()).then((x) => x ? x.skyBadge : '')`);
      if (seen.at(-1) !== word) seen.push(word);
    }
    writeFileSync(`${DIR}/night-words-${String(w)}x${String(h)}.json`, JSON.stringify(seen));
    await page.screenshot({ path: `${DIR}/night-${String(w)}x${String(h)}.png` });
    expect(word).toBe('NIGHT');
  });
}
