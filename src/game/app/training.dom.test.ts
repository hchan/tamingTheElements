// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BINDINGS } from '../platform/input/bindings';
import { HELP_LINKS } from '@ui/screens/help';
import { resolveRoute, routeTitle } from '@ui/router';
import { heldInput } from './training-input-model';
import { mountTraining, unmountTraining, type TrainingRunner } from './training';
import { TRAINING_PANEL_ID } from './training-panel-view';
import { flushMacrotask } from './flow-kit';

const key = (type: 'keydown' | 'keyup', code: string): void => {
  document.dispatchEvent(new KeyboardEvent(type, { code }));
};

describe('heldInput', () => {
  it('is neutral with nothing held', () => {
    expect(heldInput([], DEFAULT_BINDINGS)).toMatchObject({ text: '·', spoken: 'no input' });
  });
  it('combines directions and buttons; opposing keys cancel', () => {
    expect(heldInput(['KeyD', 'KeyW', 'KeyX'], DEFAULT_BINDINGS).text).toBe('↗ + Super');
    expect(heldInput(['KeyA', 'KeyD'], DEFAULT_BINDINGS).arrow).toBe('');
  });
  it('never shows the retired word Capture', () => {
    expect(heldInput(['KeyC'], DEFAULT_BINDINGS).text).toBe('Snag');
  });
});

describe('training page', () => {
  afterEach(() => {
    unmountTraining();
    document.body.replaceChildren();
  });

  it('is routed, titled and linked from Help', () => {
    expect(resolveRoute('#training').name).toBe('training');
    expect(routeTitle('training')).toMatch(/^Training/);
    expect(HELP_LINKS.some((l) => l.route === 'training')).toBe(true);
  });

  it('empties "Keys held" when Command is let go: a Mac sends no key-up for what was let go under it', () => {
    mountTraining(document.body);
    const out = document.getElementById('trainingInputKeys') as HTMLElement;
    key('keydown', 'ArrowRight');
    key('keydown', 'MetaLeft');
    key('keyup', 'MetaLeft');
    expect(out.textContent).toBe('·');
  });

  it('empties "Keys held" when the tab is hidden with no blur', () => {
    mountTraining(document.body);
    const out = document.getElementById('trainingInputKeys') as HTMLElement;
    key('keydown', 'ArrowRight');
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    expect(out.textContent).toBe('·');
  });

  it('mounts the panel and a live input display, and unmounts cleanly', () => {
    mountTraining(document.body);
    expect(document.querySelectorAll(`#${TRAINING_PANEL_ID} button`)).toHaveLength(8);
    const out = document.getElementById('trainingInputKeys') as HTMLElement;
    expect(out.textContent).toBe('·');
    key('keydown', 'ArrowRight');
    key('keydown', 'KeyE');
    expect(out.textContent).toBe('→ + Dash');
    key('keyup', 'ArrowRight');
    key('keyup', 'KeyE');
    expect(out.textContent).toBe('·');
    unmountTraining();
    key('keydown', 'KeyE');
    expect(out.textContent).toBe('·');
    expect(document.getElementById(TRAINING_PANEL_ID)).toBeNull();
  });
});

describe('training page when the session chunk fails to load', () => {
  const fakeRunner: TrainingRunner = () => ({
    run: () => undefined,
    stop: () => undefined,
  });
  let setupAttempts = 0;
  const load = async (): Promise<typeof import('./training')> => {
    vi.resetModules();
    setupAttempts = 0;
    vi.doMock('./training-setup', () => {
      setupAttempts += 1;
      throw new Error('chunk gone');
    });
    return import('./training');
  };
  afterEach(() => {
    vi.doUnmock('./training-setup');
    document.body.replaceChildren();
  });

  it('shows an error screen while the page is mounted', async () => {
    const { createTrainingPage } = await load();
    const page = createTrainingPage(document, fakeRunner, { list: () => Promise.resolve([]) });
    document.body.append(page.root);
    await vi.waitFor(() => {
      expect(page.root.querySelector('h1')?.textContent).toBe('Training could not start');
    });
    expect(page.root.querySelector('[role="alert"] a')?.getAttribute('href')).toBe('#main');
    page.dispose();
  });

  it('shows nothing once disposed', async () => {
    const { createTrainingPage } = await load();
    const page = createTrainingPage(document, fakeRunner, { list: () => Promise.resolve([]) });
    document.body.append(page.root);
    page.dispose();
    await vi.waitFor(() => { expect(setupAttempts).toBeGreaterThan(0); });
    await flushMacrotask(); // one macrotask so the rejection handler runs
    expect(page.root.querySelector('[role="alert"]')).toBeNull();
    expect(page.root.querySelector('h1')?.textContent).toBe('Training');
  });
});

