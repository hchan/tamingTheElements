// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { levelFromXp, newEmptyState, type SaveV2 } from '@core/menu-index';
import type { Result } from '../../game/platform/storage/save-store';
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
    expect(h.querySelectorAll('.objectiveLine').length).toBeGreaterThan(0);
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
      expect(h.querySelector('#continueToGarrison')).not.toBeNull();
    });
    expect(document.activeElement?.id).toBe('continueToGarrison');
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
});
