import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import {
  SAVE_KEY,
  characters,
  collectErrors,
  fixture,
  goToHash,
  killEnemy,
  newGameToGarrison,
  seedViaGameMaster,
  startBattle,
  storedSave,
  waitForRoute,
  START,
} from './parity/helpers';
import { waitForArena } from './support/wait';

const BATTLE = 'enterBattlegroundContainer';
const CAPTURE = 64; // Cmd.capture
const SWAP1 = 128; // Cmd.swap1
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];

interface Row {
  id: number;
  name: string;
  active: boolean;
  dead: boolean;
  hp: number;
  maxHp: number;
  restCap: number;
}
interface Slot {
  kind: string;
  label: string;
  disabled: boolean;
}

const bench = (page: Page): Promise<Row[]> => page.evaluate<Row[]>(`window.__TTE__.arena.bench()`);
const slots = (page: Page): Promise<Slot[]> => page.evaluate<Slot[]>(`window.__TTE__.arena.actionSlots()`);
const arena = (page: Page, code: string): Promise<unknown> => page.evaluate(`(() => { const a = window.__TTE__.arena; ${code} })()`);
const activeId = async (page: Page): Promise<number> => (await characters(page, 0))[0]?.id ?? -1;

async function enterCode(page: Page): Promise<void> {
  await page.getByRole('heading', { level: 1, name: 'Taming the Elements' }).waitFor();
  for (const k of KONAMI) await page.keyboard.press(k);
  await expect(page.locator('#testerBadge')).toContainText('TESTER MODE');
}

async function openPanel(page: Page): Promise<void> {
  await page.locator('#testerBadge').click();
  await expect(page.locator('#testerPanel')).toBeVisible();
}

async function closePanel(page: Page): Promise<void> {
  await page.locator('#testerClose').click();
  await expect(page.locator('#testerPanel')).toHaveCount(0);
}

test.describe('Capture through normal progression (no cheats)', () => {
  test('chapter 1 -> level 5 -> objectives -> chapter 2 -> Capture unlocked, usable at <=25% HP, captured monster joins the garrison', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = collectErrors(page);
    await page.goto(START);
    await expect(page.locator('#testerBadge')).toBeHidden();
    await newGameToGarrison(page);
    expect((await storedSave(page)).garrison[0]?.experience).toBe(1);

    // One real stepped win (1 -> 2 XP), then a seeded level-4 save (4 XP) and a second real win reaching level 5, the chapter 1 objective.
    const win = async (): Promise<void> => {
      await startBattle(page, BATTLE);
      expect(await page.evaluate<boolean>(`window.__TTE__.arena.captureGranted()`)).toBe(false);
      await killEnemy(page);
      await waitForRoute(page, '#victory');
      await expect(page.getByText(/gained 1 XP/)).toBeVisible();
    };
    await win();
    expect((await storedSave(page)).garrison[0]?.experience).toBe(2);
    const level4 = fixture('v0-new-game');
    (level4.garrison[0] as { experience: number }).experience = 4;
    await seedViaGameMaster(page, level4);
    await page.goto(START);
    await goToHash(page, '#garrison');
    expect((await storedSave(page)).garrison[0]?.experience).toBe(4);
    await win();
    expect((await storedSave(page)).garrison[0]?.experience).toBe(5);
    await expect(page.locator('#objectivesMet')).toContainText('Snag ability is unlocked');

    await goToHash(page, '#currentObjectives');
    await expect(page.locator('#captureNotice')).toHaveCount(0);
    await page.getByRole('button', { name: 'Begin next chapter' }).click();
    await expect(page.locator('#captureNotice')).toContainText('Snag unlocked!');
    await expect(page.locator('#captureNotice')).toContainText('Press C');
    await expect.poll(async () => (await storedSave(page)).chapter, { message: 'saved chapter is 2' }).toBe(2);
    await page.locator('#continueToGarrison').click();
    await waitForRoute(page, '#garrison');

    await startBattle(page, BATTLE);
    expect(await page.evaluate<boolean>(`window.__TTE__.arena.captureGranted()`)).toBe(true);
    // The Capture slot is on the action bar, labelled with its live key, and greyed out while the enemy is healthy.
    await expect.poll(async () => (await slots(page)).find((s) => s.kind === 'capture')?.label, { message: 'capture slot shows label C' }).toBe('C');
    expect((await slots(page)).find((s) => s.kind === 'capture')?.disabled).toBe(true);

    const [hero] = await characters(page, 0);
    const [enemy] = await characters(page, 1);
    await arena(
      page,
      `a.place(${String(hero?.id)}, 300, 300, 0); a.place(${String(enemy?.id)}, 420, 300, 0);
       a.setHp(${String(enemy?.id)}, ${String((enemy?.maxHp ?? 0) * 0.2)}); a.step(1);`,
    );
    await expect.poll(async () => (await slots(page)).find((s) => s.kind === 'capture')?.disabled, { message: 'capture slot is enabled' }).toBe(false);
    await arena(page, `a.step(1, [${String(CAPTURE)}, 0]); a.step(60, [0, 0]);`);
    await waitForRoute(page, '#victory');
    await expect(page.getByText(/Snagged .+!/)).toBeVisible();
    expect((await storedSave(page)).garrison).toHaveLength(2);
    expect(errors).toEqual([]);
  });
});

