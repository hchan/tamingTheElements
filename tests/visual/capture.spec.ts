// `pnpm visual:capture`: PNG screenshots of every key screen and state at 1280x720 (the 390x844 phone viewport was dropped 2026-11-19: phone is unsupported), written to
// test-results/visual/<state>-<viewport>.png with a manifest.json. These tests assert only that the screen rendered
// (no console errors, expected landmark present); a human or an AI reviewer opens the PNGs (docs/VISUAL-QA.md).
import { expect, test } from '@playwright/test';
import {
  ARENA_READY,
  CMD,
  START,
  STEP,
  VIEWPORTS,
  canvasBox,
  characters,
  collectErrors,
  fixture,
  freeze,
  goToHash,
  shoot,
  startBattle,
  waitForRoute,
  type Vp,
} from './support';
import { menuScreen, seed } from './capture-kit';

const CINEMATIC_READY = `window.__TTE__ && window.__TTE__.scene === 'Cinematic' && !!window.__TTE__.cinematic`;

/** v0-complete trimmed to six garrison members (the legacy maximum a human would plausibly collect). */
function sixCharacterSave(): unknown {
  const s = fixture('v0-complete');
  return { ...s, garrison: s.garrison.slice(0, 6) };
}

for (const vp of VIEWPORTS) {
  test.describe(`capture ${vp.key}`, () => {
    test.use({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1,
      isMobile: vp.mobile,
      hasTouch: vp.mobile,
    });

    test('menu screens', async ({ page }) => {
      const errors = collectErrors(page);
      await page.goto(START);
      await page.getByRole('heading', { level: 1, name: 'Taming the Elements' }).waitFor();
      await freeze(page);
      await shoot(page, vp, 'main', 'menu-no-save', 'Main menu, fresh profile: Continue/Garrison disabled');
      await seed(page, fixture('v0-ch3'));
      await page.goto(`${START}#main`);
      await page.getByRole('heading', { level: 1, name: 'Taming the Elements' }).waitFor();
      await freeze(page);
      await shoot(page, vp, 'main', 'menu-with-save', 'Main menu with a chapter 3 save');

      await seed(page, fixture('v0-new-game'));
      await menuScreen(page, '#garrison', 'Fiara');
      await shoot(page, vp, 'garrison', 'garrison-1', 'Garrison with a single character');
      await seed(page, sixCharacterSave());
      await menuScreen(page, '#garrison', 'Level');
      await shoot(page, vp, 'garrison', 'garrison-6', 'Garrison with six characters');
      await page.locator('#garrisonTable .garrisonRow').nth(0).click();
      await page.locator('#garrisonTable .garrisonRow').nth(1).click();
      await shoot(page, vp, 'garrison', 'garrison-6-selected', 'Two characters selected for battle (order badges, buttons)');

      const first = fixture('v0-complete').garrison[0];
      await menuScreen(page, '#settings', 'Save');
      await shoot(page, vp, 'settings', 'settings', 'Settings');
      await menuScreen(page, '#currentObjectives', 'Chapter');
      await shoot(page, vp, 'objectives', 'objectives', 'Current objectives');
      await menuScreen(page, '#wiki', 'Wiki');
      await shoot(page, vp, 'wiki', 'wiki', 'Wiki index');
      await menuScreen(page, '#keyBindings', 'Move');
      await shoot(page, vp, 'keyBindings', 'key-bindings', 'Key bindings');
      await menuScreen(page, '#about', 'Taming');
      await shoot(page, vp, 'about', 'about', 'About');
      await page.goto(`${START}#character_${first?.id ?? ''}`);
      await page.getByRole('heading', { level: 1 }).first().waitFor();
      await freeze(page);
      await shoot(page, vp, 'character', 'character-details', 'Character details for the first garrison member');
      expect(errors).toEqual([]);
    });

    test('new game cinematic frames', async ({ page }) => {
      const errors = collectErrors(page);
      await page.goto(START);
      await page.evaluate(`window.location.hash = '#newGame'`);
      await page.waitForFunction(CINEMATIC_READY);
      for (const [i, ms] of [800, 3000, 6000].entries()) {
        await page.waitForTimeout(ms);
        await shoot(page, vp, 'cinematic', `cinematic-frame${String(i + 1)}`, `Intro cinematic, about ${String(Math.round(ms / 100) / 10)} s after the previous frame (wall clock)`, false);
      }
      expect(errors).toEqual([]);
    });

    test('error screens', async ({ page }) => {
      await page.goto('/?ff=forceNoWebgl');
      await expect(page.getByRole('alert')).toContainText('WebGL is required');
      await shoot(page, vp, 'error', 'error-no-webgl', 'WebGL unavailable error screen');
      await page.goto(`${START}#character_does-not-exist`);
      await page.locator('body').waitFor();
      await freeze(page);
      await shoot(page, vp, 'error', 'error-unknown-character', 'Character route with an id that is not in the garrison');
    });

    test('arena states', async ({ page }) => {
      const errors = collectErrors(page);
      await seed(page, fixture('v0-ch4'));
      await startBattle(page, 'enterPracticeContainer', 1);
      const box = await canvasBox(page);
      expect(box).not.toBeNull();
      await page.evaluate(STEP(5, 0, 0));
      await shoot(page, vp, 'arena', 'arena-t005', `Arena at tick 5 (canvas box ${JSON.stringify(box)})`);

      // Face the two characters, then fire: projectiles and hits.
      const cs = await characters(page);
      const me = cs.find((c) => c.team === 0);
      const foe = cs.find((c) => c.team === 1);
      expect(me && foe).toBeTruthy();
      if (!me || !foe) return;
      const at = await page.evaluate<{ x: number; y: number }[]>(`window.__TTE__.arena.characters().map(c => ({ x: c.x, y: c.y }))`);
      const mid = ((at[0]?.x ?? 400) + (at[1]?.x ?? 800)) / 2;
      const y = at[0]?.y ?? 360;
      await page.evaluate(`window.__TTE__.arena.place(${String(me.id)}, ${String(mid - 140)}, ${String(y)}, 0); window.__TTE__.arena.place(${String(foe.id)}, ${String(mid + 140)}, ${String(y)}, 4)`);
      await page.evaluate(STEP(30, CMD.primary, 0));
      await page.evaluate(STEP(25, CMD.secondary, CMD.primary));
      await shoot(page, vp, 'arena', 'arena-t060', 'Arena at tick 60: both sides firing (projectiles, hits, flashes)');
      await page.evaluate(STEP(45, CMD.primary | CMD.secondary, CMD.secondary));
      await page.evaluate(STEP(45, CMD.primary, CMD.primary | CMD.secondary));
      await shoot(page, vp, 'arena', 'arena-t150', 'Arena at tick 150: sustained exchange (buffs, freeze or stun if the abilities apply them)');

      await page.evaluate(`window.__TTE__.arena.setHp(${String(me.id)}, ${String(Math.max(1, Math.floor(me.maxHp * 0.15)))})`);
      await page.evaluate(STEP(1, 0, 0));
      await shoot(page, vp, 'arena', 'arena-low-health', 'Player at 15% health: HUD bar and low-health cue');
      await page.evaluate(`window.__TTE__.arena.setHp(${String(foe.id)}, ${String(Math.max(1, Math.floor(foe.maxHp * 0.2)))})`);
      await page.evaluate(STEP(1, 0, 0));
      await shoot(page, vp, 'arena', 'arena-capture-window', 'Enemy at 20% health: capture slot highlighted (chapter 4 save)');

      await page.evaluate(`window.__TTE__.arena.setHp(${String(foe.id)}, 0); window.__TTE__.arena.step(1)`);
      await waitForRoute(page, '#victory');
      await freeze(page);
      await shoot(page, vp, 'victory', 'victory', 'Victory screen');
      expect(errors).toEqual([]);
    });

    test('classic HUD with a 3-hero bench', async ({ page }) => {
      const errors = collectErrors(page);
      await seed(page, fixture('v0-ch4'));
      await startBattle(page, 'enterPracticeContainer', 3);
      if (vp.mobile) await page.locator('#rotateDismiss').click();
      await page.evaluate(STEP(5, 0, 0));
      await shoot(page, vp, 'arena', 'hud-bench-classic', 'Classic HUD: a portrait beside the active bar and beside each bench bar');
      expect(errors).toEqual([]);
    });

    test('high-contrast HUD with a 3-hero bench (OS prefers-contrast)', async ({ page }) => {
      const errors = collectErrors(page);
      await page.emulateMedia({ contrast: 'more' });
      await seed(page, fixture('v0-ch4'));
      await startBattle(page, 'enterPracticeContainer', 3);
      if (vp.mobile) await page.locator('#rotateDismiss').click();
      await page.evaluate(STEP(5, 0, 0));
      await shoot(page, vp, 'arena', 'hud-bench-contrast', 'High-contrast HUD: bars with portraits beside the bench bars');
      expect(errors).toEqual([]);
    });

    test('classic HUD in a real battle (enemy side)', async ({ page }) => {
      const errors = collectErrors(page);
      await seed(page, fixture('v0-ch4'));
      await startBattle(page, 'enterBattlegroundContainer', 3);
      if (vp.mobile) await page.locator('#rotateDismiss').click();
      await page.evaluate(STEP(5, 0, 0));
      await shoot(page, vp, 'arena', 'hud-battleground', 'Classic HUD in a battleground match: enemy side portraits');
      expect(errors).toEqual([]);
    });

    test('defeat screen', async ({ page }) => {
      // The results routes render from the save, so navigate directly (a lost practice match does not reach #defeat).
      await seed(page, fixture('v0-ch4'));
      await goToHash(page, '#defeat');
      await page.getByRole('heading', { level: 1 }).first().waitFor();
      await freeze(page);
      await shoot(page, vp, 'defeat', 'defeat', 'Defeat screen');
    });

    test('arena demo (bot vs bot)', async ({ page }) => {
      await page.goto('/?ff=arenaDemo&manual=1&seed=7');
      await page.locator('#game canvas').waitFor();
      await page.waitForFunction(ARENA_READY);
      await page.evaluate(`window.__TTE__.arena.step(150)`);
      await shoot(page, vp, 'arena', 'arena-demo-t150', 'Bot-vs-bot demo arena at tick 150 (no HUD data from a save)');
    });

  });
}

export type { Vp };
