// TEMPORARY (firefox-safari-fight-check-1227): a player's first visit on Firefox or WebKit. Removed before the idea is done.
import { expect, test, type Page } from '@playwright/test';
import { frames, waitFor, waitForArena } from './support/wait';

const ENGINE = (process.env['TTE_E2E_ENGINE'] ?? 'firefox') as 'firefox' | 'webkit' | 'chromium';
// The configured launch args are Chromium's (SwiftShader); the other engines get none.
const FORCE_GL = process.env['TTE_E2E_GLFORCE'] === '1';
const GL_PREFS = { 'webgl.force-enabled': true, 'webgl.disabled': false, 'webgl.forbid-software': false, 'webgl.out-of-process': false };
const GL_ENV = { ...(process.env as Record<string, string>), LIBGL_ALWAYS_SOFTWARE: '1' };
test.use({ browserName: ENGINE, launchOptions: { args: [], ...(FORCE_GL ? { firefoxUserPrefs: GL_PREFS, env: GL_ENV } : {}) } });
const DESC = `(() => { const e = document.activeElement; if (!e) return 'null'; return e.tagName + (e.id ? '#' + e.id : '') + (e.className ? '.' + String(e.className).split(' ').join('.') : '') + ' "' + (e === document.body ? '' : (e.textContent || '').trim().slice(0, 30)) + '"'; })()`;

const ACTIVE = `(() => { const e = document.activeElement; if (!e || e === document.body) return ''; const label = e.labels && e.labels[0] ? e.labels[0].textContent : ''; return (e.getAttribute('aria-label') || label || e.textContent || '').trim().slice(0, 60); })()`;
const say = (m: string): void => {
  process.stdout.write(`[${ENGINE}] ${m}\n`);
};

async function shot(page: Page, name: string): Promise<void> {
  const dir = process.env['SHOT_DIR'];
  if (dir) await page.screenshot({ path: `${dir}/${ENGINE}-${name}.png` });
}

async function tabTo(page: Page, text: string, max = 80): Promise<void> {
  const seen: string[] = [];
  for (let i = 0; i < max; i++) {
    const now = await page.evaluate<string>(ACTIVE);
    if (now.startsWith(text)) return;
    seen.push(now);
    await page.keyboard.press('Tab');
    await frames(page);
  }
  throw new Error(`Tab never reached "${text}"; saw: ${seen.join(' | ')}`);
}

const route = (page: Page, hash: string): Promise<void> => waitFor(page, `route ${hash}`, `window.__TTE__ && window.__TTE__.state().mountedRoute === ${JSON.stringify(hash)}`);

