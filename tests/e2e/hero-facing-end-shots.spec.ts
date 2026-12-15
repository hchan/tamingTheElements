import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { HEROES, INTRO, KO_TO_ROUND_END, foeOf, ids, open1v1, open2v2, place, raf, settleCamera, setup, shooter, step } from './support/facing-shots';

// Hero facing in the round-end and tag states (idea hero-facing-wrong-direction-1212, slice hero-facing-uncovered-states-1212):
// victory and KO on the field and on the result card (the approved stills), and the tag-in entrance, for the hero on the left
// and on the right of its foe. Asserts nothing about pixels; judged by eye (SHOT_DIR=<dir> saves them, else the test output dir).
// Far apart (hero 300 or 900, foe the other side): the centred K.O. banner and the foe's fx then stay off the hero, whose half of the screen is clear.
const SIDES = [['left', 300, 900], ['right', 900, 300]] as const;

for (const slug of HEROES) {
  const other = foeOf(slug);
  test(`facing victory and KO ${slug}`, async ({ page }, info) => {
    test.setTimeout(420_000);
    const errors = collectErrors(page);
    const shot = shooter(page, 'end', slug, info.outputDir);
    // Won and lost: the foe (then the hero) is set to 0 hp in rounds 1 and 2, so the match ends 2-0 and the result card shows the still.
    for (const [kind, loser] of [['victory', 1], ['ko', 0]] as const) {
      await open1v1(page, slug, other);
      const me = await ids(page, 0);
      const them = await ids(page, 1);
      // Guard: a live fight has both teams, so a blank page fails.
      expect([me, them]).not.toContain('undefined');
      for (const [i, [side, meX, foeX]] of SIDES.entries()) {
        await setup(page, me, them, meX, foeX);
        await settleCamera(page);
        await page.evaluate(`window.__TTE__.arena.setHp(${loser === 1 ? them : me}, 0)`);
        await step(page, 26);
        await shot(`${side}-${kind}-a`);
        await step(page, 50);
        await shot(`${side}-${kind}-b`);
        if (i === 0) await step(page, KO_TO_ROUND_END + INTRO);
      }
      await step(page, 200);
      // The result card: wait for the approved still when this hero has one (heroes without one keep the portrait card). The victory
      // still is the hero's cut-out art in a gold glow, so it looks like the portrait (abyssor's does); it is `.matchEndStill` in the DOM.
      // The card itself is a hard wait: a card that never renders must fail, not be screenshotted as whatever is on screen.
      await page.locator('.matchEndMain').waitFor({ timeout: 5_000 });
      // The still stays a soft wait (a hero without one keeps the portrait card), but a timeout is recorded as a test annotation.
      await page.locator('.matchEndStill, .matchEndKoStill').first().waitFor({ timeout: 5_000 }).catch(() => {
        info.annotations.push({ type: 'no-still', description: `${slug} ${kind}: no result-card still within 5 s, portrait card shot` });
      });
      await raf(page);
      await shot(`${kind}-card`, true);
    }
    expect(errors).toEqual([]);
  });

  test(`facing tag-in ${slug}`, async ({ page }, info) => {
    test.setTimeout(420_000);
    const errors = collectErrors(page);
    const shot = shooter(page, 'tag', slug, info.outputDir);
    for (const [side, meX, foeX] of SIDES) {
      // The hero is the partner: the lead is KO'd and the hero steps in at once.
      await open2v2(page, other, slug, other === 'fiara' ? 'brazgor' : 'fiara');
      const lead = await ids(page, 0);
      const foe = await ids(page, 1);
      expect([lead, foe]).not.toContain('undefined');
      await place(page, foe, foeX, 300);
      await place(page, lead, meX, 300);
      await page.evaluate(`window.__TTE__.arena.setHp(${lead}, 0)`);
      await step(page, 1);
      await place(page, await ids(page, 0), meX, 300);
      await step(page, 1);
      await shot(`${side}-tagin-a`);
      await step(page, 8);
      await shot(`${side}-tagin-b`);
    }
    expect(errors).toEqual([]);
  });
}
