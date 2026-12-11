// @vitest-environment happy-dom
// @vitest-environment-options { "settings": { "handleDisabledFileLoadingAsSuccess": true } }
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mainMenuScreen } from '@ui/screens/main-menu';
import { createPauseDialog, PAUSE_OVERLAY_ID } from '../a11y/pause-dialog';
import { fakeGame, flush, launchOf as launchOfKit, started as startedKit, createRigs, WIN } from './flow-kit';

const m = vi.hoisted(() => ({
  webgl: true,
  createGame: vi.fn(),
  persistence: vi.fn(),
  download: vi.fn((): Promise<void> => Promise.resolve()),
}));

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => m.webgl }));
vi.mock('../boot/phaser-config', () => ({ createGame: m.createGame }));
vi.mock('../platform/storage/idb-save-store', () => ({ requestPersistence: m.persistence }));
vi.mock('./download', () => ({ downloadReplay: m.download }));
vi.mock('../platform/record-setting', () => ({ getRecordSetting: () => false }));

const { AppFlow } = await import('./flow');
const { rig, pendingRig } = createRigs(AppFlow);

// Player-facing words (CLAUDE.md): never Classic, Arcade, ruleset or Capture (Snag replaces Capture). The static scan in
// tests/repo/no-banned-words.test.ts reads source literals; this one reads what the screens actually render.
const BANNED = /\b(classic|arcade|rulesets?|capture[ds]?|capturing)\b/i;
const TEXT_ATTRS = ['aria-label', 'title', 'alt', 'placeholder', 'data-sub', 'aria-description', 'value'];

/** Visible text plus every text-bearing attribute under `root`. */
function playerWords(root: Element): string[] {
  const out: string[] = [];
  const walk = (n: Element): void => {
    for (const a of TEXT_ATTRS) {
      const v = n.getAttribute(a);
      if (v) out.push(v);
    }
    for (const c of n.childNodes) {
      if (c.nodeType === 3) {
        const t = (c.textContent ?? '').trim();
        if (t) out.push(t);
      } else if (c.nodeType === 1) walk(c as Element);
    }
  };
  walk(root);
  return out;
}

function expectClean(name: string, root: Element): void {
  const words = playerWords(root);
  expect(words.length, `${name} rendered no text`).toBeGreaterThan(0);
  expect(words.filter((w) => BANNED.test(w)), `${name} shows a banned word`).toEqual([]);
}

beforeAll(async () => {
  await Promise.all([import('@core/lazy-index'), import('../replay/playtest-recorder'), import('../boot/phaser-config')]);
}, 60_000);
beforeEach(() => {
  m.webgl = true;
  m.createGame.mockReset();
});
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('banned player-facing words on rendered screens', () => {
  it('main menu', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const s = mainMenuScreen({ load: () => null, navigate: () => undefined })(null);
    s.mount(host);
    expectClean('main menu', host);
    s.unmount();
  });

  it('settings', async () => {
    const r = await rig();
    const page = document.createElement('div');
    document.body.append(page);
    const s = r.screens.settings(null);
    s.mount(page);
    await flush();
    expectClean('settings', page);
    s.unmount();
  });

  it('pause menu', () => {
    const dialog = createPauseDialog({ onResume: vi.fn(), onPause: vi.fn(), onRestart: vi.fn(), onTester: vi.fn() });
    const overlay = document.getElementById(PAUSE_OVERLAY_ID);
    if (!overlay) throw new Error('pause overlay missing');
    expectClean('pause menu', overlay);
    dialog.destroy();
  });

  it.each([
    ['victory', 0],
    ['defeat', 1],
  ])('results screen (%s)', async (_n, winner) => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await pendingRig();
    r.screens.loading(null).mount(r.host);
    await startedKit(m);
    launchOfKit(m).onEnd?.({ ...WIN, winner });
    await flush();
    const page = document.createElement('div');
    document.body.append(page);
    r.screens.victory(null).mount(page);
    expectClean(`results (${_n})`, page);
  });
});
