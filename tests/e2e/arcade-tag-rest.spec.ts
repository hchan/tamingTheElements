import { expect, test } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { waitForArena, frames } from './support/wait';
import { INTRO, KO_TO_ROUND_END, fight2v2, step, tag } from './support/arcade-tag';

// Arcade 2v2 tag team view and UI (WP-arcade-tag-view, FUN-DESIGN 2.6 and section 3): the picker's team size and partner
// (keyboard order, the partner disabled in 1v1), a 2v2 Arcade Versus match with the team HUD (who is in, the bench with
// its HP and red life, the tag cooldown), a tag on the 3 key and on the touch Tag button (the "TAG!" call, the entrance
// flash, the live line), a KO entrance through the test probe, the match end with both heroes on the results, 0
// listeners after leaving and the Classic menu unchanged; 3v3 (WP-arcade-3v3) with two BENCH lines and Tag 2. Page-side code is passed as strings because tsconfig.node has
// no DOM lib; `manual=1` starts the arena paused, and the effects run on the view tick, so they hold between steps.

// Split from arcade-tag.spec.ts.

test('3v3: the third hero only in 3v3, a BENCH line each, Tag 2 on the 4 key, three KOs a round; results with all six', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${START}&ff=arcade#arcade`);
  const third = page.getByLabel('Your third hero (3v3)');
  await expect(third).toBeDisabled();
  await page.getByLabel('Team').selectOption('2');
  await expect(third).toBeDisabled();
  await page.getByLabel('Team').selectOption('3');
  await expect(third).toBeEnabled();
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('Your partner (2v2)').selectOption('pax');
  await third.selectOption('curomo');
  await page.getByLabel('AI race').selectOption('fiara');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, INTRO);
  await expect(page.locator('#arcadeTag')).toBeVisible();
  await expect(page.locator('#arcadeTag2')).toBeVisible();
  const start = await tag(page);
  expect(start?.lines[0]).toEqual(['IN Sindarosa', expect.stringMatching(/^BENCH Pax [▲≈■●◆] 100%$/), expect.stringMatching(/^BENCH Curomo [▲≈■●◆] 100%$/), 'TAG READY']);
  expect(start?.lines[1]).toHaveLength(4);
  expect(start?.lines[1]?.[0]).toBe('IN Fiara');
  // Tag 2 (the 4 key) brings the third hero in; the bench reads in roster order.
  await page.keyboard.down('Digit0');
  await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
  await page.keyboard.up('Digit0');
  const tagged = await tag(page);
  expect(tagged).toMatchObject({ call: 'TAG!', flashes: 1 });
  expect(tagged?.lines[0]?.slice(0, 3)).toEqual(['IN Curomo', expect.stringMatching(/^BENCH Sindarosa [▲≈■●◆] 100%$/), expect.stringMatching(/^BENCH Pax [▲≈■●◆] 100%$/)]);
  // All three AI heroes down twice (two KO entrances, then the KO): 2-0, and the results name all six heroes.
  for (let round = 0; round < 2; round++) {
    for (let k = 0; k < 3; k++) {
      const [foe] = await characters(page, 1);
      await page.evaluate(`window.__TTE__.arena.setHp(${String(foe?.id)}, 0)`);
      await step(page, 1);
    }
    await step(page, KO_TO_ROUND_END + (round === 0 ? INTRO : 0));
  }
  await expect(page.locator('#arcadeResults')).toBeVisible({ timeout: 10_000 });
  const summary = await page.locator('#arcadeResults .matchEndSummary').innerText();
  expect(summary).toMatch(/^Your team: Sindarosa \(fire\) \d+% left, Pax \(earth\) \d+% left, Curomo \(\w+\) \d+% left\. AI \(Normal\): Fiara \(fire\) knocked out, .+ knocked out, .+ knocked out\.$/);
  const shotDir3 = process.env['SHOT_DIR'];
  if (shotDir3) await page.screenshot({ path: `${shotDir3}/results-3v3.png` });
  // The Phaser canvas is removed a frame after the results mount; measured earlier it still pushes the buttons ~560 px down (nightly flake).
  await expect(page.locator('#game canvas')).toHaveCount(0);
  // QA r120 N1: the action buttons fit the 720 px desktop viewport without scrolling (12 px bottom padding).
  const height3 = page.viewportSize()?.height ?? 720;
  for (const sel of ['#arcadeRematch', '#arcadeChange', 'a.menuButton']) {
    const box = await page.locator(`#arcadeResults ${sel}`).boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0), `${sel} bottom`).toBeLessThanOrEqual(height3 - 12);
  }
  expect(errors).toEqual([]);
});

