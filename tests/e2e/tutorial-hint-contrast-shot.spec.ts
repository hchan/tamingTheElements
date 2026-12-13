import { mkdirSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';
import { waitForArena } from './support/wait';

// The in-match tutorial card (#tutorialCard) on a fire and an earth arena: shots, plus its text colour against the card plate
// composited over the worst case backdrop (white), so the card reads on any floor. Long gate: visual, about 20 s, no @smoke.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/tutorial-hint-text-contrast';
const MIN_CONTRAST = 4.5;

type Rgba = [number, number, number, number];
const SCENES = [
  { name: 'fire', hash: '#tutorial' },
  { name: 'earth', hash: '#tutorial?hero=pax' },
] as const;

/** The card plate and prompt text colours as computed by the browser, and the contrast of text over plate over white. */
async function contrast(page: Page): Promise<{ ratio: number; bg: Rgba; fg: Rgba }> {
  return page.evaluate<{ ratio: number; bg: Rgba; fg: Rgba }>(`(() => {
    const parse = (c) => {
      const m = /rgba?\\(([^)]+)\\)/.exec(c);
      const p = ((m && m[1]) || '0,0,0').split(/[ ,/]+/).filter(Boolean).map(Number);
      return [p[0] || 0, p[1] || 0, p[2] || 0, p.length > 3 ? p[3] : 1];
    };
    const card = document.getElementById('tutorialCard');
    const prompt = document.getElementById('tutorialPrompt');
    const bg = parse(getComputedStyle(card).backgroundColor);
    const fg = parse(getComputedStyle(prompt).color);
    const plate = [0, 1, 2].map((i) => bg[i] * bg[3] + 255 * (1 - bg[3]));
    const lum = (c) => {
      const l = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); });
      return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
    };
    const a = lum(fg);
    const b = lum(plate);
    return { ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), bg, fg };
  })()`);
}

for (const s of SCENES) {
  test(`tutorial hint card reads on the ${s.name} arena`, async ({ page }, info: TestInfo) => {
    const errors = collectErrors(page);
    await page.goto(`${START}${s.hash}`);
    await waitForArena(page);
    await page.evaluate('window.__TTE__.arena.step(160)');
    await expect(page.locator('#tutorialCard')).toBeVisible();
    mkdirSync(DIR, { recursive: true });
    const png = await page.screenshot({ path: `${DIR}/tutorial-hint-${s.name}.png` });
    await info.attach(`tutorial-hint-${s.name}`, { body: png, contentType: 'image/png' });
    const c = await contrast(page);
    expect(c.bg[3], 'the card has a mostly opaque dark plate').toBeGreaterThanOrEqual(0.8);
    expect(c.ratio, `prompt text vs plate over white: ${JSON.stringify(c)}`).toBeGreaterThanOrEqual(MIN_CONTRAST);
    expect(errors).toEqual([]);
  });
}