const proc = (globalThis as unknown as { process: { on: (e: string, f: (r: unknown) => void) => void; off: (e: string, f: (r: unknown) => void) => void } }).process;
describe('training page when the hitbox overlay chunk fails to load', () => {
  const fakeRunner: TrainingRunner = () => ({ run: () => undefined, stop: () => undefined });
  const rejections: unknown[] = [];
  const onReject = (e: unknown): void => { rejections.push(e); };
  afterEach(() => {
    proc.off('unhandledRejection', onReject);
    vi.doUnmock('./training-setup');
    vi.doUnmock('../fx/hitbox-overlay');
    document.body.replaceChildren();
  });

  it('carries on without the overlay and raises no unhandled rejection', async () => {
    rejections.length = 0;
    proc.on('unhandledRejection', onReject);
    vi.resetModules();
    const events = { on: vi.fn(), once: vi.fn() };
    vi.doMock('./training-setup', () => ({
      trainingSession: (_run: unknown, _seed: number, _o: unknown, onScene: (a: unknown, v: unknown, al: unknown) => void) => {
        onScene({ events }, {}, 1);
        return { setMode: () => undefined, setClip: () => undefined, setGhost: () => undefined, setInfiniteMeter: () => undefined, reset: () => undefined, start: () => undefined, dispose: () => undefined };
      },
    }));
    let overlayAttempted = false;
    vi.doMock('../fx/hitbox-overlay', () => { overlayAttempted = true; throw new Error('chunk gone'); });
    const { createTrainingPage } = await import('./training');
    const page = createTrainingPage(document, fakeRunner, { list: () => Promise.resolve([]) });
    document.body.append(page.root);
    await vi.waitFor(() => { expect(events.on).toHaveBeenCalled(); });
    await vi.waitFor(() => { expect(overlayAttempted).toBe(true); });
    await flushMacrotask(); // one macrotask so any unhandled rejection fires
    expect(rejections).toEqual([]);
    expect(page.root.querySelector('[role="alert"]')).toBeNull();
    page.dispose();
  });
});

describe('training page Assist row', () => {
  const fakeRunner: TrainingRunner = () => ({ run: () => undefined, stop: () => undefined });
  const session = { setMode: () => undefined, setClip: () => undefined, setGhost: () => undefined, setInfiniteMeter: () => undefined, reset: () => undefined, start: () => undefined, dispose: () => undefined };
  const row = (page: { root: HTMLElement }): Element | null => page.root.querySelector('[data-row="frameDataAssist"]');
  afterEach(() => {
    vi.doUnmock('./training-setup');
    document.body.replaceChildren();
  });
  const open = async (opts: import('./training').TrainingPageOptions): Promise<{ root: HTMLElement; dispose: () => void }> => {
    vi.resetModules();
    let started = false;
    vi.doMock('./training-setup', () => ({ trainingSession: () => { started = true; return session; } }));
    const { createTrainingPage } = await import('./training');
    const page = createTrainingPage(document, fakeRunner, { list: () => Promise.resolve([]) }, opts);
    document.body.append(page.root);
    await vi.waitFor(() => { expect(started).toBe(true); });
    await flushMacrotask();
    return page;
  };

  it('shows the partner row with the real rules', async () => {
    const page = await open({ pick: { player: 'sindarosa', enemy: 'rokcore', level: 'normal', partner: 'fiara' } as never });
    expect(row(page)?.textContent).toMatch(/^Assist: /);
    page.dispose();
  });

  it('has no row when the rules have assists off, even with a partner', async () => {
    const page = await open({ pick: { player: 'sindarosa', enemy: 'rokcore', level: 'normal', partner: 'fiara' } as never, assistRules: { enabled: false, cooldownTicks: 0, table: [] } });
    expect(row(page)).toBeNull();
    page.dispose();
  });

  it('shows the partner row with assists on', async () => {
    const { ASSIST_COOLDOWN_TICKS, ASSIST_TABLE } = await import('@core/index');
    const assistRules = { enabled: true, cooldownTicks: ASSIST_COOLDOWN_TICKS, table: ASSIST_TABLE };
    const page = await open({ pick: { player: 'sindarosa', enemy: 'rokcore', level: 'normal', partner: 'fiara' } as never, assistRules });
    expect(row(page)?.textContent).toMatch(/^Assist: /);
    page.dispose();
  });

  it('has no row when the pick has no partner, assists on', async () => {
    const { ASSIST_COOLDOWN_TICKS, ASSIST_TABLE } = await import('@core/index');
    const page = await open({ assistRules: { enabled: true, cooldownTicks: ASSIST_COOLDOWN_TICKS, table: ASSIST_TABLE } });
    expect(row(page)).toBeNull();
    page.dispose();
  });
});
