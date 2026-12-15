import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { CMD, HEROES, foeOf, ids, open1v1, settleCamera, setup, shooter, step } from './support/facing-shots';

// Hero facing in the action states the idle/attack/walk audits left out (idea hero-facing-wrong-direction-1212, slice
// hero-facing-uncovered-states-1212): super, secondary cast, hurt, dash toward and away, run, for the hero on the left and on the right
// of its foe. Asserts nothing about pixels; judged by eye from contact sheets (SHOT_DIR=<dir> saves them, else the test output dir).
for (const slug of HEROES) {
  const other = foeOf(slug);
  test(`facing actions ${slug}`, async ({ page }, info) => {
    test.setTimeout(420_000);
    const errors = collectErrors(page);
    await open1v1(page, slug, other);
    const me = await ids(page, 0);
    const them = await ids(page, 1);
    // Guard: a live fight has both teams, so a blank page fails.
    expect([me, them]).not.toContain('undefined');
    const shot = shooter(page, 'act', slug, info.outputDir);
    for (const [side, meX, foeX] of [['left', 500, 700], ['right', 700, 500]] as const) {
      const toward = side === 'left' ? CMD.right : CMD.left;
      const away = side === 'left' ? CMD.left : CMD.right;
      await setup(page, me, them, meX, foeX);
      await settleCamera(page); // the pan camera eases to the new spot; frame the pair, not where the last side ended
      await page.evaluate(`window.__TTE__.arena.setMeter(0, 1000)`);
      await step(page, 1, [CMD.super, 0]);
      await step(page, 15);
      await shot(`${side}-super`);
      await step(page, 40); // past the cut-in freeze: the hero's own super pose
      await shot(`${side}-super-b`);
      await step(page, 40);
      await setup(page, me, them, meX, foeX);
      await step(page, 6, [CMD.secondary, 0]);
      await shot(`${side}-cast`);
      await step(page, 60);
      await setup(page, me, them, meX, foeX);
      await step(page, 1, [toward | CMD.dash, 0]);
      await step(page, 4);
      await shot(`${side}-dash-toward`);
      await step(page, 40);
      await setup(page, me, them, meX, foeX);
      await step(page, 1, [away | CMD.dash, 0]);
      await step(page, 4);
      await shot(`${side}-dash-away`);
      await step(page, 40);
      await setup(page, me, them, meX, foeX);
      await step(page, 6, [away | CMD.run, 0]);
      await shot(`${side}-run`);
      await step(page, 40);
      // Hurt: the foe stands next to the hero and attacks it.
      await setup(page, me, them, meX, side === 'left' ? meX + 90 : meX - 90);
      await step(page, 10, [0, CMD.primary]);
      await shot(`${side}-hurt-a`);
      await step(page, 4);
      await shot(`${side}-hurt-b`);
      await step(page, 60);
    }
    expect(errors).toEqual([]);
  });
}
