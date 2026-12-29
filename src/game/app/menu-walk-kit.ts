// The hands of the seeded random walk over the menus (menu-walk.dom.test.ts). Not a test file.
// It does what a player can do, with the browser's default actions that happy-dom leaves out (Tab, Enter, Space, arrows,
// Escape on a dialog, Back and Forward). The fight is faked: `fakeGame` stands in for Phaser and the walk ends fights.
import { vi } from 'vitest';
import { PRELOAD_READY } from '../scenes/launch';
import type { ArenaLaunch } from '../scenes/launch';

export interface FakeFight {
  readonly host: HTMLElement;
  readonly launch: ArenaLaunch | undefined;
  dead: boolean;
  readonly emit: (e: string, arg?: unknown) => void;
}

const fights: FakeFight[] = [];
export const liveFight = (): FakeFight | undefined => fights.filter((f) => !f.dead && f.host.isConnected).at(-1);
export const dropFights = (): void => { fights.length = 0; };

/** The `createGame` of `../boot/phaser-config`: a canvas in the host and events that really subscribe. */
export function fakeGame(parent: string | HTMLElement, arena: unknown): unknown {
  const host = typeof parent === 'string' ? (document.getElementById(parent) as HTMLElement) : parent;
  const subs = new Map<string, Array<{ fn: (a?: unknown) => void; once: boolean }>>();
  const list = (e: string): Array<{ fn: (a?: unknown) => void; once: boolean }> => subs.get(e) ?? (subs.set(e, []).get(e) as never);
  const canvas = document.createElement('canvas');
  host.append(canvas);
  const fight: FakeFight = {
    host,
    launch: typeof arena === 'object' && arena !== null ? (arena as ArenaLaunch) : undefined,
    dead: false,
    emit: (e, arg) => {
      const now = [...list(e)];
      subs.set(e, list(e).filter((s) => !s.once));
      for (const s of now) s.fn(arg);
    },
  };
  fights.push(fight);
  const events = {
    once: (e: string, fn: (a?: unknown) => void) => { list(e).push({ fn, once: true }); return events; },
    on: (e: string, fn: (a?: unknown) => void) => { list(e).push({ fn, once: false }); return events; },
    off: (e: string, fn: (a?: unknown) => void) => { subs.set(e, list(e).filter((s) => s.fn !== fn)); return events; },
  };
  return {
    canvas,
    scene: { getScene: () => null, isActive: () => false, pause: () => undefined, resume: () => undefined },
    registry: { get: () => undefined, set: () => undefined },
    events,
    destroy: () => {
      fight.dead = true;
      queueMicrotask(() => { canvas.remove(); fight.emit('destroy'); });
    },
  };
}

