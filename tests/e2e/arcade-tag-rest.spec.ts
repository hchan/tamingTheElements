import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { START, characters, collectErrors } from './parity/helpers';
import { freshPage } from './support/fresh-page';
import { waitForArena } from './support/wait';
import { INTRO, KO_TO_ROUND_END, fight2v2, step, tag, type Tag } from './support/arcade-tag';

// Arcade 2v2 tag team view and UI (WP-arcade-tag-view, FUN-DESIGN 2.6 and section 3): the picker's team size and partner
// (keyboard order, the partner disabled in 1v1), a 2v2 Arcade Versus match with the team HUD (who is in, the bench with
// its HP and red life, the tag cooldown), a tag on the 3 key and on the touch Tag button (the "TAG!" call, the entrance
// flash, the live line), a KO entrance through the test probe, the match end with both heroes on the results, 0
// listeners after leaving and the Classic menu unchanged; 3v3 (WP-arcade-3v3) with two BENCH lines and Tag 2. Page-side code is passed as strings because tsconfig.node has
// no DOM lib; `manual=1` starts the arena paused, and the effects run on the view tick, so they hold between steps.

// Split from arcade-tag.spec.ts.

// One shared Arcade context (reduced motion on, so the call scale is checked on the first tag) for the three tests, so the context
// boot is paid once. Each test gets its own page, so no cooldown or HP carries over.
test.describe.serial('arcade tag rest', () => {
  let context: BrowserContext;
  let page: Page;
  test.beforeAll(async ({ browser }, info) => {
    context = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
    page = await context.newPage();
  });
  test.beforeEach(async () => {
    page = await freshPage(page); // a hash-only goto would keep the previous arena
  });
  test.afterAll(async () => {
    await context.close();
  });

  test('1v1 builds no tag view and no Tag button', async () => {
    await page.goto(`${START}&ff=arcade#arcade`);
    await page.getByLabel('Team').selectOption('1');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    await step(page, INTRO);
    await expect(page.locator('#arcadeWeather')).toBeVisible();
    await expect(page.locator('#arcadeTag')).toHaveCount(0);
    expect(await tag(page)).toBeUndefined();
  });

  test('swap press (reduced motion keeps the call at full size): one tag per press (a held key does not chain), and a press in the cooldown says when it is ready', async () => {
    const errors = collectErrors(page);
    await fight2v2(page);
    // Blind read (no two-rAF wait): the retry loop below steps known ticks and only reads state, so it needs no painted frame.
    const tagNow = (): Promise<Tag | undefined> => page.evaluate<Tag | undefined>(`window.__TTE__.arena.tag()`);
    const notice = (): Promise<string> => page.evaluate<string>(`window.__TTE__.arena.swapNotice()`);
    const press = async (): Promise<void> => {
      await page.keyboard.down('Digit9');
      await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
      await page.keyboard.up('Digit9');
    };
    expect(await notice()).toBe('');
    await page.keyboard.down('Digit9');
    await page.evaluate(`window.__TTE__.arena.stepLive(1)`);
    const first = await tag(page);
    expect(first).toMatchObject({ call: 'TAG!', callScale: 1, flashes: 1 }); // reduced motion keeps the call at full size
    expect(first?.lines[0]?.[0]).toBe('IN Pax');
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
    await pressUntil(async () => (await tagNow())?.lines[0]?.[0] === 'IN Sindarosa');
    await pressUntil(async () => /^Swap ready/.test(await notice()));
    expect(await notice()).toMatch(/^Swap ready in \d\.\ds$/);
    // QA r37: the refused-swap line must read as bone on the floor (not dim grey); $SHOT_DIR keeps a real screenshot of it.
    if (process.env['SHOT_DIR']) await page.screenshot({ path: `${process.env['SHOT_DIR']}/swap-notice.png` });
    expect((await tag(page))?.lines[0]?.[0]).toBe('IN Sindarosa');
    expect(errors).toEqual([]);
  });

  test('3v3: the third hero only in 3v3, a BENCH line each, Tag 2 on the 4 key, three KOs a round; results with all six', async () => {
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
      // Each KO must hit a NEW, living foe (the previous one's KO entrance has brought the next in): a setHp on a missing or
      // already-KO'd id is a silent no-op, the round would then never end and the results would never mount (the nightly flake).
      let prev = -1;
      for (let k = 0; k < 3; k++) {
        const [foe] = await characters(page, 1);
        expect(foe, `round ${String(round)} KO ${String(k)}: an active foe`).toBeDefined();
        expect(foe?.id, `round ${String(round)} KO ${String(k)}: a new foe`).not.toBe(prev);
        prev = foe?.id ?? -1;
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
});
