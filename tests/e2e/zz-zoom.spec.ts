import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { START } from './parity/helpers';
import { waitFor } from './support/wait';

// TEMPORARY picture spec (menus-at-big-zoom-and-forced-colours-1228): run once on the PC, look, delete. It asserts nothing about
// layout; it saves shots and prints the measured numbers.
const DIR = process.env['SHOT_DIR'] ?? '.scratch/headless-shots';
const SIZES = [
  { width: 640, height: 360 },
  { width: 910, height: 512 },
  { width: 960, height: 600 },
  { width: 1280, height: 720 },
];

async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  await page.screenshot({ path: `${DIR}/${name}.png` });
}

async function forcedShots(page: Page, name: string): Promise<void> {
  for (const colorScheme of ['dark', 'light'] as const) {
    await page.emulateMedia({ forcedColors: 'active', colorScheme });
    await shot(page, `${name}-forced-${colorScheme}`);
  }
  await page.emulateMedia({ forcedColors: 'none' });
}

test('headings in forced colours', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 640, height: 360 });
  for (const route of ['main', 'settings', 'help', 'about']) {
    await page.goto(`${START}#${route}`);
    await page.locator('#menu h1').first().waitFor();
    await shot(page, `${route}-640-normal`);
    await forcedShots(page, `${route}-640`);
  }
});

test('tour stage card: pips and scroll', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${START}&ff=arcade#tour`);
  await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
  await page.getByLabel('Hero 2').selectOption('rokcore');
  await page.getByLabel('Hero 3').selectOption('curomo');
  await page.getByRole('button', { name: 'Start tour' }).click();
  await expect(page.locator('#tourStage .tsPips i').first()).toBeVisible();
  await waitFor(page, 'tour stage stylesheets loaded', `['tourSelectCss', 'tourStageFitCss'].every((id) => !!document.getElementById(id)?.sheet)`);
  for (const vp of SIZES) {
    await page.setViewportSize(vp);
    const tag = `tour-stage-${String(vp.width)}x${String(vp.height)}`;
    const m = await page.evaluate<string>(`(() => {
      const c = document.querySelector('#tourStage');
      const f = document.querySelector('#tourFight').getBoundingClientRect();
      return JSON.stringify({ scrollH: c.scrollHeight, clientH: c.clientHeight, fightBottom: Math.round(f.bottom), innerH: innerHeight });
    })()`);
    console.log(`${tag} ${m}`);
    await shot(page, `${tag}-normal`);
    await forcedShots(page, tag);
  }
});

// The dock needs a live match, so the shot builds the same elements as buildDock() (online-chat-view.ts) with a full log.
const DOCK = `<button type="button" class="chat-toggle">Chat</button><div class="chat-panel" id="chatPanel">
<div class="chat-head"><label class="chat-filter"><input type="checkbox" checked><span>Hide rude words</span></label><button type="button" class="chat-mute" aria-pressed="true">Mute opponent</button></div>
<div class="chat-log">${Array.from({ length: 12 }, (_, i) => `<p class="chat-line">Opponent: line ${String(i)}</p>`).join('')}</div>
<div class="chat-emotes">${['GG', 'Nice!', 'Rematch?', 'Well played', 'Good luck', 'Thanks'].map((t) => `<button type="button" class="chat-emote">${t}</button>`).join('')}</div>
<div class="chat-row"><input type="text" class="chat-input"><button type="button" class="chat-send">Send</button></div>
<span class="chat-count">0/200</span><div class="chat-note">Chat is on.</div></div>`;

test('online chat panel in a short window', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto(`${START}#main`);
  await page.locator('#menu h1').first().waitFor();
  await page.addStyleTag({ path: 'src/ui/styles/online-chat.css' });
  await page.evaluate(`(() => {
    const d = document.createElement('div');
    d.className = 'chat-dock';
    d.innerHTML = ${JSON.stringify(DOCK)};
    document.body.append(d);
  })()`);
  const top = await page.evaluate<number>(`Math.round(document.querySelector('.chat-toggle').getBoundingClientRect().top)`);
  console.log(`chat button top ${String(top)} (below 0 means out of the window)`);
  await shot(page, 'chat-640-normal');
  await forcedShots(page, 'chat-640');
});
