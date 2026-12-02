import { expect, test } from '@playwright/test';
import { START } from './parity/helpers';

// hero-badges-overlap-shot: the hero tile "Locked" pill (CSS-only, `.heroTile[aria-disabled='true']::after`) and the "Done" chip (`.heroTileDone`,
// added when the hero's "Learn this hero" block is opened) both sit in the tile's top-right corner at the 14 px floor. They must not cover the name.
// No production code sets aria-disabled on a hero tile today, so the Locked state is forced in the DOM here (a rendering check, no app backdoor).
test.use({ viewport: { width: 1280, height: 720 } });

interface Box { x: number; y: number; width: number; height: number }
const hit = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test('Versus picker: Locked and Done tile badges do not cover the tile name (1280x720 screenshot)', async ({ page }, info) => {
  await page.goto(`${START}&ff=arcade#arcade`);
  const tiles = page.locator('#arcadePick .heroGrid .heroTile');
  await expect(tiles.first()).toBeVisible();
  // Done: the real path (click the hero, open "Learn this hero").
  const done = tiles.filter({ hasText: 'Fiara' });
  await done.click();
  // Opening the block fires the real `toggle` handler that marks the lesson done (set `open` directly: the summary sits below the fold).
  await page.locator('details.heroLesson').first().evaluate((d) => { (d as HTMLDetailsElement).open = true; });
  await expect(done.locator('.heroTileDone')).toBeVisible();
  // Locked: force the state on another tile in the same row so both badges are in one frame.
  const locked = tiles.filter({ hasText: 'Treenoc' });
  await locked.evaluate((t) => { t.setAttribute('aria-disabled', 'true'); });
  await locked.scrollIntoViewIfNeeded();
  const shots = process.env['VS_SHOTS'];
  await page.screenshot({ path: shots ? `${shots}/hero-badges-1280x720.png` : info.outputPath('hero-badges-1280x720.png') });
  await info.attach('hero-badges', { body: await page.screenshot(), contentType: 'image/png' });

  // The Locked pill is a pseudo-element: measure it from the tile's computed style (absolute, right/top offsets, font, text width).
  const pill = await locked.evaluate((t): Box => {
    const cs = getComputedStyle(t, '::after');
    const r = t.getBoundingClientRect();
    const probe = document.createElement('span');
    probe.textContent = 'Locked';
    probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${cs.font};padding:${cs.padding}`;
    t.append(probe);
    const pr = probe.getBoundingClientRect();
    probe.remove();
    return { x: r.right - parseFloat(cs.right) - pr.width, y: r.top + parseFloat(cs.top), width: pr.width, height: pr.height };
  });
  const lockedName = await locked.locator('.heroTileName').boundingBox();
  const chip = await done.locator('.heroTileDone').boundingBox();
  const doneName = await done.locator('.heroTileName').boundingBox();
  expect(lockedName && chip && doneName).toBeTruthy();
  if (!lockedName || !chip || !doneName) return;
  expect(hit(pill, lockedName), `Locked pill ${JSON.stringify(pill)} vs name ${JSON.stringify(lockedName)}`).toBe(false);
  expect(hit(chip, doneName), `Done chip ${JSON.stringify(chip)} vs name ${JSON.stringify(doneName)}`).toBe(false);
});
