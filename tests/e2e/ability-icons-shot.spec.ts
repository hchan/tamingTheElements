import { expect, test } from '@playwright/test';
import { START, collectErrors } from './parity/helpers';
import { frames, waitForArena } from './support/wait';

// Long gate (per-hero visual, a few seconds each, not @smoke): the action bar of heroes whose ability slots wear an approved AI icon
// (Kindrel: Ember Bite; Quarrak: Hurl Rock; Glimmaw: Lure Orb; Vortigal: Talon Rake) behind ?ff=roster24. The bar crops are attached to
// the report (test-results), so a run on the PC returns them. Never needed to pass beyond a clean console.
// Race to the bar sprite key (AbilityDef.sprite) that maps to an approved AI icon (src/game/hud/ability-icon-art.ts).
const ICONS: Record<string, string> = { kindrel: 'emberBite', quarrak: 'hurlRock', glimmaw: 'lureOrb', vortigal: 'talonRake' };
for (const [race, ability] of Object.entries(ICONS)) {
  test(`${race} action bar shot`, async ({ page }, info) => {
    const errors = collectErrors(page);
    await page.goto(`${START}&ff=arcade,roster24#arcade`);
    await page.getByLabel('Your race').selectOption(race);
    await page.getByLabel('AI race').selectOption('fiara');
    await page.getByRole('button', { name: 'Fight!' }).click();
    await waitForArena(page);
    const card = page.getByRole('button', { name: 'Got it' });
    if (await card.isVisible()) await card.click();
    await page.evaluate(`window.__TTE__.arena.step(120)`);
    // Guard: the action bar must exist (it has slots) before the shot, so a blank page fails.
    const slots = await page.evaluate<unknown[]>(`window.__TTE__.arena.actionBarScreen()`);
    expect(slots.length).toBeGreaterThan(0);
    // The named ability slot (slot labels are key hints, so match on the sprite key) must be on the bar.
    const all = await page.evaluate<{ kind: string; sprite: string }[]>(`window.__TTE__.arena.actionSlots()`);
    const slot = all.find((s) => s.kind === 'ability' && s.sprite === ability);
    expect(slot, `${race}: ability sprite "${ability}" in ${JSON.stringify(all.map((s) => s.sprite))}`).toBeDefined();
    expect(slot?.sprite ?? '', `${race}: ${ability} sprite`).not.toBe('');
    await frames(page);
    await info.attach(`${race}-bar`, { body: await page.screenshot(), contentType: 'image/png' });
    if (errors.length > 0) throw new Error(errors.join('\n'));
  });
}
