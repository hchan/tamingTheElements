// TEMPORARY (changed-texts-fit-1228): measures and pictures the screens whose words changed. Removed in a later commit.
import { writeFileSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { collectErrors, START } from './parity/helpers';
import { waitFor, waitForArena } from './support/wait';

const MEASURE = `((sel) => {
  const root = document.querySelector(sel);
  if (!root) return [{ kind: 'no-root', what: sel }];
  const W = document.documentElement.clientWidth;
  const out = [];
  const vis = (e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && !e.closest('.srOnly');
  const name = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\\s+/).join('.') : '');
  const say = (e) => (e.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 70);
  const add = (kind, e, extra) => out.push({ kind, what: name(e), text: say(e), ...extra });
  const de = document.documentElement;
  if (de.scrollWidth > de.clientWidth + 1) out.push({ kind: 'page-hscroll', what: String(de.scrollWidth) + '>' + String(de.clientWidth) });
  const els = [root, ...root.querySelectorAll('*')].filter((e) => e instanceof HTMLElement && vis(e));
  for (const e of els) {
    const s = getComputedStyle(e);
    if (s.display === 'inline' || e.tagName === 'SELECT' || e.tagName === 'INPUT') continue;
    if (e.clientWidth > 2 && e.scrollWidth > e.clientWidth + 1) add('overflow-x', e, { by: e.scrollWidth - e.clientWidth, ox: s.overflowX });
    if (e.clientHeight > 2 && e.scrollHeight > e.clientHeight + 1 && s.overflowY !== 'visible') add('overflow-y', e, { by: e.scrollHeight - e.clientHeight, oy: s.overflowY });
  }
  const texts = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const p = n.parentElement;
    if (!p || !n.textContent.trim() || p.closest('option, select, style, script') || !vis(p)) continue;
    const r = document.createRange();
    r.selectNodeContents(n);
    const rects = [...r.getClientRects()].filter((q) => q.width > 1 && q.height > 1);
    if (rects.length === 0) continue;
    texts.push({ n, p, rects });
    for (const q of rects) {
      if (q.left < -1 || q.right > W + 1) add('off-window-x', p, { left: Math.round(q.left), right: Math.round(q.right) });
      for (let a = p; a && a !== root.parentElement; a = a.parentElement) {
        const s = getComputedStyle(a);
        const b = a.getBoundingClientRect();
        const clips = s.overflowX === 'hidden' || s.overflowX === 'clip' || s.overflowY === 'hidden' || s.overflowY === 'clip';
        const boxed = a.matches('button, a.menuButton, kbd') || parseFloat(s.borderLeftWidth) > 0 || !/rgba\\(0, 0, 0, 0\\)|transparent/.test(s.backgroundColor);
        if ((clips || boxed) && s.display !== 'inline') {
          if (q.left < b.left - 1.5 || q.right > b.right + 1.5 || q.top < b.top - 4 || q.bottom > b.bottom + 4) add(clips ? 'clipped' : 'outside-box', p, { box: name(a) });
        }
        if (s.overflowX === 'auto' || s.overflowY === 'auto' || s.overflowY === 'scroll') break;
      }
    }
    // A word split over two lines.
    for (const m of n.textContent.matchAll(/[^\\s\\-/]+/g)) {
      const w = document.createRange();
      w.setStart(n, m.index);
      w.setEnd(n, m.index + m[0].length);
      const tops = [...w.getClientRects()].filter((q) => q.width > 1).map((q) => q.top);
      if (tops.length > 1 && Math.max(...tops) - Math.min(...tops) > 4) add('broken-word', p, { word: m[0] });
    }
  }
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      const A = texts[i], B = texts[j];
      const hit = A.rects.some((a) => B.rects.some((b) => {
        const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        return ix > 2 && iy > Math.max(3, 0.3 * Math.min(a.height, b.height));
      }));
      if (hit) out.push({ kind: 'overlap', what: name(A.p) + ' / ' + name(B.p), text: say(A.p).slice(0, 40) + ' / ' + say(B.p).slice(0, 40) });
    }
  }
  const chips = 'button, a.menuButton, kbd, summary, th, .heroQuirk, .helpDoneChip, .heroKey, .guideKey, .tsTag, .heroLessonDone, .heroTileDone, .heroStyle, .helpJumpBtn';
  for (const c of root.querySelectorAll(chips)) {
    if (!(c instanceof HTMLElement) || !vis(c)) continue;
    const lines = [];
    for (const t of texts.filter((t) => c.contains(t.p))) for (const q of t.rects) {
      const mid = q.top + q.height / 2;
      if (!lines.some((y) => Math.abs(y - mid) < q.height * 0.7)) lines.push(mid);
    }
    if (lines.length > 1) add('chip-lines', c, { lines: lines.length, w: Math.round(c.getBoundingClientRect().width) });
  }
  const seen = new Set();
  return out.filter((f) => { const k = JSON.stringify(f); if (seen.has(k)) return false; seen.add(k); return true; });
})`;

interface Finding { readonly kind: string; readonly what: string; readonly text?: string }

class Log {
  readonly lines: string[] = [];
  private readonly seen = new Map<string, string>();
  constructor(private readonly page: Page, private readonly info: TestInfo, private readonly tag: string) {}

  note(text: string): void {
    this.lines.push(`NOTE ${this.tag} ${text}`);
    console.log(`NOTE ${this.tag} ${text}`);
  }

  async look(screen: string, sel: string, shot: 'page' | 'element' | 'window' = 'page'): Promise<void> {
    await this.page.evaluate(`document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))`);
    const found = await this.page.evaluate<Finding[]>(`${MEASURE}(${JSON.stringify(sel)})`);
    for (const f of found) {
      const key = JSON.stringify(f);
      if (this.seen.has(key)) continue;
      this.seen.set(key, screen);
      this.lines.push(`${this.tag} ${screen} ${key}`);
      console.log(`FIND ${this.tag} ${screen} ${key}`);
    }
    const path = this.info.outputPath(`${this.tag}-${screen}.png`);
    if (shot === 'element') await this.page.locator(sel).first().screenshot({ path, animations: 'disabled' });
    else await this.page.screenshot({ path, fullPage: shot === 'page', animations: 'disabled' });
  }

  save(): void {
    writeFileSync(this.info.outputPath(`${this.tag}-findings.txt`), this.lines.join('\n') + '\n');
  }
}

/** New players start at Largest; `medium` is the smaller preset Settings calls its default. */
async function medium(page: Page): Promise<void> {
  await page.goto(`${START}#settings`);
  await page.getByLabel('Medium', { exact: true }).check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await waitFor(page, 'settings saved', `window.location.hash === '#main'`);
}

async function visit(page: Page, url: string, ready: string): Promise<void> {
  await page.goto('about:blank');
  await page.goto(url);
  await page.locator(ready).first().waitFor();
  await page.evaluate(`window.__TTE__.settled()`);
}

/** Every hero's panel with Details and the lesson block open, shown by hovering its tile. */
async function heroPanels(page: Page, log: Log, screen: string, scope: string): Promise<void> {
  const tiles = page.locator(`${scope} .heroGrid .heroTile`);
  const count = await tiles.count();
  log.note(`${screen}: ${String(count)} heroes`);
  // The panel stays hidden until the player's first own pick.
  await tiles.first().click();
  await page.locator(`${scope} .heroPanel`).waitFor();
  for (let i = 0; i < count; i++) {
    await tiles.nth(i).hover();
    await page.evaluate(`document.querySelectorAll(${JSON.stringify(`${scope} .heroPanel details`)}).forEach((d) => { d.open = true; })`);
    const hero = await tiles.nth(i).getAttribute('data-hero');
    await log.look(`${screen}-hero-${String(hero)}`, `${scope} .heroPanel`, 'element');
    const m = await page.evaluate<string>(`(() => { const p = document.querySelector(${JSON.stringify(`${scope} .heroPanel`)}); const s = getComputedStyle(p); return 'panel h=' + p.clientHeight + ' sh=' + p.scrollHeight + ' oy=' + s.overflowY + ' pageH=' + document.documentElement.scrollHeight + ' win=' + innerHeight; })()`);
    if (i === 0) log.note(`${screen}: ${m}`);
  }
  await log.look(`${screen}-whole`, '#menu');
}

/** True when the control can be scrolled into the window and nothing lies over its middle. */
async function reachable(page: Page, log: Log, sel: string): Promise<void> {
  const before = await page.evaluate<string>(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return 'top=' + Math.round(r.top) + ' bottom=' + Math.round(r.bottom) + ' win=' + innerHeight + ' scrollY=' + Math.round(scrollY); })()`);
  await page.locator(sel).scrollIntoViewIfNeeded();
  const hit = await page.evaluate<boolean>(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return b === e || b.contains(e); })()`);
  log.note(`reachable ${sel}: ${String(hit)} (${before})`);
}

