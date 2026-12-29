// What must hold after every step of the seeded random walk over the menus (menu-walk.dom.test.ts). Not a test file.
import { resolveRoute, routeTitle } from '@ui/router';
import { createSaveStore } from '../platform/storage/create-save-store';
import { isDamaged } from '../platform/storage/save-store';
import { controls, name, openModals, press, key, settle, visible } from './menu-walk-kit';

/** `sig` groups the same fault over seeds; `detail` says what was seen. */
export interface Fault { readonly sig: string; readonly detail: string }

const BAD_TEXT = /\bNaN\b|\bundefined\b|\[object |\bInfinity\b|\b(classic|arcade|ruleset|capture)\b/i;

const squash = (s: string): string => s.replace(/\d+/g, 'N').replace(/\s+/g, ' ').slice(0, 160);

function screenFaults(out: Fault[]): void {
  const menu = document.getElementById('menu');
  if (!menu) { out.push({ sig: 'no-menu', detail: 'the #menu element is gone' }); return; }
  const route = resolveRoute(window.location.hash).name;
  const shown = [...menu.children].filter(visible);
  const words = shown.map((c) => c.textContent).join('').trim();
  if (words === '' && !menu.querySelector('canvas, #game')) out.push({ sig: `blank:${route}`, detail: menu.innerHTML.slice(0, 200) });
  const h1 = [...document.querySelectorAll('h1')].filter(visible);
  if (h1.length > 1) out.push({ sig: `screens:${route}`, detail: `${String(h1.length)} headings: ${h1.map((h) => h.textContent).join(' | ')}` });
  if (document.title !== routeTitle(route)) out.push({ sig: `title:${route}`, detail: `title "${document.title}" at ${window.location.hash}` });
  const mounted = menu.dataset['mountedRoute'];
  if (mounted !== window.location.hash) out.push({ sig: `route:${route}`, detail: `mounted ${mounted ?? 'nothing'} but the address is ${window.location.hash}` });
}

function idFaults(out: Fault[]): void {
  const seen = new Set<string>();
  for (const e of document.querySelectorAll('[id]')) {
    if (seen.has(e.id)) out.push({ sig: `dup-id:${squash(e.id)}`, detail: `#${e.id} twice at ${window.location.hash}` });
    seen.add(e.id);
  }
}

function textFaults(out: Fault[]): void {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const t = n.textContent ?? '';
    const p = n.parentElement;
    if (p && BAD_TEXT.test(t) && visible(p) && !p.closest('script, style')) {
      out.push({ sig: `text:${squash(t)}`, detail: `"${t.slice(0, 120)}" at ${window.location.hash}` });
    }
  }
}

/** The keyboard was on `was` before the step: it may move, but not be dropped on the page or left on something not there. */
function focusFaults(out: Fault[], was: Element | null, did: string): void {
  const now = document.activeElement;
  const route = resolveRoute(window.location.hash).name;
  if (now && now !== document.body && now !== document.documentElement) {
    if (!visible(now)) out.push({ sig: `focus-hidden:${route}:${squash(name(now))}`, detail: `focus on ${name(now)}, not shown, after ${did}` });
    else if ((now as HTMLButtonElement).disabled) out.push({ sig: `focus-disabled:${route}:${squash(name(now))}`, detail: `focus on disabled ${name(now)} after ${did}` });
    return;
  }
  // In a fight the keys are the fighter's: nothing on the page holds the keyboard.
  if (!was || was === document.body || document.querySelector('#game')) return;
  if (!was.isConnected || !visible(was) || (was as HTMLButtonElement).disabled) {
    out.push({ sig: `focus-lost:${route}:${squash(name(was))}`, detail: `${name(was)} went away with the focus after ${did}. Page: ${document.getElementById('menu')?.innerHTML.slice(0, 500) ?? ''}` });
  }
}

export function check(was: Element | null, did: string, errors: string[]): Fault[] {
  const out: Fault[] = [];
  for (const e of errors.splice(0)) out.push({ sig: `error:${squash(e)}`, detail: `${e.slice(0, 900)} after ${did}` });
  screenFaults(out);
  idFaults(out);
  textFaults(out);
  focusFaults(out, was, did);
  return out;
}

/** An open dialog closes by Escape or by a button in it. Changes the page: call only where the walk allows it. */
export async function dialogFaults(): Promise<Fault[]> {
  const top = openModals().at(-1);
  if (!top) return [];
  const label = name(top).slice(0, 60);
  key('Escape');
  await settle();
  if (!visible(top)) return [];
  const ways = /close|cancel|back|keep|no\b|ok|got it|resume|dismiss/i;
  for (const b of controls('button').filter((x) => ways.test(`${x.textContent} ${x.getAttribute('aria-label') ?? ''}`))) {
    press(b);
    await settle();
    if (!visible(top)) return [];
  }
  return [{ sig: `dialog-stuck:${squash(label)}`, detail: top.outerHTML.slice(0, 400) }];
}

/** The saved game still reads back, and every stored value that looks like JSON still parses. */
export async function saveFaults(): Promise<Fault[]> {
  const out: Fault[] = [];
  const r = await createSaveStore(() => Date.now()).load();
  if (!r.ok && isDamaged(r.error)) out.push({ sig: 'save:damaged', detail: JSON.stringify(r.error) });
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i) ?? '';
    const v = localStorage.getItem(k) ?? '';
    if (/^[{[]/.test(v)) {
      try { JSON.parse(v); } catch { out.push({ sig: `save:${squash(k)}`, detail: v.slice(0, 120) }); }
    }
  }
  return out;
}
