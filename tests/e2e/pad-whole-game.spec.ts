import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { framesN, waitFor, waitForArena } from './support/wait';

// TEMPORARY (controller-whole-game-1227): one continuous gamepad-only session. No keyboard, no mouse after load.

const A = 0, B = 1, RB = 5, LT = 6, START = 9, DOWN = 13, LEFT = 14, RIGHT = 15;
const UP = 12;

const PAD_SCRIPT = `
  window.__pad = { connected: true, buttons: new Array(17).fill(false), axes: [0, 0, 0, 0] };
  const snap = () => ({ index: 0, id: 'Test pad (STANDARD GAMEPAD)', connected: true, mapping: 'standard', axes: window.__pad.axes.slice(),
    buttons: window.__pad.buttons.map((p) => ({ pressed: p, touched: p, value: p ? 1 : 0 })) });
  navigator.getGamepads = () => [window.__pad.connected ? snap() : null, null, null, null];
  window.__padPlug = (on) => {
    const gamepad = snap();
    window.__pad.connected = on;
    const e = new Event(on ? 'gamepadconnected' : 'gamepaddisconnected');
    Object.defineProperty(e, 'gamepad', { value: gamepad });
    window.dispatchEvent(e);
  };
`;

const FOCUS = `(() => { const e = document.activeElement; if (!e || e === document.body) return 'BODY';
  const s = getComputedStyle(e); const r = e.getBoundingClientRect();
  return [e.tagName, e.id, String(e.className).slice(0, 40), (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 40),
    'outline=' + s.outlineStyle + ' ' + s.outlineWidth, 'shadow=' + (s.boxShadow === 'none' ? 'none' : 'yes'), 'fv=' + e.matches(':focus-visible'),
    'inView=' + (r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth)].join(' | '); })()`;

const label = (text: string): string => `(document.activeElement.getAttribute('aria-label') || document.activeElement.textContent || '').trim().startsWith(${JSON.stringify(text)})`;

