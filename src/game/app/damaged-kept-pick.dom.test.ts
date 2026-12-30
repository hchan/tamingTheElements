// @vitest-environment happy-dom
// Seeded random damage of the tab's stored picks (session storage), then every screen that reads them is opened again.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({ createGame: () => ({ destroy: () => undefined, events: { once: () => undefined } }) }));

/** Deterministic numbers in [0, 1) (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WORDS = ['', 'fiara', 'pax', 'nobody', '__proto__', 'constructor', '3', '-1', 'local', 'ai', 'values', 'mine'];
const KEYS = ['player', 'partner', 'enemy', 'size', 'mode', 'level', 'stage', 'handicap', 'hero1', 'quickRace1', 'assistLead'];

function junk(r: () => number, depth = 0): unknown {
  const pick = <T>(list: readonly T[]): T => list[Math.floor(r() * list.length)] as T;
  const kind = Math.floor(r() * (depth > 2 ? 4 : 6));
  if (kind === 0) return null;
  if (kind === 1) return pick([0, -1, 1e308, 7, true, false]);
  if (kind === 2 || kind === 3) return pick(WORDS);
  if (kind === 4) return Array.from({ length: Math.floor(r() * 3) }, () => junk(r, depth + 1));
  return Object.fromEntries(Array.from({ length: Math.floor(r() * 4) }, () => [pick(KEYS), junk(r, depth + 1)]));
}

/** A stored value whose outer shape is right often enough to reach the screens. */
function damaged(r: () => number): unknown {
  if (r() < 0.05) return junk(r);
  return ['versus', 'tour', 'online'].map((picker) => {
    if (r() < 0.1) return [picker, junk(r)];
    const pick: Record<string, unknown> = { values: Object.fromEntries(KEYS.filter(() => r() < 0.5).map((k) => [k, r() < 0.8 ? WORDS[Math.floor(r() * WORDS.length)] : junk(r)])), mine: ['player'] };
    for (const field of ['values', 'mine', 'assist', 'soloSize', 'board']) {
      if (r() < 0.2) pick[field] = junk(r);
      if (r() < 0.05) pick[field] = undefined; // JSON drops it
    }
    return [picker, pick];
  });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  document.body.replaceChildren();
});

describe('damaged stored picks', () => {
  it('every picker still opens with its Start button', async () => {
    const failures = new Map<string, string>();
    for (let seed = 1; seed <= 150; seed++) {
      const stored = JSON.stringify(damaged(rng(seed)));
      vi.resetModules();
      sessionStorage.setItem('tte.keptPick', stored);
      const [versus, cards, online] = await Promise.all([import('./arcade-versus'), import('./tour-cards'), import('./online-quick-view')]);
      const screens: Record<string, () => void> = {
        versus: () => {
          const host = document.body.appendChild(document.createElement('div'));
          versus.mountArcade(host, { flags: DEFAULT_UI_FLAGS, now: () => 1, navigate: () => undefined, replays: { add: () => Promise.resolve() } });
          if (!host.querySelector('#arcadeStart')) throw new Error('no Fight button');
          versus.unmountArcade();
        },
        tour: () => {
          if (!cards.pickCard(() => undefined).querySelector('#tourStart')) throw new Error('no Start button');
        },
        online: () => {
          online.createQuickView({ find: () => undefined, cancel: () => undefined, ready: () => undefined, retry: () => undefined, reload: () => undefined, again: () => undefined, leave: () => undefined } as unknown as Parameters<typeof online.createQuickView>[0]);
        },
      };
      for (const [name, open] of Object.entries(screens)) {
        try {
          open();
        } catch (e) {
          const key = `${name}: ${(e as Error).message}`;
          if (!failures.has(key)) failures.set(key, `seed ${String(seed)} ${stored}`);
        }
      }
      document.body.replaceChildren();
    }
    expect([...failures]).toEqual([]);
  }, 120_000);
});