export type Rand = () => number;
export function mulberry32(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KINDS = [
  ['click', 46], ['select', 7], ['range', 3], ['type', 4], ['key', 16], ['back', 4], ['forward', 2],
  ['hash', 6], ['wait', 4], ['fight', 7], ['window', 2], ['twice', 3], ['file', 1], ['reload', 1],
] as const;
export type Kind = (typeof KINDS)[number][0];

/** One step, fully drawn before it runs, so a shortened walk replays the rest unchanged. */
export interface Step { readonly k: Kind; readonly a: number; readonly b: number; readonly quick: boolean }

export function drawSteps(seed: number, n: number): Step[] {
  const r = mulberry32(seed);
  const total = KINDS.reduce((s, [, w]) => s + w, 0);
  return Array.from({ length: n }, () => {
    let at = r() * total;
    const k = KINDS.find(([, w]) => (at -= w) < 0)?.[0] ?? 'click';
    return { k, a: r(), b: r(), quick: r() < 0.12 };
  });
}

export const HASHES = [
  'main', 'newGame', 'garrison', 'settings', 'currentObjectives', 'about', 'storyMode', 'wiki', 'keyBindings', 'battleground', 'loading',
  'victory', 'defeat', 'exit', 'race_fiara', 'race_nope', 'gameMaster', 'character_fiara', 'character_1', 'replay', 'replay?id=x', 'versus',
  'arcade', 'online', 'play', 'tour', 'help', 'guide', 'tutorial', 'tutorial?hero=fiara', 'tutorial?hero=zz', 'training', 'nonsense', '',
];
const KEYS = ['Tab', 'Tab', 'Tab', 'ShiftTab', 'Escape', 'Escape', 'Enter', 'Enter', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Backspace', 'a', 'j', 'p', '1', '?', 'm'];
const TEXTS = ['', ' ', 'Ann', 'x'.repeat(200), '<b>&"\'', '  padded  ', '-1', '999999999', '{"version":2}', '[]', 'null', 'NaN', '‮abc', '0', '#main'];

const isEl = (n: unknown): n is HTMLElement => n instanceof HTMLElement;

/** What a sighted player could see: no hidden, inert, closed or undisplayed ancestor (stylesheets are not loaded). */
export function visible(e: Element): boolean {
  if (!e.isConnected) return false;
  let child: Element | null = null;
  for (let n: Element | null = e; n; child = n, n = n.parentElement) {
    const h = n as HTMLElement;
    if (h.hidden || h.hasAttribute('inert') || h.style.display === 'none' || h.style.visibility === 'hidden') return false;
    if (n.tagName === 'DIALOG' && !(n as HTMLDialogElement).open) return false;
    if (n.tagName === 'DETAILS' && !(n as HTMLDetailsElement).open && child && child.tagName !== 'SUMMARY') return false;
  }
  return true;
}
const enabled = (e: Element): boolean => !(e as HTMLButtonElement).disabled && !e.closest('fieldset[disabled]');

export const openModals = (): HTMLElement[] =>
  [...document.querySelectorAll<HTMLElement>('dialog[open], [role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]')].filter(visible);

const CONTROLS = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [tabindex], [role=button], [role=tab]';
/** Every control a pointer could reach now; a modal dialog covers the rest. */
export function controls(selector = CONTROLS): HTMLElement[] {
  const top = openModals().at(-1);
  return [...(top ?? document.body).querySelectorAll<HTMLElement>(selector)].filter((e) => visible(e) && enabled(e));
}

export function name(e: Element | null | undefined): string {
  if (!e) return 'nothing';
  const id = e.id ? `#${e.id}` : '';
  const cls = !id && typeof e.className === 'string' && e.className ? `.${e.className.split(' ')[0] ?? ''}` : '';
  const label = (e.getAttribute('aria-label') ?? (e.tagName === 'SELECT' ? '' : e.textContent)).trim().slice(0, 30);
  return `${e.tagName.toLowerCase()}${id}${cls}${label ? ` "${label}"` : ''}`;
}

const FOCUSABLE = 'button, a[href], input:not([type=hidden]), select, textarea, summary, [tabindex]';
const at = <T>(list: readonly T[], f: number): T | undefined => list[Math.floor(f * list.length)];
const fire = (t: EventTarget, type: string): boolean => t.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
const input = (e: HTMLElement): void => { fire(e, 'input'); fire(e, 'change'); };

/** A click as a browser does it: focus first, and a fragment link moves the address. */
export function press(e: HTMLElement): void {
  if (e.matches(FOCUSABLE)) e.focus();
  const link = e.closest('a[href]');
  const href = link?.getAttribute('href') ?? '';
  // A link out of the game is not followed: nothing here may touch the network.
  if (link && !href.startsWith('#')) return;
  const ok = e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 }));
  if (ok && link && window.location.hash !== href) window.location.hash = href;
}

function tab(back: boolean): void {
  const order = controls(FOCUSABLE).filter((e) => e.tabIndex >= 0);
  if (order.length === 0) return;
  const i = order.indexOf(document.activeElement as HTMLElement);
  const next = i < 0 ? (back ? order.length - 1 : 0) : (i + (back ? -1 : 1) + order.length) % order.length;
  order[next]?.focus();
}

