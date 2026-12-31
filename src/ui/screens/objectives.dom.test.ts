// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { levelFromXp, newEmptyState, type SaveV2 } from '@core/menu-index';
import type { Result } from '../../game/platform/storage/save-store';
import { notePadUsed, resetPadUsed } from '../../game/platform/input/pad-used';
import { CAPTURE_NOTICE_ID, objectivesScreen, type ObjectivesDeps } from './objectives';
import { fakeStore, type FakeStore } from './settings-kit';

const member = (xp: number): SaveV2['garrison'][number] => ({
  id: 'a',
  experience: xp,
  characterName: 'Fiara',
});
const save = (chapter: number, xp: number): SaveV2 => ({
  ...newEmptyState(),
  chapter,
  garrison: [member(xp)],
});

/** A chapter-2 save whose three heroes sit at exactly level 10 (the chapter 2 objective). */
function chapter2Met(): SaveV2 {
  let xp = 0;
  while (levelFromXp(xp) < 10) xp += 1;
  const garrison = ['a', 'b', 'c'].map((id) => ({ id, experience: xp, characterName: 'Fiara' }));
  return { ...newEmptyState(), chapter: 2, garrison };
}

function store(initial: Result<SaveV2>, saveResult: Result<SaveV2> | null = null): FakeStore {
  const s = fakeStore();
  s.loadResult = initial;
  s.saveResult = saveResult;
  return s;
}

let host: HTMLElement | null = null;
afterEach(() => {
  host?.remove();
  host = null;
});

async function mount(deps: ObjectivesDeps): Promise<HTMLElement> {
  host = document.createElement('div');
  document.body.append(host);
  objectivesScreen(deps).mount(host);
  await vi.waitFor(() => {
    expect(host?.querySelector('a.menuLink')).not.toBeNull();
  });
  return host;
}

const advance = (h: HTMLElement): HTMLButtonElement | null =>
  h.querySelector<HTMLButtonElement>('button.clickable');