const emit = (page: Page, detail: string): Promise<unknown> => page.evaluate(`window.dispatchEvent(new CustomEvent('tte:sim-event', { detail: ${detail} }))`);

for (const [width, height] of [[1280, 720], [1920, 1080]] as const) {
  for (const size of ['largest', 'medium'] as const) {
    const tag = `${String(width)}x${String(height)}-${size}`;

    test(`menus ${tag}`, async ({ page }, info) => {
      test.setTimeout(600_000);
      const errors = collectErrors(page);
      await page.setViewportSize({ width, height });
      if (size === 'medium') await medium(page);
      const log = new Log(page, info, tag);

      await visit(page, `${START}#help`, '.helpColumns');
      log.note(`ui-scale=${await page.evaluate<string>(`getComputedStyle(document.documentElement).getPropertyValue('--ui-scale')`)} help default height=${String(await page.evaluate<number>('document.documentElement.scrollHeight'))}`);
      await log.look('help-default', '#menu', 'window');
      await page.evaluate(`document.querySelectorAll('#menu details').forEach((d) => { d.open = true; })`);
      await waitFor(page, 'late help parts', `!document.querySelector('.helpColumns').textContent.includes('Loading')`);
      await log.look('help-open', '#menu');
      for (const id of ['helpLessonsHeading', 'helpMovesHeading', 'helpModesHeading', 'helpArenaHeading', 'helpPickerHeading', 'helpBoardHeading', 'helpControlsHeading']) {
        await page.locator(`section[aria-labelledby="${id}"]`).screenshot({ path: info.outputPath(`${tag}-help-${id}.png`), animations: 'disabled' });
      }

      await visit(page, `${START}#guide`, '.guidePage');
      await log.look('guide', '#menu');

      await visit(page, `${START}&ff=arcade#arcade`, '.heroGrid .heroTile');
      await log.look('versus-first', '#menu', 'window');
      await heroPanels(page, log, 'versus', '#menu');
      await reachable(page, log, '.vsFight');
      await log.look('versus-at-fight', '#menu', 'window');

      await visit(page, `${START}&ff=arcade#tour`, '#tourPick .heroTile');
      await log.look('tour-intro', '#menu', 'window');
      await heroPanels(page, log, 'tour', '#tourPick');

      await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
      await page.locator('#tourChallenges').click();
      await page.locator('#tourChallengesCard').waitFor();
      await log.look('challenges', '#menu');
      await page.locator('#tourChallengesBack').click();
      await page.getByLabel('Hero 1 (lead)').selectOption('fiara');
      await page.getByLabel('Hero 2').selectOption('rokcore');
      await page.getByLabel('Hero 3').selectOption('curomo');
      await reachable(page, log, '#tourStart');
      await page.locator('#tourStart').click();
      await page.locator('#tourStage').waitFor();
      await page.evaluate(`window.__TTE__.settled()`);
      await log.look('tour-stage', '#menu');
      await visit(page, `${START}&ff=arcade#tour`, '#tourResume');
      await log.look('tour-resume', '#menu');
      await page.locator('#tourChallenges').click();
      await page.locator('#tourChallengesCard').waitFor();
      await log.look('challenges-from-resume', '#menu');
      log.save();
      expect(errors).toEqual([]);
    });

    test(`fights ${tag}`, async ({ page }, info) => {
      test.skip(size === 'largest', 'measured in the first run (new players start at Largest)');
      test.setTimeout(600_000);
      const errors = collectErrors(page);
      await page.setViewportSize({ width, height });
      if (size === 'medium') await medium(page);
      const log = new Log(page, info, tag);

      await page.goto('about:blank');
      await page.goto('/?seed=7&ff=arcade#arcade');
      await page.getByRole('button', { name: /^Fight/ }).click();
      await waitForArena(page);
      await page.keyboard.press('Escape');
      await page.locator('#pauseResume').waitFor();
      await log.look('pause', '.pauseDialog', 'window');
      await page.locator('#pauseGiveUp').click();
      await log.look('pause-giveup', '.pauseDialog', 'window');

      await page.goto('about:blank');
      await page.goto('/?seed=7#tutorial');
      await waitForArena(page);
      const title = page.locator('#tutorialTitle');
      const hits: Record<string, string[]> = {
        'Lesson 1': [`{ kind: 'hit', ability: 1 }`],
        'Lesson 2': [`{ kind: 'hit', ability: 258 }`],
        'Lesson 3': [`{ kind: 'super' }`],
        'Lesson 4': [`{ kind: 'hit', ability: 1 }`, `{ kind: 'hit', ability: 1 }`],
        'Lesson 5': [`{ kind: 'weather' }`],
        'Lesson 6': [`{ kind: 'cleanse' }`],
        'Lesson 8': [`{ kind: 'patch' }`, `{ kind: 'hit', ability: 1 }`],
        'Lesson 9': [`{ kind: 'patch' }`],
        'Lesson 10': [`{ kind: 'diverted' }`],
      };
      for (let n = 1; n <= 11; n++) {
        const lesson = `Lesson ${String(n)}`;
        await expect(title).toContainText(`${lesson}:`, { timeout: 60_000 });
        await page.locator('#tutorialCard').waitFor();
        await log.look(`lesson-${String(n).padStart(2, '0')}`, '#tutorialCard', 'window');
        if (n === 1) {
          await page.keyboard.press('Shift+P');
          await page.locator('#pauseResume').waitFor();
          await log.look('pause-lesson', '.pauseDialog', 'window');
          await page.locator('#pauseResume').click();
        }
        if (n === 11) break;
        const nextTitle = `Lesson ${String(n + 1)}:`;
        if (n === 7) {
          await page.keyboard.down('KeyQ');
          await expect(title).toContainText(nextTitle, { timeout: 60_000 });
          await page.keyboard.up('KeyQ');
          continue;
        }
        // A later lesson may restart the fight (new stage), so send the events again until the card moves on.
        await expect(async () => {
          if ((await title.textContent())?.includes(nextTitle)) return;
          if (n >= 9) {
            await page.keyboard.down('KeyD');
            await page.waitForTimeout(300);
            await page.keyboard.up('KeyD');
          }
          for (const d of hits[lesson] ?? []) await emit(page, d);
          await expect(title).toContainText(nextTitle, { timeout: 1_500 });
        }).toPass({ timeout: 90_000 });
      }

      await page.goto('about:blank');
      await page.goto('/?seed=7&ff=arcade#tutorial?hero=treenoc');
      await waitForArena(page);
      await page.locator('#tutorialCard').waitFor();
      await log.look('drill-treenoc', '#tutorialCard', 'window');
      log.save();
      expect(errors).toEqual([]);
    });
  }
}
