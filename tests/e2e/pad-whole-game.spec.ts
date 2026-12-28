import { expect, test } from '@playwright/test';
import { collectErrors } from './parity/helpers';
import { framesN, waitFor, waitForArena } from './support/wait';

// TEMPORARY (controller-whole-game-1227): one continuous gamepad-only session. No keyboard, no mouse after load.

const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, BACK = 8, START = 9, L3 = 10, R3 = 11, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15, HOME = 16;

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
const isId = (id: string): string => `document.activeElement.id === ${JSON.stringify(id)}`;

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
  const paused = `(() => { const o = document.getElementById('pauseOverlay'); return !!o && !o.hidden; })()`;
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
    await shot('versus');
    const cursor = `document.querySelector('.heroTile.vsCursor1')?.textContent`;
    const c0 = await ev<string>(cursor);
    await press(RIGHT);
    const c1 = await ev<string>(cursor);
    if (c0 === c1) bad(`picker: d-pad right did not move the hero cursor from ${c0}`);
    await seek(RB, `document.activeElement.getAttribute('role') === 'radio' && !!document.activeElement.closest('.settingsOption')?.querySelector('select[name="size"]')`, 'team size');
    await shot('versus-size-focused');
    await press(RIGHT);
    log(`size now ${await ev<string>(`document.querySelector('select[name="size"]').value`)}`);
    await shot('versus-size-2');
    await seek(RB, `!!document.activeElement.closest('.rosterPick')`, 'back to the hero grid');
    await press(A);
    await press(RIGHT);
    await press(A);
    await shot('versus-picked');
    log(`team rows ${await ev<string>(`[...document.querySelectorAll('.vsSide1 .tsRow')].map((r) => r.textContent).join(' / ')`)}`);
    await press(B);
    log(`after B rows ${await ev<string>(`[...document.querySelectorAll('.vsSide1 .tsRow')].map((r) => r.textContent).join(' / ')`)} route=${await ev<string>('location.hash')}`);
    await press(A);
    await seek(RB, isId('arcadeStart'), 'Fight!');
    await shot('versus-fight-focused');
    await pressFor(A, `window.__TTE__.scene === 'Arena'`, 'start the Versus fight');
  });

  await step('fight start', async () => {
    await waitForArena(page);
    await shot('fight-intro');
    await waitFor(page, 'first-run card shown', `(() => { const c = document.getElementById('firstRunHint'); return !!c && !c.classList.contains('firstRunWait'); })()`, { timeout: 20_000 })
      .then(async () => {
        await shot('fight-first-run-card');
        log(`card: ${await ev<string>(`document.getElementById('firstRunHint')?.textContent ?? ''`)}`);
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

  await step('abilities', async () => {
    await keepAlive();
    log(`slots before ${await slots()}`);
    for (const [b, n] of [[A, 'attack'], [B, 'second'], [RB, 'dash'], [L3, 'element'], [BACK, 'cleanse'], [HOME, 'run']] as const) {
      await hold(b, true);
      await waitTicks(3);
      log(`${n}: slots ${await slots()} notice=${await ev<string>(`window.__TTE__.arena.swapNotice()`)}`);
      await shot(`fight-${n}`);
      await hold(b, false);
      await waitTicks(30);
    }
    await press(HOME); // run toggle back
    await keepAlive();
    await waitTicks(100);
    await keepAlive();
    await hold(LT, true);
    let shields = 0;
    for (let i = 0; i < 12 && shields === 0; i++) {
      await waitTicks(5);
      const d = await ev<{ shields: number } | undefined>(`window.__TTE__.arena.defence()`);
      shields = d?.shields ?? 0;
      log(`guard sample ${String(i)}: ${JSON.stringify(d)} slots ${await slots()}`);
    }
    if (shields === 0) bad('LT did not raise a guard shield');
    await shot('fight-guard');
    await hold(LT, false);
    await waitTicks(30);
    await press(Y);
    await waitTicks(20);
    const traps = await ev<unknown[] | undefined>(`window.__TTE__.arena.traps()`);
    log(`trap: ${String(traps?.length)}`);
    if ((traps?.length ?? 0) === 0) bad('Y did not lay a trap');
    await shot('fight-trap');
    await keepAlive();
    await ev(`window.__TTE__.arena.setMeter(0, 3000)`);
    await waitTicks(10);
    const before = await ev<number>(`window.__TTE__.arena.fx().meter[0]`);
    await hold(RT, true);
    await waitTicks(6);
    await hold(RT, false);
    const after = await ev<number>(`window.__TTE__.arena.fx().meter[0]`);
    log(`super: meter ${String(before)} -> ${String(after)}`);
    if (!(after < before)) bad(`RT did not spend the Super meter (${String(before)} -> ${String(after)})`);
    await shot('fight-super');
    await waitTicks(100);
    await keepAlive();
    await ev(`window.__TTE__.arena.setWeatherCharge(0, 1000)`);
    await press(X, 8);
    await waitTicks(20);
    log(`weather: ${JSON.stringify(await ev(`window.__TTE__.arena.weather()`))}`);
    await shot('fight-weather');
    await hold(R3, true);
    await waitTicks(30);
    await shot('fight-charge');
    await hold(R3, false);
    await waitTicks(30);
  });

  await step('tag', async () => {
    await keepAlive();
    const active = `window.__TTE__.arena.bench().filter((b) => b.active).map((b) => b.name).join()`;
    await waitTicks(100);
    const was = await ev<string>(active);
    await press(LB, 6);
    await waitTicks(30);
    const now = await ev<string>(active);
    log(`tag: ${was} -> ${now} notice=${await ev<string>(`window.__TTE__.arena.swapNotice()`)}`);
    if (was === now) bad(`LB did not tag (${was})`);
    await shot('fight-tag');
  });

  await step('pause', async () => {
    await keepAlive();
    await pressFor(START, paused, 'Start pauses');
    await framesN(page, 5);
    await shot('pause');
    const t0 = await ev<number>(`window.__TTE__.arena.tick`);
    await seek(DOWN, isId('pauseRestart'), 'Restart');
    await shot('pause-restart-focused');
    await seek(DOWN, isId('pauseGiveUp'), 'Give up');
    await press(A);
    await shot('pause-give-up-armed');
    await seek(DOWN, isId('pauseExit'), 'Quit to menu');
    await seek(DOWN, isId('pauseResume'), 'Resume');
    if ((await ev<number>(`window.__TTE__.arena.tick`)) > t0 + 1) bad('the fight ran on while paused');
    await pressFor(A, `!(${paused})`, 'Resume');
    await waitTicks(20);
    await shot('resumed');
    await pressFor(START, paused, 'Start pauses again');
    await pressFor(B, `!(${paused})`, 'B resumes');
    await pressFor(START, paused, 'Start pauses a third time');
    await pressFor(START, `!(${paused})`, 'Start resumes');
  });

  await step('unplug and replug', async () => {
    await keepAlive();
    await hold(RIGHT, true);
    await waitTicks(10);
    await ev(`window.__padPlug(false)`);
    await hold(RIGHT, false);
    await waitFor(page, 'unplug pauses', paused, { timeout: 10_000 });
    await framesN(page, 5);
    await shot('unplugged');
    await ev(`window.__padPlug(true)`);
    await framesN(page, 10);
    await shot('replugged');
    if (!(await ev<boolean>(paused))) bad('replugging resumed the fight by itself');
    await pressFor(A, `!(${paused})`, 'A resumes after replug');
    await keepAlive();
    const x = await myX();
    await hold(LEFT, true);
    await waitTicks(25);
    await hold(LEFT, false);
    if (!((await myX()) < x)) bad('after replug the pad no longer moves the hero');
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
    await seek(RB, isId('arcadeChange'), 'Change fighters');
    await shot('result-change-focused');
    await seek(LB, isId('arcadeRematch'), 'Rematch');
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
    await pressFor(START, paused, 'pause the rematch');
    await shot('rematch-pause');
    await seek(DOWN, isId('pauseRestart'), 'Restart');
    await pressFor(A, `!(${paused}) && window.__TTE__.scene === 'Arena'`, 'Restart');
    await waitForArena(page);
    await tickPast(110);
    await finish('second');
    await shot('result-2');
    await seek(RB, isId('arcadeChange'), 'Change fighters');
    await pressFor(A, `!!document.querySelector('.rosterPick') && !document.getElementById('arcadeResults')`, 'Change fighters');
    await framesN(page, 10);
    await shot('change-fighters');
    // On the picker B takes a hero back; leaving is the Back link, reached with RB (the pad hint says LB and RB step out of the grid).
    await seek(RB, label('Back'), 'Back on the picker');
    await shot('picker-back-focused');
    await pressFor(A, route('#main'), 'Back to the menu from the picker');
    await framesN(page, 10);
    await shot('menu-after-versus');
  });

  await step('world tour', async () => {
    if (!(await ev<boolean>(route('#main')))) await ev(`location.hash = '#main'`);
    await seek(UP, label('World Tour'), 'World Tour on the menu');
    await pressFor(A, route('#play'), 'open World Tour');
    await framesN(page, 10);
    await shot('tour-pick');
    for (let i = 0; i < 3; i++) {
      await press(A);
      await press(RIGHT);
    }
    await shot('tour-picked');
    await pressFor(START, `!!document.getElementById('tourStage')`, 'start the tour');
    await framesN(page, 10);
    await shot('tour-stage-card');
    log(`stage card: ${await ev<string>(`document.getElementById('tourStage')?.innerText.replace(/\\s+/g, ' ') ?? ''`)}`);
    await seek(RB, isId('tourFight'), 'Fight on the stage card');
    await pressFor(A, `!!document.getElementById('tourSplash') || window.__TTE__.scene === 'Arena'`, 'Fight on the stage card');
    await shot('tour-after-start');
    if (await ev<boolean>(`!!document.getElementById('tourSplash')`)) {
      log(`splash: ${await ev<string>(`document.getElementById('tourSplash')?.innerText.replace(/\\s+/g, ' ') ?? ''`)}`);
      await press(A);
    }
    await waitForArena(page);
    await tickPast(110);
    await shot('tour-fight');
    await pressFor(START, paused, 'pause the tour fight');
    await shot('tour-pause');
    await seek(DOWN, isId('pauseExit'), 'Quit to menu');
    await pressFor(A, route('#main'), 'Quit to menu from the tour');
    await ev(`window.__TTE__.settled()`);
    await framesN(page, 10);
    await shot('menu-after-tour');
    await pressFor(A, `!(${route('#main')})`, 'A on the menu after the tour');
    await framesN(page, 10);
    await shot('menu-first-a-after-tour');
    await pressFor(B, route('#main'), 'B back to the menu');
  });

  await step('settings', async () => {
    if (!(await ev<boolean>(route('#main')))) await ev(`location.hash = '#main'`);
    await framesN(page, 10);
    await seek(DOWN, label('Settings'), 'Settings on the menu');
    await pressFor(A, route('#settings'), 'open Settings');
    await framesN(page, 10);
    await shot('settings');
    await seek(DOWN, `document.activeElement.matches('input[type="range"]')`, 'a slider');
    const value = `document.activeElement.value`;
    const v0 = await ev<string>(value);
    await press(LEFT);
    const v1 = await ev<string>(value);
    log(`slider ${await ev<string>(`document.activeElement.name || document.activeElement.id`)} ${v0} -> ${v1}`);
    if (v0 === v1) bad(`d-pad left did not change the slider (${v0})`);
    await shot('settings-changed');
    await seek(DOWN, `document.activeElement.matches('input[type="checkbox"]')`, 'a checkbox');
    const c0 = await ev<boolean>(`document.activeElement.checked`);
    await press(A);
    if ((await ev<boolean>(`document.activeElement.checked`)) === c0) bad('A did not toggle a checkbox in Settings');
    await shot('settings-checkbox');
    await press(A);
    const stops: string[] = [];
    for (let i = 0; i < 70; i++) {
      await press(DOWN);
      const f = await ev<string>(FOCUS);
      if (f === 'BODY') bad(`settings: focus lost at step ${String(i)}`);
      if (f.includes('outline=none') && f.includes('shadow=none')) log(`settings: no outline or shadow on ${f}`);
      if (f.includes('inView=false')) bad(`settings: focus out of view ${f}`);
      stops.push(f.split(' | ').slice(0, 4).join('/'));
    }
    log(`settings stops: ${stops.join(' ;; ')}`);
    await pressFor(B, route('#main'), 'B leaves Settings');
    await framesN(page, 10);
    await shot('menu-after-settings');
  });

  await step('help', async () => {
    if (!(await ev<boolean>(route('#main')))) await ev(`location.hash = '#main'`);
    await framesN(page, 10);
    await seek(DOWN, label('Help'), 'Help on the menu');
    await pressFor(A, route('#help'), 'open Help');
    await framesN(page, 10);
    await shot('help');
    const stops: string[] = [];
    for (let i = 0; i < 30; i++) {
      await press(DOWN);
      const f = await ev<string>(FOCUS);
      if (f === 'BODY') bad(`help: focus lost at step ${String(i)}`);
      if (f.includes('inView=false')) bad(`help: focus out of view ${f}`);
      stops.push(f.split(' | ').slice(0, 4).join('/'));
      if (i % 6 === 0) await shot(`help-step-${String(i)}`);
    }
    log(`help stops: ${stops.join(' ;; ')}`);
    await pressFor(B, route('#main'), 'B leaves Help');
    await framesN(page, 10);
    await shot('menu-after-help');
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