function arrows(e: HTMLElement, key: string): void {
  const step = key === 'ArrowDown' || key === 'ArrowRight' ? 1 : key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 0;
  if (step === 0) return;
  if (e instanceof HTMLSelectElement && e.options.length > 0) {
    const next = Math.max(0, Math.min(e.options.length - 1, e.selectedIndex + step));
    if (next !== e.selectedIndex) { e.selectedIndex = next; input(e); }
  } else if (e instanceof HTMLInputElement && e.type === 'range') {
    const before = e.value;
    e.value = String(Number(e.value) + step * (Number(e.step) || 1));
    if (e.value !== before) input(e);
  } else if (e instanceof HTMLInputElement && e.type === 'radio') {
    const group = controls('input[type=radio]').filter((o) => (o as HTMLInputElement).name === e.name) as HTMLInputElement[];
    const next = group[(group.indexOf(e) + step + group.length) % group.length];
    if (next && next !== e) { next.focus(); next.click(); }
  }
}

export function key(k: string): string {
  const shift = k === 'ShiftTab';
  const value = shift ? 'Tab' : k;
  const t = isEl(document.activeElement) ? document.activeElement : document.body;
  const code = value === ' ' ? 'Space' : value.length === 1 ? (/\d/.test(value) ? `Digit${value}` : value === '?' ? 'Slash' : `Key${value.toUpperCase()}`) : value;
  const init = { key: value, code, shiftKey: shift || value === '?', bubbles: true, cancelable: true };
  const ok = t.dispatchEvent(new KeyboardEvent('keydown', init));
  if (ok) {
    if (value === 'Tab') tab(shift);
    else if (value === 'Enter' && t.isConnected) {
      if (t.matches('button, a[href], summary, input[type=button], input[type=submit]')) press(t);
      else if (t instanceof HTMLInputElement && t.form) t.form.requestSubmit();
    } else if (value === 'Escape') {
      const d = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
      const last = d[d.length - 1];
      if (last && last.dispatchEvent(new Event('cancel', { cancelable: true }))) last.close();
    } else arrows(t, value);
  }
  const u = isEl(document.activeElement) ? document.activeElement : document.body;
  const up = u.dispatchEvent(new KeyboardEvent('keyup', init));
  if (ok && up && value === ' ' && u === t && t.matches('button, summary, input[type=checkbox], input[type=radio]')) press(t);
  return `key ${k} on ${name(t)}`;
}

/** The session history of the tab, since happy-dom's own does not move. */
export interface History { entries: string[]; at: number }
export const newHistory = (): History => ({ entries: [''], at: 0 });
/** Call after every step: a new address is a new entry (a replaced one takes over the entry). */
export function record(h: History, replaced: boolean): void {
  const now = window.location.hash;
  if (h.entries[h.at] === now) return;
  if (replaced) h.entries[h.at] = now;
  else { h.entries.splice(h.at + 1); h.entries.push(now); h.at++; }
}
function travel(h: History, by: number): boolean {
  const to = h.at + by;
  if (to < 0 || to >= h.entries.length) return false;
  h.at = to;
  const hash = h.entries[to] ?? '';
  const old = window.location.href;
  window.history.replaceState(null, '', hash === '' ? window.location.pathname : hash);
  window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL: old, newURL: window.location.href }));
  return true;
}

export const wait = async (ms: number): Promise<void> => {
  await vi.advanceTimersByTimeAsync(ms);
};
export async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await vi.dynamicImportSettled();
    await vi.advanceTimersByTimeAsync(0);
  }
  await vi.dynamicImportSettled();
}