test('reduced motion keeps the call at full size; 1v1 builds no tag view and no Tag button', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fight2v2(page);
  await page.keyboard.down('Digit9');
  await frames(page);
  await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
  await page.keyboard.up('Digit9');
  expect(await tag(page)).toMatchObject({ call: 'TAG!', callScale: 1, flashes: 1 });

  await page.goto('about:blank');
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Team').selectOption('1');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await step(page, INTRO);
  await expect(page.locator('#arcadeWeather')).toBeVisible();
  await expect(page.locator('#arcadeTag')).toHaveCount(0);
  expect(await tag(page)).toBeUndefined();
});

test('swap press: one tag per press (a held key does not chain), and a press in the cooldown says when it is ready', async ({ page }) => {
  const errors = collectErrors(page);
  await fight2v2(page);
  const notice = (): Promise<string> => page.evaluate<string>(`window.__TTE__.arena.swapNotice()`);
  const press = async (): Promise<void> => {
    await page.keyboard.down('Digit9');
    await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
    await page.keyboard.up('Digit9');
  };
  expect(await notice()).toBe('');
  await page.keyboard.down('Digit9');
  await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
  expect((await tag(page))?.lines[0]?.[0]).toBe('IN Pax');
  expect(await notice()).toBe(''); // the tag went through: no refusal
  // Still held through the cooldown and past it: no second tag.
  await page.evaluate(`window.__TTE__.arena.stepLive(200)`);
  expect((await tag(page))?.lines[0]?.[0]).toBe('IN Pax');
  await page.keyboard.up('Digit9');
  // A fresh press once ready tags back; the next one, inside the cooldown, is refused with a visible line.
  // The Arcade AI may stun the hero meanwhile (a swap is refused while stunned), so a press retries until it is not stunned.
  const pressUntil = async (done: () => Promise<boolean>): Promise<void> => {
    for (let i = 0; i < 60; i++) {
      await press();
      if (await done()) return;
      await page.evaluate(`window.__TTE__.arena.stepLive(5)`);
    }
  };
  await pressUntil(async () => (await tag(page))?.lines[0]?.[0] === 'IN Sindarosa');
  expect((await tag(page))?.lines[0]?.[0]).toBe('IN Sindarosa');
  await pressUntil(async () => /^Swap ready/.test(await notice()));
  expect(await notice()).toMatch(/^Swap ready in \d\.\ds$/);
  // QA r37: the refused-swap line must read as bone on the floor (not dim grey); $SHOT_DIR keeps a real screenshot of it.
  if (process.env['SHOT_DIR']) await page.screenshot({ path: `${process.env['SHOT_DIR']}/swap-notice.png` });
  expect((await tag(page))?.lines[0]?.[0]).toBe('IN Sindarosa');
  expect(errors).toEqual([]);
});

// WP-HF2 (HF2-1): the KO entrance call is smaller, capped at 360 px, pops from 1.25x at most, stays on screen and off the live damage numbers.
for (const [w, h] of [[1280, 720]] as const) {
  test(`KO entrance call stays small and clear of damage numbers at ${String(w)}x${String(h)}`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: w, height: h });
    await fight2v2(page);
    const [active] = await characters(page, 0);
    await page.evaluate(`window.__TTE__.arena.setHp(${String(active?.id)}, 0)`);
    let done = 0;
    for (const n of [1, 2, 5, 12]) {
      await step(page, n);
      done += n;
      const t = await tag(page);
      const b = t?.callBox;
      expect(t?.call).toBe('PAX IN!');
      expect(b?.w).toBeLessThanOrEqual(360 + 0.5);
      expect(b?.x).toBeGreaterThanOrEqual(16);
      expect((b?.x ?? 0) + (b?.w ?? 0)).toBeLessThanOrEqual(1280 - 16);
      expect(t?.callScale).toBeLessThanOrEqual(1.26);
      const boxes = await page.evaluate<{ x: number; y: number; w: number; h: number }[]>(`window.__TTE__.arena.fx().numberBoxes`);
      for (const nb of boxes) {
        const hit = b && nb.x < b.x + b.w && nb.x + nb.w > b.x && nb.y < b.y + b.h && nb.y + nb.h > b.y;
        expect(hit).toBeFalsy();
      }
      if (process.env['SHOT_DIR']) await page.screenshot({ path: `${process.env['SHOT_DIR']}/ko-in-${String(w)}-t${String(done)}.png` });
    }
    expect(errors).toEqual([]);
  });
}
