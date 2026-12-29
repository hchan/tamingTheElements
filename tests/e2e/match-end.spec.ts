import { expect, test, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

// The Versus match-end beat (QA r90 P2): winner portrait and name, the result word, the stat chip and the buttons, reachable at
// desktop size (1280x720). Reaches the results with two forced super KOs (as arcade.spec does); `manual=1` holds the arena.
const SUPER = 1 << 13;
const INTRO = 71;
const KO_TO_ROUND_END = 30 + 120 + 60;

/** `win` KOs the foe, `lose` KOs the player. */
async function koRound(page: Page, side: 'win' | 'lose' = 'win'): Promise<void> {
  const [me] = await characters(page, 0);
  const [foe] = await characters(page, 1);
  if (!me || !foe) throw new Error('both fighters must be in the arena');
  const [, victim, team, inputs] = side === 'win' ? [0, foe, 0, `[${String(SUPER)}, 0]`] : [1, me, 1, `[0, ${String(SUPER)}]`];
  const places = side === 'win' ? ['300, 360, 0', '900, 360, 4'] : ['900, 360, 4', '300, 360, 0'];
  await page.evaluate(`(() => { const a = window.__TTE__.arena; a.place(${String(me.id)}, ${String(places[0])}); a.place(${String(foe.id)}, ${String(places[1])}); a.setMeter(${String(team)}, 1000); a.setHp(${String(victim.id)}, ${side === 'win' ? '1' : '0'}); a.step(1, ${inputs}); a.step(${String(90 + KO_TO_ROUND_END)}); })()`);
}
const koFoe = (page: Page): Promise<void> => koRound(page, 'win');

const SIZES = [{ width: 1280, height: 720 }];
async function fightTo(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${START}&ff=arcade#arcade`);
  await page.getByLabel('Your race').selectOption('sindarosa');
  await page.getByLabel('AI race').selectOption('pax');
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
}

/** No name wraps mid-word (every line break sits at a space) (phone checks were removed 2026-11-19, phones are unsupported). */
async function expectNamesAndTilesClean(page: Page): Promise<void> {
  const res = await page.evaluate<{ text: string; broken: boolean }[]>(`(() => [...document.querySelectorAll('#arcadeResults .matchEndName')].map((p) => {
    const node = p.firstChild; const text = node.textContent; let pos = 0; let broken = false;
    for (const w of text.split(' ')) {
      if (w.length > 0) { const r = document.createRange(); r.setStart(node, pos); r.setEnd(node, pos + w.length); if (r.getClientRects().length > 1) broken = true; }
      pos += w.length + 1;
    }
    return { text, broken };
  }))()`);
  expect(res.length).toBeGreaterThan(0);
  for (const r of res) expect(r.broken, `"${r.text}" wraps mid-word`).toBe(false);
}

for (const size of SIZES) {
  for (const [side, heading] of [['lose', 'Defeat']] as const) {
    test(`match end ${side} at ${String(size.width)}: own hero large, foe beside it`, async ({ page }) => {
      const errors = collectErrors(page);
      await fightTo(page, size);
      await koRound(page, side);
      await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
      await koRound(page, side);
      const results = page.locator('#arcadeResults');
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      await expect(results.locator('.matchEndMain .matchEndName').first()).toContainText('Sindarosa');
      await expect(results.locator('.matchEndName')).toHaveCount(2);
      await expectNamesAndTilesClean(page);
      const dir = process.env['SHOT_DIR'];
      if (dir) await page.screenshot({ path: `${dir}/match-end-${side}-${String(size.width)}.png` });
      expect(errors).toEqual([]);
    });
  }
}

// Local-play ribbon/heading/draw-tone cases moved to src/game/app/arcade-results-view.test.ts and src/ui/screens/arcade-versus-results.dom.test.ts.

for (const size of SIZES) {
  test(`match end at ${String(size.width)}x${String(size.height)}: winner, result word, reachable buttons`, { tag: size.width === 1280 ? '@smoke' : [] }, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Your race').selectOption('sindarosa');
    await page.getByLabel('AI race').selectOption('pax');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
    await koFoe(page);
    await page.evaluate(`window.__TTE__.arena.step(${String(INTRO)})`);
    await koFoe(page);
    const results = page.locator('#arcadeResults');
    await expect(page.getByRole('heading', { level: 1, name: 'Victory!' })).toBeVisible();
    await expect(results.locator('.matchEndName').first()).toContainText('Sindarosa');
    await expect(results.locator('.matchEndStats')).toContainText('Rounds 2-0');
    await expectNamesAndTilesClean(page);
    const dir = process.env['SHOT_DIR'];
    if (dir) await page.screenshot({ path: `${dir}/match-end-win-${String(size.width)}.png` });
    // Phaser's destroy completes a frame after the heading shows; until then the 720 px arena can still be in flow (Rematch bottom 1259 px, nightly flake).
    await waitFor(page, 'Phaser teardown settled', 'window.__TTE__.settled()');
    for (const sel of ['#arcadeRematch', '#arcadeChange', 'a.menuButton']) {
      await expect(async () => {
        const box = await results.locator(sel).boundingBox();
        expect(box, sel).not.toBeNull();
        expect(box?.height ?? 0, sel).toBeGreaterThanOrEqual(44);
        expect((box?.y ?? 0) + (box?.height ?? 0), `${sel} is on screen`).toBeLessThanOrEqual(size.height);
        // Desktop keeps the 12 px bottom padding (QA r120 N1).
        if (size.width === 1280) expect((box?.y ?? 0) + (box?.height ?? 0), `${sel} clears the bottom padding`).toBeLessThanOrEqual(size.height - 12);
      }).toPass();
    }
    expect(errors).toEqual([]);
  });
}

// The empty "download failed" line took a row under the buttons, so the results scrolled by 60 px with nothing down there.
// A real fight, not a forced KO: placing a hero or setting its health throws the recording away, and no download is offered.
test('match end at 1280x720 with a replay to download: the results do not scroll', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${START}&ff=arcade,record#arcade`);
  await page.getByRole('button', { name: 'Fight!' }).click();
  await waitForArena(page);
  // Player 1 stands still and the computer wins both rounds.
  await expect(async () => {
    await page.evaluate(`window.__TTE__.arena?.stepLive(1000)`);
    expect(await page.locator('#arcadeResults').isVisible()).toBe(true);
  }).toPass({ timeout: 90_000, intervals: [100] });
  await expect(page.locator('#downloadReplay')).toBeVisible();
  await waitFor(page, 'Phaser teardown settled', 'window.__TTE__.settled()');
  await expect(async () => {
    expect(await page.evaluate<number>(`document.documentElement.scrollHeight`)).toBeLessThanOrEqual(720);
  }).toPass({ timeout: 10_000 });
  const dir = process.env['SHOT_DIR'];
  if (dir) await page.screenshot({ path: `${dir}/match-end-download-1280.png` });
  expect(errors).toEqual([]);
});
