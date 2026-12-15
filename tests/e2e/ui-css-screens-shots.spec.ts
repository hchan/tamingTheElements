import { expect, test } from '@playwright/test';
import { START, collectErrors, goToHash, waitForReady } from './parity/helpers';

// Long gate (visual): the menu screens styled by the ui-css-backlog-shrink rounds get a real-game shot at 1280x720 and a
// geometry check (text blocks have a box, sit inside the viewport width, the page does not scroll sideways).
// Shots go to .scratch/ui-css-shots (gitignored) and to the Playwright report. Idea ui-css-visual-check.
const W = 1280;
const H = 720;
const SCREENS: ReadonlyArray<readonly [hash: string, name: string]> = [
  ['#play', 'world-tour'],
  ['#versus', 'versus'],
  ['#online', 'online'],
  ['#settings', 'settings'],
  ['#keyBindings', 'key-bindings'],
  ['#help', 'help'],
  ['#about', 'about'],
  ['#wiki', 'wiki'],
  ['#race_fiara', 'race-fiara'],
  ['#garrison', 'garrison'],
  ['#currentObjectives', 'objectives'],
  ['#gameMaster', 'game-master'],
];

interface Bad {
  readonly tag: string;
  readonly text: string;
  readonly left: number;
  readonly right: number;
}

test('menu screens render inside the 1280x720 viewport', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: W, height: H });
  await page.goto(START);
  await waitForReady(page);
  for (const [hash, name] of SCREENS) {
    await goToHash(page, hash);
    await page.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
    const heading = page.locator('h1').first();
    await expect(heading, `${name}: heading visible`).toBeVisible();
    const hb = (await heading.boundingBox()) ?? { x: -1, y: -1, width: 0, height: 0 };
    expect(hb.width, `${name}: heading box`).toBeGreaterThan(0);
    expect(hb.x, `${name}: heading left edge`).toBeGreaterThanOrEqual(0);
    expect(hb.x + hb.width, `${name}: heading right edge`).toBeLessThanOrEqual(W + 1);
    expect(hb.y, `${name}: heading is in the first screen`).toBeLessThan(H);
    // Every visible text block keeps inside the viewport width; none is clipped to nothing.
    const bad = (await page.evaluate<Bad[]>(`(() => {
      const out = [];
      for (const n of document.querySelectorAll('h1,h2,h3,h4,p,li,label,button,a,dt,dd,th,td,legend')) {
        const text = (n.textContent || '').trim();
        if (text === '') continue;
        const cs = getComputedStyle(n);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const r = n.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        if (r.left < -1 || r.right > ${String(W)} + 1) out.push({ tag: n.tagName, text: text.slice(0, 40), left: Math.round(r.left), right: Math.round(r.right) });
      }
      return out;
    })()`));
    expect(bad, `${name}: text outside the viewport width`).toEqual([]);
    const sideways = await page.evaluate<number>(`document.documentElement.scrollWidth - window.innerWidth`);
    expect(sideways, `${name}: no horizontal page scroll`).toBeLessThanOrEqual(1);
    const body = await page.screenshot({ fullPage: true });
    await info.attach(name, { body, contentType: 'image/png' });
    const fs = await import('node:fs');
    fs.mkdirSync('.scratch/ui-css-shots', { recursive: true });
    fs.writeFileSync(`.scratch/ui-css-shots/${name}.png`, body);
  }
  if (errors.length > 0) throw new Error(errors.join('\n'));
});