describe('objectives screen in the DOM', () => {
  it('without a started save shows the default title and only a Back link', async () => {
    const h = await mount({
      store: store({ ok: true, value: newEmptyState() }),
      navigate: () => undefined,
      captureKey: () => 'C',
    });
    expect(h.querySelector('h1')?.textContent).toBe('Current Objectives');
    expect(h.querySelector('.menuPage')?.getAttribute('aria-busy')).toBe('false');
    expect(h.querySelector('.objectiveLine')).toBeNull();
    expect(advance(h)).toBeNull();
    expect(h.querySelector('a.menuLink')?.getAttribute('href')).toBe('#main');
  });

  it('a failed load degrades to the empty view instead of throwing', async () => {
    const h = await mount({
      store: store({
        ok: false,
        error: { kind: 'storage', message: 'boom' },
      } as unknown as Result<SaveV2>),
      navigate: () => undefined,
      captureKey: () => 'C',
    });
    expect(h.querySelector('h1')?.textContent).toBe('Current Objectives');
  });

  it('shows progress but no advance button while the objectives are unmet', async () => {
    const h = await mount({
      store: store({ ok: true, value: save(1, 1) }),
      navigate: () => undefined,
      captureKey: () => 'C',
    });
    expect(h.querySelector('h1')?.textContent).toBe('Chapter 1 Objectives');
    expect(h.querySelectorAll('.objectiveLine').length).toBe(2);
    expect(advance(h)).toBeNull();
  });

  it('advancing chapter 1 to 2 saves, stays on screen and announces Capture with the live key', async () => {
    const s = store({ ok: true, value: save(1, 5) });
    const navigate = vi.fn();
    const h = await mount({ store: s, navigate, captureKey: () => 'Q' });
    advance(h)?.click();
    await vi.waitFor(() => {
      expect(h.querySelector(`#${CAPTURE_NOTICE_ID}`)).not.toBeNull();
    });
    expect(s.saved.map((x) => x.chapter)).toEqual([2]);
    expect(h.querySelector(`#${CAPTURE_NOTICE_ID}`)?.textContent).toContain('Snag unlocked!');
    expect(h.querySelector(`#${CAPTURE_NOTICE_ID}`)?.textContent).toContain('Press Q');
    expect(h.querySelector('#continueToGarrison')?.getAttribute('href')).toBe('#garrison');
    expect(h.querySelector('h1')?.textContent).toBe('Chapter 2 Objectives');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('advancing to chapter 2 moves focus to the Continue to the Garrison link', async () => {
    const s = store({ ok: true, value: save(1, 5) });
    const h = await mount({ store: s, navigate: vi.fn(), captureKey: () => 'Q' });
    advance(h)?.click();
    await vi.waitFor(() => {
      expect(h.querySelector('#continueToGarrison')?.getAttribute('href')).toBe('#garrison');
    });
    expect(document.activeElement?.id).toBe('continueToGarrison');
  });

  it('the focused Continue link reads the Snag notice with it: a status region that arrives filled is not announced', async () => {
    const h = await mount({ store: store({ ok: true, value: save(1, 5) }), navigate: vi.fn(), captureKey: () => 'Q' });
    advance(h)?.click();
    await vi.waitFor(() => {
      expect(document.activeElement?.id).toBe('continueToGarrison');
    });
    const describedBy = document.activeElement?.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(describedBy)?.textContent).toContain('Snag unlocked!');
    expect(document.getElementById(describedBy)?.textContent).toContain('Press Q');
  });

  it('advancing from a later chapter goes straight to the battleground', async () => {
    const s = store({ ok: true, value: chapter2Met() });
    const navigate = vi.fn();
    const h = await mount({ store: s, navigate, captureKey: () => 'C' });
    const btn = advance(h);
    if (btn === null)
      return expect.unreachable('chapter 2 with huge XP should offer the next chapter');
    btn.click();
    expect(btn.disabled).toBe(true);
    await vi.waitFor(() => {
      expect(navigate).toHaveBeenCalledWith('battleground');
    });
    expect(s.saved[0]?.chapter).toBe(3);
  });

  it('a failed save re-enables the button and does not navigate', async () => {
    const s = store({ ok: true, value: chapter2Met() }, {
      ok: false,
      error: { kind: 'storage', message: 'full' },
    } as unknown as Result<SaveV2>);
    const navigate = vi.fn();
    const h = await mount({ store: s, navigate, captureKey: () => 'C' });
    const btn = advance(h);
    btn?.click();
    await vi.waitFor(() => {
      expect(s.saved).toHaveLength(1);
      expect(btn?.disabled).toBe(false);
    });
    expect(navigate).not.toHaveBeenCalled();
    expect(document.querySelector('#saveStatus[role=status]')?.textContent).toContain('Could not save');
  });

  it('a rejecting save re-enables the button and shows the message', async () => {
    const s = store({ ok: true, value: chapter2Met() });
    s.save = () => Promise.reject(new Error('boom'));
    const navigate = vi.fn();
    const h = await mount({ store: s, navigate, captureKey: () => 'C' });
    const btn = advance(h);
    btn?.click();
    await vi.waitFor(() => {
      expect(btn?.disabled).toBe(false);
    });
    expect(navigate).not.toHaveBeenCalled();
    expect(document.querySelector('#saveStatus[role=status]')?.textContent).toContain('Could not save');
  });

  it('a rejecting load degrades to the empty view and clears aria-busy', async () => {
    const s = store({ ok: true, value: newEmptyState() });
    s.load = () => Promise.reject(new Error('boom'));
    const h = await mount({ store: s, navigate: vi.fn() });
    expect(h.querySelector('.menuPage')?.getAttribute('aria-busy')).toBe('false');
  });

  it('unmounting while the advance save is pending does not navigate', async () => {
    const s = store({ ok: true, value: chapter2Met() });
    let resolveSave: (r: Result<SaveV2>) => void = () => undefined;
    s.save = (st) =>
      new Promise<Result<SaveV2>>((res) => {
        resolveSave = (r) => {
          res(r.ok ? { ok: true, value: st } : r);
        };
      });
    const navigate = vi.fn();
    host = document.createElement('div');
    document.body.append(host);
    const screen = objectivesScreen({ store: s, navigate, captureKey: () => 'C' });
    screen.mount(host);
    await vi.waitFor(() => {
      expect(advance(host as HTMLElement)).not.toBeNull();
    });
    advance(host)?.click();
    screen.unmount();
    resolveSave({ ok: true, value: chapter2Met() });
    await Promise.resolve();
    await Promise.resolve();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('unmounting before the load resolves renders nothing', async () => {
    host = document.createElement('div');
    document.body.append(host);
    const screen = objectivesScreen({
      store: store({ ok: true, value: save(1, 1) }),
      navigate: () => undefined,
      captureKey: () => 'C',
    });
    screen.mount(host);
    screen.unmount();
    await Promise.resolve();
    await Promise.resolve();
    expect(host.children).toHaveLength(0);
  });

  it('shows the cosmetic title earned from the chapter, and none before a game starts', async () => {
    const h = await mount({
      store: store({ ok: true, value: save(3, 0) }),
      navigate: () => undefined,
      captureKey: () => 'C',
    });
    expect(h.querySelector('#playerTitle')?.textContent).toBe('Title: Tide Caller');
    h.remove();
    const h2 = await mount({
      store: store({ ok: true, value: newEmptyState() }),
      navigate: () => undefined,
      captureKey: () => 'C',
    });
    expect(h2.querySelector('#playerTitle')).toBeNull();
  });

  describe('load failure', () => {
    const mountRaw = async (s: FakeStore): Promise<HTMLElement> => {
      host = document.createElement('div');
      document.body.append(host);
      objectivesScreen({ store: s, navigate: () => undefined, captureKey: () => 'C' }).mount(host);
      await vi.waitFor(() => {
        expect(host?.querySelector('#loadStatus')).not.toBeNull();
      });
      return host;
    };
    const failures: [string, (s: FakeStore) => void][] = [
      ['a rejected load', (s) => { s.load = () => Promise.reject(new Error('idb down')); }],
      ['an ok:false load', (s) => { s.loadResult = { ok: false, error: { kind: 'storage', message: 'x' } }; }],
    ];
    for (const [name, arrange] of failures) {
      it(`shows an error with Retry and Back for ${name}, not a fresh view`, async () => {
        const s = store({ ok: true, value: save(2, 0) });
        arrange(s);
        const h = await mountRaw(s);
        await vi.waitFor(() => { expect(h.querySelector('#loadStatus')?.textContent).toBe('Could not load your progress. Try again.'); });
        expect(h.querySelector('.objectiveLine')).toBeNull();
        expect(h.querySelector('#captureNotice')).toBeNull();
        expect(h.querySelector('#playerTitle')).toBeNull();
        expect(h.querySelector('button')?.textContent).toBe('Retry');
        expect(h.querySelector('a.menuLink')).not.toBeNull();
      });
    }

    it('Retry loads again and shows the progress once the save is readable', async () => {
      const s = store({ ok: false, error: { kind: 'storage', message: 'x' } });
      const h = await mountRaw(s);
      s.loadResult = { ok: true, value: save(2, 0) };
      h.querySelector<HTMLButtonElement>('button')?.click();
      await vi.waitFor(() => {
        expect(h.querySelector('#captureNotice')).not.toBeNull();
      });
      expect(h.querySelector('#loadStatus')).toBeNull();
      expect(s.loads).toBe(2);
    });
  });

  describe('keyboard and focus', () => {
    const failedSave = {
      ok: false,
      error: { kind: 'storage', message: 'full' },
    } as unknown as Result<SaveV2>;

    it('the advance and Retry controls are real type=button buttons', async () => {
      const h = await mount({
        store: store({ ok: true, value: chapter2Met() }),
        navigate: vi.fn(),
        captureKey: () => 'C',
      });
      const btn = advance(h);
      expect(btn?.tagName).toBe('BUTTON');
      expect(btn?.type).toBe('button');
      h.remove();
      const bad = store({ ok: false, error: { kind: 'storage', message: 'x' } });
      host = document.createElement('div');
      document.body.append(host);
      objectivesScreen({ store: bad, navigate: vi.fn(), captureKey: () => 'C' }).mount(host);
      await vi.waitFor(() => {
        expect(host?.querySelector('#loadStatus')).not.toBeNull();
      });
      const retry = host.querySelector('button');
      expect(retry?.tagName).toBe('BUTTON');
      expect(retry?.type).toBe('button');
    });

    // `clickable` alone only turns the text white: on the browser's light button that is unreadable. `menuButton` paints the dark fill.
    it('the advance button is painted like the other menu buttons', async () => {
      const h = await mount({ store: store({ ok: true, value: chapter2Met() }), navigate: vi.fn(), captureKey: () => 'C' });
      expect(advance(h)?.classList.contains('menuButton')).toBe(true);
    });

    it('the advance button takes focus and activates by click after focus', async () => {
      const s = store({ ok: true, value: chapter2Met() });
      const navigate = vi.fn();
      const h = await mount({ store: s, navigate, captureKey: () => 'C' });
      const btn = advance(h);
      if (btn === null) return expect.unreachable('advance button expected');
      expect(btn.disabled).toBe(false);
      btn.focus();
      expect(document.activeElement).toBe(btn);
      btn.click();
      await vi.waitFor(() => {
        expect(navigate).toHaveBeenCalledWith('battleground');
      });
      expect(s.saved).toHaveLength(1);
    });

    it('focus stays on the advance button after a failed save and a second activation retries', async () => {
      const s = store({ ok: true, value: chapter2Met() }, failedSave);
      const navigate = vi.fn();
      const h = await mount({ store: s, navigate, captureKey: () => 'C' });
      const btn = advance(h);
      if (btn === null) return expect.unreachable('advance button expected');
      btn.focus();
      btn.click();
      await vi.waitFor(() => {
        expect(s.saved).toHaveLength(1);
        expect(btn.disabled).toBe(false);
      });
      expect(advance(h)).toBe(btn);
      btn.focus(); // a disabled control may lose focus; the re-enabled node must take it back
      expect(document.activeElement).toBe(btn);
      s.saveResult = null;
      btn.click();
      await vi.waitFor(() => {
        expect(navigate).toHaveBeenCalledWith('battleground');
      });
      expect(s.saved).toHaveLength(2);
    });

    it('Retry after a failed load can be focused and clicked, and the progress view appears', async () => {
      const s = store({ ok: false, error: { kind: 'storage', message: 'x' } });
      host = document.createElement('div');
      document.body.append(host);
      objectivesScreen({ store: s, navigate: vi.fn(), captureKey: () => 'C' }).mount(host);
      await vi.waitFor(() => {
        expect(host?.querySelector('#loadStatus')).not.toBeNull();
      });
      const retry = host.querySelector<HTMLButtonElement>('button');
      if (retry === null) return expect.unreachable('Retry expected');
      retry.focus();
      expect(document.activeElement).toBe(retry);
      s.loadResult = { ok: true, value: save(1, 1) };
      retry.click();
      await vi.waitFor(() => {
        expect(host?.querySelector('.objectiveLine')).not.toBeNull();
      });
      expect(s.loads).toBe(2);
    });
  });
});

describe('the Snag notice for a player on a pad', () => {
  afterEach(() => { resetPadUsed(); });

  const notice = async (): Promise<string | null | undefined> => {
    const h = await mount({ store: store({ ok: true, value: save(2, 1) }), navigate: () => undefined });
    return h.querySelector(`#${CAPTURE_NOTICE_ID}`)?.textContent;
  };

  it('names the pad button that sends Snag beside the key', async () => {
    notePadUsed();
    expect(await notice()).toContain('Press C (gamepad: Y) when the enemy is at');
  });

  it('names only the key when no pad has been used', async () => {
    expect(await notice()).toContain('Press C when the enemy is at');
  });
});
