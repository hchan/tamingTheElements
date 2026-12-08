// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { TUTORIAL_CARD_ID } from '@ui/screens/tutorial-overlay';
import { HUD_AVOID_KEY } from '../hud/arcade-hud';
import { cardAvoidRect, publishCardAvoid, TUTORIAL_AVOID_SLOT } from './tutorial-avoid';

function fakeRegistry() {
  const data = new Map<string, unknown>();
  return {
    data,
    get: (k: string) => data.get(k),
    set: (k: string, v: unknown) => {
      data.set(k, v);
    },
  };
}

function rectOf(r: { left: number; top: number; width: number; height: number }): () => DOMRect {
  return () => ({
    ...r,
    x: r.left,
    y: r.top,
    right: r.left + r.width,
    bottom: r.top + r.height,
    toJSON: () => ({}),
  });
}

const CARD = { left: 100, top: 50, width: 200, height: 80 };
const CANVAS = { left: 0, top: 0, width: 1280, height: 720 };

function mount(opts: { hidden?: boolean; canvas?: boolean }) {
  const root = document.createElement('div');
  const card = document.createElement('div');
  card.id = TUTORIAL_CARD_ID;
  card.hidden = opts.hidden ?? false;
  card.getBoundingClientRect = rectOf(CARD);
  root.append(card);
  const host = document.createElement('div');
  if (opts.canvas !== false) {
    const canvas = document.createElement('canvas');
    canvas.getBoundingClientRect = rectOf(CANVAS);
    host.append(canvas);
  }
  return { root, host };
}

describe('publishCardAvoid', () => {
  it('is a no-op without a registry', () => {
    const { root, host } = mount({});
    expect(() => { publishCardAvoid(undefined, root, host); }).not.toThrow();
  });

  it('publishes nothing when the card is hidden', () => {
    const reg = fakeRegistry();
    const { root, host } = mount({ hidden: true });
    publishCardAvoid(reg, root, host);
    expect(reg.data.has(HUD_AVOID_KEY)).toBe(false);
  });

  it('publishes nothing without a canvas', () => {
    const reg = fakeRegistry();
    const { root, host } = mount({ canvas: false });
    publishCardAvoid(reg, root, host);
    expect(reg.data.has(HUD_AVOID_KEY)).toBe(false);
  });

  it('clears an earlier rect when the card becomes hidden', () => {
    const reg = fakeRegistry();
    const m = mount({});
    publishCardAvoid(reg, m.root, m.host);
    const card = m.root.querySelector<HTMLElement>(`#${TUTORIAL_CARD_ID}`);
    if (!card) throw new Error('no card');
    card.hidden = true;
    publishCardAvoid(reg, m.root, m.host);
    const all = reg.get(HUD_AVOID_KEY) as unknown[][];
    expect(all[TUTORIAL_AVOID_SLOT] ?? []).toEqual([]);
  });

  it('publishes the card rect for a visible card with a canvas', () => {
    const reg = fakeRegistry();
    const { root, host } = mount({});
    publishCardAvoid(reg, root, host);
    const rect = cardAvoidRect(CARD, CANVAS);
    expect(rect?.w).toBeGreaterThan(0);
    expect(rect?.h).toBeGreaterThan(0);
    const all = reg.get(HUD_AVOID_KEY) as unknown[][];
    expect(all[TUTORIAL_AVOID_SLOT]).toEqual([rect]);
  });
});