test.describe('Tester mode', () => {
  test('the code, 3 heroes, all abilities incl. Capture in a chapter-1 save, swap, benched health recovering, instant swap', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = collectErrors(page);
    await seedViaGameMaster(page, fixture('v0-new-game'));
    await page.goto(START);
    await enterCode(page);
    await goToHash(page, '#settings');
    await page.locator('#testerOptionsMenu').waitFor();
    // The garrison cheats are only offered on the old story screens (typed addresses).
    await goToHash(page, '#garrison');

    // Every race into the (throwaway) garrison; the real save is untouched.
    await openPanel(page);
    await page.locator('#tester-add-races').click();
    await expect(page.locator('#testerStatus')).toHaveText('Add every race: done.');
    await closePanel(page);
    const real = await storedSave(page);
    expect(real.chapter).toBe(1);
    expect(real.garrison).toHaveLength(1);

    await goToHash(page, '#garrison');
    const rows = page.locator('#garrisonTable .garrisonRow');
    expect(await rows.count()).toBeGreaterThanOrEqual(12);
    for (let i = 0; i < 3; i++) await rows.nth(i).click();
    await page.locator(`#${BATTLE}`).click();
    await waitForArena(page);

    // All abilities including Capture in chapter 1, and a 3-hero team with Swap.
    expect(await page.evaluate<boolean>(`window.__TTE__.arena.captureGranted()`)).toBe(true);
    await expect.poll(async () => (await slots(page)).filter((s) => s.kind === 'swap').length, { message: 'two swap slots are shown' }).toBe(2);
    expect((await slots(page)).find((s) => s.kind === 'capture')?.label, { message: 'capture slot shows label C' }).toBe('C');
    await expect(page.locator('#testerBench .testerBenchRow')).toHaveCount(3);

    // Capture works at <=25% enemy HP in this chapter-1 save.
    const [hero0] = await characters(page, 0);
    const [enemy0] = await characters(page, 1);
    await arena(
      page,
      `a.place(${String(hero0?.id)}, 300, 300, 0); a.place(${String(enemy0?.id)}, 420, 300, 0);
       a.setHp(${String(enemy0?.id)}, ${String((enemy0?.maxHp ?? 0) * 0.2)}); a.step(1, [${String(CAPTURE)}, 0]); a.step(60, [0, 0]);`,
    );
    expect((await characters(page, 1))[0]?.id).not.toBe(enemy0?.id);

    // Swap away from a wounded hero; the benched hero's health must rise monotonically up to its rest cap.
    const a = (await bench(page)).find((r) => r.active) as Row;
    await arena(page, `a.setHp(${String(a.id)}, ${String(a.maxHp * 0.2)}); a.step(1, [${String(SWAP1)}, 0]);`);
    expect(await activeId(page)).not.toBe(a.id);
    const benched = (await bench(page)).find((r) => r.id === a.id) as Row;
    expect(benched.active).toBe(false);
    expect(benched.hp).toBeCloseTo(a.maxHp * 0.2, 5);
    expect(benched.restCap).toBeCloseTo(a.maxHp * 0.6, 5);
    // 90 x 50 ticks stepped and sampled inside one evaluate (known-quiet ticks: no per-sample round trips).
    const samples = [benched.hp, ...(await page.evaluate<number[]>(
      `(() => { const a = window.__TTE__.arena; const out = []; for (let i = 0; i < 90; i++) { a.step(50); out.push(a.bench().find((r) => r.id === ${String(a.id)}).hp); } return out; })()`,
    ))];
    for (let i = 1; i < samples.length; i++) expect(samples[i]).toBeGreaterThanOrEqual(samples[i - 1] as number);
    expect(samples[10]).toBeGreaterThan(samples[0] as number);
    expect(samples.at(-1)).toBeCloseTo(benched.restCap, 5);
    expect(Math.max(...samples)).toBeLessThanOrEqual(benched.restCap + 1e-9);
    // The bench HUD shows the same numbers, with the rest cap in words.
    const row = page.locator(`#testerBench .testerBenchRow[data-id="${String(a.id)}"]`);
    await expect.poll(async () => Number(await row.getAttribute('data-hp')), { message: 'benched row hp rests at its cap' }).toBeCloseTo(benched.restCap, 3);
    await expect(row.locator('.testerBenchText')).toContainText('rest cap');

    // Swap back: the healed hero returns with its recovered health, then the normal 5 s cooldown applies.
    await arena(page, `a.step(1, [${String(SWAP1)}, 0]);`);
    expect(await activeId(page)).toBe(a.id);
    const back = (await characters(page, 0))[0];
    expect(back?.hp).toBeCloseTo(benched.restCap, 5);
    const tick = await page.evaluate<number>(`window.__TTE__.arena.tick`);
    expect(await page.evaluate<number>(`window.__TTE__.arena.swapReadyTick()`)).toBeGreaterThan(tick);
    await arena(page, `a.step(1, [${String(SWAP1)}, 0]);`);
    expect(await activeId(page)).toBe(a.id);

    // Instant swap removes the cooldown: two swaps on consecutive ticks.
    await openPanel(page);
    await page.locator('#tester-opt-instantSwap').check();
    await closePanel(page);
    await arena(page, `a.step(1, [${String(SWAP1)}, 0]);`);
    const first = await activeId(page);
    expect(first).not.toBe(a.id);
    await arena(page, `a.step(1, [${String(SWAP1)}, 0]);`);
    expect(await activeId(page)).not.toBe(first);
    expect(errors).toEqual([]);
  });

  test('a tester win never reaches the real save; its replay is flagged cheats; Keep cheat progress writes to the real save; God mode and the HP buttons act on the battle; with God mode off the opponent really hurts an idle player', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const errors = collectErrors(page);
    await seedViaGameMaster(page, fixture('v0-new-game'));
    await page.goto(`${START}&ff=record&cheats=1`);
    await expect(page.locator('#testerBadge')).toContainText('TESTER MODE');
    await startBattle(page, BATTLE);
    await openPanel(page);
    await page.locator('#tester-cheat-win').click();
    await closePanel(page);
    await arena(page, `a.step(1);`);
    await waitForRoute(page, '#victory');
    await expect(page.getByText('written to the throwaway slot')).toBeVisible();
    expect((await storedSave(page)).garrison[0]?.experience).toBe(1);
    // The throwaway slot lives in memory only: nothing reaches sessionStorage.
    expect(await page.evaluate<string | null>(`window.sessionStorage.getItem(${JSON.stringify(SAVE_KEY)})`)).toBeNull();

    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#downloadReplay').click()]);
    const file = testInfo.outputPath('tester.replay.json');
    await download.saveAs(file);
    const replay = JSON.parse(readFileSync(file, 'utf8')) as { header: { cheats?: boolean; flags: string } };
    expect(replay.header.cheats).toBe(true);
    expect(replay.header.flags).toContain('testerCapture');

    // Keep cheat progress writes to the real save (same page: the save from the win above is level-up input).
    await goToHash(page, '#garrison');
    await openPanel(page);
    page.once('dialog', (d) => void d.accept());
    await page.locator('#tester-opt-keepProgress').check();
    await expect(page.locator('#testerBadge')).toContainText('keeping progress');
    await page.locator('#tester-level-level-to-5').click();
    await expect(page.locator('#testerStatus')).toHaveText('Level to 5: done.');
    await closePanel(page);
    expect((await storedSave(page)).garrison[0]?.experience).toBe(5);

    await startBattle(page, BATTLE);
    await openPanel(page);
    await page.locator('#tester-opt-godMode').check();
    await page.locator('#tester-cheat-enemyHp25').click();
    await closePanel(page);
    const [hero] = await characters(page, 0);
    const [enemy] = await characters(page, 1);
    await arena(page, `a.setHp(${String(hero?.id)}, 1); a.step(1);`);
    expect((await characters(page, 0))[0]?.hp).toBe(hero?.maxHp);
    expect((await characters(page, 1))[0]?.hp).toBeCloseTo((enemy?.maxHp ?? 0) * 0.25, 5);

    // God mode off: the scripted opponent must hurt an idle player over 3000 ticks = 60 s of game time (the old RandomBot often never did).
    await openPanel(page);
    await page.locator('#tester-opt-godMode').uncheck();
    await closePanel(page);
    await arena(page, `a.stepLive(3000);`);
    const after = (await characters(page, 0))[0];
    expect(after?.hp ?? 0).toBeLessThan(hero?.maxHp ?? 0);
    expect(errors).toEqual([]);
  });

  test('the pause dialog reaches the tester options; Escape closes only the panel, and Shift-Q wins once cheats are on', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    // No `manual=1`: manual stepping pauses with the user reason, which would make the first Shift-P a resume.
    await page.goto('/?seed=7&cheats=1');
    await newGameToGarrison(page);
    await startBattle(page, BATTLE);
    await page.keyboard.press('Shift+P');
    await expect(page.locator('#pauseOverlay')).toBeVisible();
    await page.locator('#pauseTester').click();
    await expect(page.locator('#testerPanel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#testerPanel')).toHaveCount(0);
    await expect(page.locator('#pauseOverlay')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#pauseOverlay')).toBeHidden();
    // Legacy Shift-Q (I win) works in tester mode.
    await page.keyboard.press('Shift+Q');
    await arena(page, `a.step(1);`);
    await waitForRoute(page, '#victory');
    expect(errors).toEqual([]);
  });
});