test(`first visit on ${ENGINE}: menu, a Versus fight to its result, a setting kept`, async ({ page }) => {
  test.setTimeout(900_000);
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`console.${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.stack ?? e.message}`));
  page.on('requestfailed', (r) => problems.push(`requestfailed: ${new URL(r.url()).pathname} ${r.failure()?.errorText ?? ''}`));
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`http ${String(r.status())}: ${new URL(r.url()).pathname}`);
  });
  const report = (): void => {
    say(`problems so far (${String(problems.length)}):`);
    for (const p of [...new Set(problems)].slice(0, 60)) say(`  ${p.slice(0, 400)}`);
  };

  try {
    const t0 = Date.now();
    await page.goto('/');
    await page.getByRole('heading', { level: 1, name: 'Taming the Elements' }).waitFor();
    say(`menu up after ${String(Date.now() - t0)} ms; ${await page.evaluate<string>('navigator.userAgent')}`);
    say(await page.evaluate<string>(`(() => { const g = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl'); return 'webgl: ' + (g ? String(g.getParameter(g.RENDERER)) : 'NONE') + '; indexedDB ' + typeof indexedDB + '; AudioContext ' + typeof AudioContext; })()`));
    await frames(page);
    await shot(page, '1-menu');
    say(`focused on load: ${await page.evaluate<string>(ACTIVE)}`);
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp']) {
      await page.keyboard.press(key);
      await frames(page);
      say(`after ${key}: ${await page.evaluate<string>(ACTIVE)}`);
    }
    await tabTo(page, 'Versus');
    await page.keyboard.press('Enter');
    await route(page, '#versus');
    await page.getByRole('button', { name: 'Fight!' }).waitFor();
    await shot(page, '2-versus');

    const fight = page.getByRole('button', { name: 'Fight!' });
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press('Tab');
      await frames(page);
      say(`versus Tab ${String(i + 1)}: ${await page.evaluate<string>(DESC)}`);
    }
    for (let i = 0; i < 4 && !(await fight.isEnabled()); i++) {
      await tabTo(page, 'Random');
      await page.keyboard.press('Enter');
      await frames(page);
    }
    await expect(fight).toBeEnabled();
    await tabTo(page, 'Fight!', 40).catch(async (e: unknown) => {
      say(`KEYBOARD FAULT: ${String(e).slice(0, 200)}`);
      problems.push('keyboard: Tab never reached Fight!');
      await fight.focus();
    });
    const t1 = Date.now();
    await page.keyboard.press('Enter');
    const playFight = async (): Promise<void> => {
    await waitForArena(page, { timeout: 60_000 }).catch(async (e: unknown) => {
      await shot(page, '3-fight-failed');
      say(`on screen: ${(await page.locator('body').innerText()).split('\n').join(' ').slice(0, 400)}`);
      throw e;
    });
    say(`arena ready after ${String(Date.now() - t1)} ms`);

    const results = page.locator('#arcadeResults');
    const started = Date.now();
    const tick0 = await page.evaluate<number>('window.__TTE__.arena.tick');
    let held = '';
    let nextLog = 0;
    let shots = 0;
    for (let i = 0; Date.now() - started < 600_000; i++) {
      if (await results.isVisible()) break;
      const s = await page.evaluate<{ tick: number; me?: { x: number; hp: number }; foe?: { x: number; hp: number } } | null>(
        `(() => { const a = window.__TTE__.arena; if (!a) return null; const c = a.characters(); return { tick: a.tick, me: c.find((h) => h.team === 0), foe: c.find((h) => h.team === 1) }; })()`,
      );
      if (s?.me && s.foe) {
        const dx = s.foe.x - s.me.x;
        const want = Math.abs(dx) > 90 ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : '';
        if (want !== held) {
          if (held) await page.keyboard.up(held);
          if (want) await page.keyboard.down(want);
          held = want;
        }
        if (Date.now() - started > nextLog) {
          say(`t+${String(Math.round((Date.now() - started) / 1000))}s tick ${String(s.tick)} me x=${String(Math.round(s.me.x))} hp=${String(s.me.hp)} foe x=${String(Math.round(s.foe.x))} hp=${String(s.foe.hp)}`);
          nextLog += 10_000;
          if (shots < 2 && s.tick > 150) await shot(page, `3-fight-${String(++shots)}`);
        }
      }
      const key = i % 11 === 10 ? 'KeyX' : i % 7 === 6 ? 'Enter' : 'Space';
      await page.keyboard.down(key);
      await frames(page);
      await page.keyboard.up(key);
      await frames(page);
    }
    if (held) await page.keyboard.up(held);
    const wall = (Date.now() - started) / 1000;
    await expect(results).toBeVisible();
    await waitFor(page, 'Phaser teardown settled', 'window.__TTE__.settled()');
    say(`result after ${String(Math.round(wall))} s (first tick ${String(tick0)}): ${(await results.innerText()).replace(/\s+/g, ' ').slice(0, 300)}`);
    await shot(page, '4-result');
    say(`focused on result: ${await page.evaluate<string>(ACTIVE)}`);
    await tabTo(page, 'Main Menu');
    await page.keyboard.press('Enter');
    await route(page, '#main');
    };
    const freshMenu = async (): Promise<void> => {
      await page.goto('/#main');
      await page.reload();
      await route(page, '#main');
    };
    await playFight().catch(async (e: unknown) => {
      say(`FIGHT NOT PLAYED: ${String(e).slice(0, 200)}`);
      problems.push('fight: not played to the result screen');
      await freshMenu();
    });

    await tabTo(page, 'World Tour');
    await page.keyboard.press('Enter');
    await route(page, '#play');
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      await frames(page);
      say(`tour Tab ${String(i + 1)}: ${await page.evaluate<string>(DESC)}`);
    }
    await shot(page, '2b-tour');
    await freshMenu();

    await tabTo(page, 'Settings');
    await page.keyboard.press('Enter');
    await route(page, '#settings');
    const motion = page.getByLabel('Reduce motion');
    await motion.waitFor();
    expect(await motion.isChecked()).toBe(false);
    const slider = page.locator('#menu input[type=range]').first();
    const before = await slider.inputValue();
    await slider.focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    const moved = await slider.inputValue();
    say(`volume slider ${before} -> ${moved}`);
    expect(moved).not.toBe(before);
    await tabTo(page, 'Reduce motion');
    await page.keyboard.press('Space');
    expect(await motion.isChecked()).toBe(true);
    await tabTo(page, 'Save');
    await page.keyboard.press('Enter');
    await route(page, '#main');
    await page.reload();
    await route(page, '#main');
    await tabTo(page, 'Settings');
    await page.keyboard.press('Enter');
    await route(page, '#settings');
    await motion.waitFor();
    await shot(page, '5-settings-after-reload');
    say(`after reload: reduce motion ${String(await motion.isChecked())}, volume ${await slider.inputValue()}`);
    expect(await motion.isChecked()).toBe(true);
    expect(await slider.inputValue()).toBe(moved);
  } finally {
    report();
  }
  expect(problems.filter((p) => !p.startsWith('console.warning'))).toEqual([]);
});