test('TEMP: a gamepad-only session from menu to result', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  const errors = collectErrors(page);
  const problems: string[] = [];
  let shotNo = 0;

  const log = (m: string): void => { console.log(`PADLOG ${m}`); };
  const bad = (m: string): void => { problems.push(m); log(`PROBLEM ${m}`); };
  const ev = <T>(expr: string): Promise<T> => page.evaluate<T>(expr);
  const hold = (b: number, on: boolean): Promise<unknown> => ev(`window.__pad.buttons[${String(b)}] = ${String(on)}`);
  const axis = (i: number, v: number): Promise<unknown> => ev(`window.__pad.axes[${String(i)}] = ${String(v)}`);
  const press = async (b: number, frames = 3): Promise<void> => {
    await hold(b, true);
    await framesN(page, frames);
    await hold(b, false);
    await framesN(page, 3);
  };
  const shot = async (name: string): Promise<void> => {
    shotNo += 1;
    const n = String(shotNo).padStart(2, '0');
    await page.screenshot({ path: `.scratch/shots/${n}-${name}.png` });
    log(`shot ${n}-${name} route=${await ev<string>(`location.hash`)} focus=${await ev<string>(FOCUS)}`);
  };
  /** Presses `b` until the focused element satisfies `pred`. */
  const seek = async (b: number, pred: string, what: string, max = 40): Promise<boolean> => {
    const seen: string[] = [];
    for (let i = 0; i <= max; i++) {
      if (await ev<boolean>(`!!document.activeElement && document.activeElement !== document.body && ${pred}`)) return true;
      if (i === max) break;
      await press(b);
      const f = await ev<string>(FOCUS);
      if (f === 'BODY' && i > 0) bad(`focus lost to BODY while seeking ${what}`);
      seen.push(f.split(' | ').slice(0, 4).join('/'));
    }
    bad(`never reached ${what} with button ${String(b)}; visited ${seen.slice(0, 20).join(' ;; ')}`);
    return false;
  };
  /** Presses `b` until the page satisfies `pred` (the menus ignore presses for half a second after a fight). */
  const pressFor = async (b: number, pred: string, what: string, max = 8): Promise<boolean> => {
    for (let i = 0; i < max; i++) {
      if (await ev<boolean>(pred)) return true;
      await press(b);
      try {
        await waitFor(page, what, pred, { timeout: i < 2 ? 2500 : 5000 });
        if (i > 0) log(`${what}: needed ${String(i + 1)} presses`);
        return true;
      } catch {
        log(`${what}: press ${String(i + 1)} did nothing; focus=${await ev<string>(FOCUS)}`);
      }
    }
    bad(`${what}: nothing happened after ${String(max)} presses`);
    return false;
  };
  const step = async (name: string, run: () => Promise<void>): Promise<void> => {
    log(`--- ${name}`);
    try {
      await run();
    } catch (e) {
      bad(`${name}: ${String(e).split('\n').slice(0, 6).join(' / ')}`);
      await shot(`error-${name.replace(/\W+/g, '-')}`).catch(() => undefined);
    }
  };
  const route = (h: string): string => `window.__TTE__.state().mountedRoute === ${JSON.stringify(h)}`;
  const tickPast = (t: number): Promise<void> => waitFor(page, `tick ${String(t)}`, `window.__TTE__.arena && window.__TTE__.arena.tick > ${String(t)}`, { timeout: 60_000 });
  const waitTicks = async (n: number): Promise<void> => { await tickPast((await ev<number>(`window.__TTE__.arena.tick`)) + n); };
  const me = (): Promise<{ id: number; x: number; y: number; hp: number; maxHp: number; team: number }[]> => ev(`window.__TTE__.arena.characters()`);
  const myX = async (): Promise<number> => (await me()).find((c) => c.team === 0)?.x ?? Number.NaN;
  const keepAlive = (): Promise<unknown> => ev(`(() => { const a = window.__TTE__.arena; for (const c of a.characters()) if (c.hp > 0) a.setHp(c.id, c.maxHp); })()`);
  const slots = (): Promise<string> => ev(`window.__TTE__.arena.actionSlots().map((s) => s.label + (s.disabled ? '(off)' : '') + (s.note ? '[' + s.note + ']' : '')).join(' ')`);

  await page.addInitScript(PAD_SCRIPT);
  await page.goto('/?seed=7');
  await waitFor(page, 'app ready', `window.__TTE__ && window.__TTE__.ready === true`);
  await waitFor(page, 'menu', `!!document.querySelector('.mainMenuList button')`);

  await step('main menu', async () => {
    await framesN(page, 5);
    await shot('menu');
    await seek(DOWN, label('Versus'), 'Versus on the menu');
    await shot('menu-versus-focused');
    for (const want of ['Online', 'Settings', 'Help']) await seek(DOWN, label(want), want);
    await shot('menu-help-focused');
    await seek(UP, label('Versus'), 'Versus back up');
    await pressFor(A, route('#versus'), 'open Versus');
  });

  await step('versus picker', async () => {
    await framesN(page, 10);
    await press(A);
    await pressFor(START, `window.__TTE__.scene === 'Arena'`, 'start the Versus fight');
  });

  await step('fight start', async () => {
    await waitForArena(page);
    await shot('fight-intro');
    await waitFor(page, 'first-run card shown', `(() => { const c = document.getElementById('firstRunHint'); return !!c && !c.classList.contains('firstRunWait'); })()`, { timeout: 20_000 })
      .then(async () => {
        log(`card: ${await ev<string>(`document.getElementById('firstRunHint')?.textContent ?? ''`)}`);
        await shot('fight-first-run-card');
      })
      .catch(() => { log('no first-run card seen'); });
    await tickPast(110);
  });

  await step('move', async () => {
    await keepAlive();
    const dx = async (on: () => Promise<unknown>, off: () => Promise<unknown>): Promise<number> => {
      await keepAlive();
      const x = await myX();
      await on();
      await waitTicks(25);
      await off();
      await waitTicks(10);
      return (await myX()) - x;
    };
    // Away from the foe first: walking into it is pushed back by its hits.
    const padLeft = await dx(() => hold(LEFT, true), () => hold(LEFT, false));
    const right = await dx(() => hold(RIGHT, true), () => hold(RIGHT, false));
    const left = await dx(() => axis(0, -1), () => axis(0, 0));
    const stickRight = await dx(() => axis(0, 1), () => axis(0, 0));
    log(`move: d-pad left dx=${String(padLeft)} right dx=${String(right)} stick left dx=${String(left)} right dx=${String(stickRight)}`);
    if (!(padLeft < 0)) bad(`d-pad left did not move the hero left (dx ${String(padLeft)})`);
    if (!(right > 0)) bad(`d-pad right did not move the hero right (dx ${String(right)})`);
    if (!(left < 0)) bad(`left stick did not move the hero left (dx ${String(left)})`);
  });

  await step('guard', async () => {
    await waitTicks(100);
    await keepAlive();
    await hold(LT, true);
    let shields = 0;
    for (let i = 0; i < 12 && shields === 0; i++) {
      await waitTicks(5);
      const d = await ev<{ shields: number } | undefined>(`window.__TTE__.arena.defence()`);
      shields = d?.shields ?? 0;
      log(`guard sample ${String(i)}: ${JSON.stringify(d)} slots ${await slots()}`);
      if (shields > 0) await shot('fight-guard');
    }
    await hold(LT, false);
    if (shields === 0) bad('LT did not raise a guard shield');
  });

  const finish = async (tag: string): Promise<void> => {
    await ev(`window.__TTE__.arena.setRoundsWon(1, 0)`);
    await waitFor(page, `result screen (${tag})`, `(() => { if (document.getElementById('arcadeResults')) return true; const a = window.__TTE__.arena; if (a) for (const c of a.characters()) if (c.team === 1 && c.hp > 0) a.setHp(c.id, 0); return false; })()`, { timeout: 90_000 });
    await framesN(page, 40);
    await ev(`window.__TTE__.settled()`);
  };

  await step('result and rematch', async () => {
    await finish('first');
    await shot('result');
    log(`result text ${await ev<string>(`document.getElementById('arcadeResults').innerText.replace(/\\s+/g, ' ')`)}`);
    await pressFor(A, `window.__TTE__.scene === 'Arena' && !document.getElementById('arcadeResults')`, 'Rematch');
    await waitForArena(page);
    await tickPast(110);
    await shot('rematch-fight');
    await keepAlive();
    const x = await myX();
    await hold(LEFT, true);
    await waitTicks(25);
    await hold(LEFT, false);
    const moved = (await myX()) - x;
    log(`rematch: d-pad left dx=${String(moved)}`);
    if (!(moved < 0)) bad(`the pad does not move the hero in the rematch (dx ${String(moved)})`);
    await finish('second');
    await seek(RB, label('Main Menu'), 'Main Menu on the result');
    await pressFor(A, route('#main'), 'Main Menu');
    await framesN(page, 10);
  });

  await step('help', async () => {
    if (!(await ev<boolean>(route('#main')))) await ev(`location.hash = '#main'`);
    await framesN(page, 10);
    await seek(DOWN, label('Help'), 'Help on the menu');
    await pressFor(A, route('#help'), 'open Help');
    await framesN(page, 10);
  });

  await step('story', async () => {
    if (!(await ev<boolean>(route('#help')))) await ev(`location.hash = '#help'`);
    await framesN(page, 30);
    await seek(DOWN, label('Watch the story'), 'Watch the story in Help');
    await pressFor(A, `!!window.__TTE__.cinematic`, 'open the story');
    await framesN(page, 600);
    await shot('story-page-1');
    await press(A);
    await framesN(page, 420);
    await shot('story-after-a');
    await press(A);
    await framesN(page, 420);
    await shot('story-after-a-a');
    await pressFor(B, `!window.__TTE__.cinematic`, 'B leaves the story');
    await ev(`window.__TTE__.settled()`);
    await framesN(page, 30);
    await shot('after-story');
  });

  expect(errors).toEqual([]);
  expect(problems).toEqual([]);
});