const END = { activeSlot: 0, capturedIndices: [] as number[] };
function fightStep(a: number, b: number): string {
  const f = liveFight();
  if (!f) return 'no fight';
  const l = f.launch;
  if (a < 0.2) { f.emit(PRELOAD_READY, []); return 'fight loaded'; }
  if (a < 0.75) {
    const winner = b < 0.45 ? 0 : b < 0.9 ? 1 : -1;
    const end = { ...END, winner, rounds: [winner === 0 ? 2 : 1, winner === 1 ? 2 : 1] as [number, number] };
    window.dispatchEvent(new Event('tte:fight-over'));
    l?.onDecided?.(end);
    l?.onEnd?.(end);
    return `fight ends, winner ${String(winner)}`;
  }
  if (a < 0.87 && l?.onRestart) { l.onRestart(); return 'fight restart'; }
  if (l?.onConcede) { l.onConcede(b < 0.5 ? 0 : 1); return 'fight given up'; }
  return 'fight goes on';
}

/** Runs one step and says what it did. */
export async function act(s: Step, h: History, reload: () => Promise<void>): Promise<string> {
  const { k, a, b } = s;
  if (k === 'click' || k === 'twice') {
    const e = at(controls(), a);
    if (!e) return 'nothing to click';
    const said = `${k} ${name(e)}`;
    press(e);
    if (k === 'twice' && e.isConnected && visible(e) && enabled(e)) press(e);
    return said;
  }
  if (k === 'select') {
    const e = at(controls('select'), a) as HTMLSelectElement | undefined;
    if (!e || e.options.length === 0) return 'no select';
    e.focus();
    e.selectedIndex = Math.floor(b * e.options.length);
    input(e);
    return `select ${name(e)} = ${e.value}`;
  }
  if (k === 'range') {
    const e = at(controls('input[type=range], input[type=number], input[type=checkbox], input[type=radio]'), a) as HTMLInputElement | undefined;
    if (!e) return 'no range';
    e.focus();
    if (e.type === 'checkbox' || e.type === 'radio') press(e);
    else {
      const min = Number(e.min || 0);
      e.value = String(Math.round(min + b * (Number(e.max || 100) - min)));
      input(e);
    }
    return `set ${name(e)} = ${e.value}`;
  }
  if (k === 'type') {
    const e = at(controls('input[type=text], input:not([type]), input[type=search], textarea'), a) as HTMLInputElement | undefined;
    if (!e) return 'no text box';
    e.focus();
    e.value = at(TEXTS, b) ?? '';
    input(e);
    if (b < 0.4) key('Enter');
    return `type ${JSON.stringify(e.value.slice(0, 20))} in ${name(e)}`;
  }
  if (k === 'key') return key(at(KEYS, a) ?? 'Tab');
  if (k === 'back') return travel(h, -1) ? `back to ${window.location.hash}` : 'no back';
  if (k === 'forward') return travel(h, 1) ? `forward to ${window.location.hash}` : 'no forward';
  if (k === 'hash') {
    const to = `#${at(HASHES, a) ?? ''}`;
    window.location.hash = to;
    return `go to ${to}`;
  }
  if (k === 'wait') {
    const ms = a < 0.6 ? 400 : a < 0.9 ? 4000 : 65_000;
    await wait(ms);
    return `wait ${String(ms)}`;
  }
  if (k === 'fight') return fightStep(a, b);
  if (k === 'window') {
    const type = at(['blur', 'focus', 'resize', 'storage', 'online', 'offline', 'pagehide', 'pageshow', 'visibilitychange'], a) ?? 'blur';
    if (type === 'visibilitychange') document.dispatchEvent(new Event(type));
    else if (type === 'storage') window.dispatchEvent(new StorageEvent('storage', { key: at(Object.keys(localStorage), b) ?? null }));
    else window.dispatchEvent(new Event(type));
    return `window ${type}`;
  }
  if (k === 'file') {
    const e = document.querySelector<HTMLInputElement>('input[type=file]');
    if (!e) return 'no file input';
    const text = at(TEXTS, b) ?? '';
    Object.defineProperty(e, 'files', { configurable: true, value: [new File([text], 'save.json', { type: 'application/json' })] });
    input(e);
    return `file ${JSON.stringify(text.slice(0, 20))}`;
  }
  await reload();
  return `reload at ${window.location.hash}`;
}