test('TEMP: a gamepad player new to the game reads pad buttons on the World Tour stage card', async ({ page }) => {
  test.setTimeout(5 * 60_000);
  await page.addInitScript(PAD_SCRIPT);
  await page.goto('/?seed=7');
  await waitFor(page, 'menu', `window.__TTE__ && window.__TTE__.ready`);
  const ev = <T>(expr: string): Promise<T> => page.evaluate<T>(expr);
  const press = async (b: number): Promise<void> => {
    await ev(`window.__pad.buttons[${String(b)}] = true`);
    await framesN(page, 3);
    await ev(`window.__pad.buttons[${String(b)}] = false`);
    await framesN(page, 40);
  };
  await framesN(page, 40);
  await press(0); // the menu opens with World Tour focused
  await waitFor(page, 'World Tour', `location.hash === '#play' && !!document.querySelector('.rosterPick')`);
  for (let i = 0; i < 3; i++) {
    await press(0);
    await press(15);
  }
  await press(9);
  await waitFor(page, 'stage card', `!!document.getElementById('tourStage')`);
  await framesN(page, 20);
  await page.screenshot({ path: '.scratch/shots/90-tour-stage-card-new-player.png' });
  console.log(`PADLOG tour card keys: ${await ev<string>(`[...document.querySelectorAll('#tourStage kbd')].map((k) => k.textContent).join(' ')`)}`);
});
