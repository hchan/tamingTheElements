// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SIM_VERSION } from '@core/menu-index';
import type { ArenaLaunch, PlaybackControls, PlaybackStatus } from '../scenes/launch';
import type { ReplayStore } from '../platform/storage/replay-store';
import { byIdAs as $ } from '@ui/typed-byid-testkit';

const h = vi.hoisted(() => ({
  webgl: true,
  created: [] as Array<{ host: HTMLElement; launch: ArenaLaunch; destroyed: boolean }>,
  validate: undefined as undefined | ((r: unknown) => unknown),
  parse: undefined as undefined | ((t: string) => unknown),
}));

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => h.webgl }));
vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement, launch: ArenaLaunch) => {
    let once: (() => void) | undefined;
    const g = {
      host,
      launch,
      destroyed: false,
      destroy() {
        g.destroyed = true;
        queueMicrotask(() => once?.());
      },
      events: { once: (_e: string, fn: () => void) => void (once = fn) },
    };
    h.created.push(g);
    return g;
  },
}));
vi.mock('@core/lazy-index', () => ({
  validateReplay: (r: unknown) => (h.validate ? h.validate(r) : { ok: true, value: r }),
  parseReplayChecked: (t: string) => (h.parse ? h.parse(t) : { ok: true, value: JSON.parse(t) as unknown }),
  serializeReplay: (r: unknown) => JSON.stringify(r),
  setupFromHeader: (hd: unknown) => ({ fromHeader: hd }),
}));

import { REPLAY_PROMPT, REPLAY_STATUS_ID, replayViewerScreen, type ViewerDeps } from './replay-viewer';
import { MAX_LINK_LENGTH, SHARE_PREFIX, encodeShareText } from './replay-share';
import { flush } from './flow-kit';
import { focusHeading } from '@ui/keyboard';
import { INPUT_DISPLAY_ID } from './input-display';

const replayOf = (simVersion: number = SIM_VERSION, tickCount = 100): { header: { simVersion: number; tickCount: number } } => ({ header: { simVersion, tickCount } });

let host: HTMLElement;

// The viewer loads these lazily with dynamic import(). A cold first import is real module resolution and transform work, so
// under CPU load it outlasts a fixed count of setTimeout(0) turns in flush(). Load them once up front so tests only wait on
// already-resolved promises.
beforeAll(async () => {
  await Promise.all([import('@core/lazy-index'), import('./input-display'), import('../boot/phaser-config')]);
});
let unmounts: Array<() => void>;

function mount(over: Partial<ViewerDeps> = {}): { unmount: () => void } {
  const screen = replayViewerScreen({ replays: undefined, forceNoWebgl: false, ...over });
  screen.mount(host);
  unmounts.push(() => { screen.unmount(); });
  return screen;
}
// Node reports unhandled rejections after the microtask queue drains, so wait one setImmediate turn (not a timer sleep).
const nextMacrotask = (): Promise<void> =>
  new Promise((done) => { (globalThis as unknown as { setImmediate: (f: () => void) => void }).setImmediate(done); });
async function chooseFile(text: string): Promise<void> {
  const input = $<HTMLInputElement>('replayFile');
  const file = new File([text], 'x.replay.json', { type: 'application/json' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
  await flush();
}

beforeEach(() => {
  h.webgl = true;
  h.created.length = 0;
  h.validate = undefined;
  h.parse = undefined;
  unmounts = [];
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(async () => {
  for (const u of unmounts) u();
  await flush();
  document.body.replaceChildren();
});

const status = (over: Partial<PlaybackStatus> = {}): PlaybackStatus => ({ tick: 5, total: 100, state: 'playing', paused: false, speed: 1, ...over });

describe('replay viewer screen', () => {
  it('has exactly one h1 that focusHeading focuses', () => {
    mount();
    const h1s = host.querySelectorAll('h1');
    expect(h1s).toHaveLength(1);
    expect(h1s[0]?.textContent).toBe('Replay Viewer');
    focusHeading(host);
    expect(document.activeElement).toBe(h1s[0]);
  });

  it('mounts the bar with the file input and an idle status', () => {
    mount();
    expect($(REPLAY_STATUS_ID).textContent).toBe(REPLAY_PROMPT);
    expect($(REPLAY_STATUS_ID).getAttribute('role')).toBe('status');
    expect($<HTMLInputElement>('replayFile').accept).toContain('.json');
    expect($<HTMLInputElement>('replayFile').getAttribute('aria-label')).toBe('Replay file');
    expect(host.querySelector('a[href="#main"]')).not.toBeNull();
  });

  it('control buttons do nothing before a replay plays', async () => {
    mount();
    const errors: unknown[] = [];
    const onError = (e: ErrorEvent): void => {
      errors.push(e.error);
    };
    window.addEventListener('error', onError);
    const progress = $('replayProgress').textContent;
    const statusText = $(REPLAY_STATUS_ID).textContent;
    const state = $(REPLAY_STATUS_ID).dataset['state'];
    try {
      for (const id of ['replayPause', 'replayPlay', 'replayHalf', 'replay1x', 'replay2x', 'replayStep']) $(id).click();
    } finally {
      window.removeEventListener('error', onError);
    }
    expect(errors).toEqual([]);
    expect(host.querySelector('#replayViewer > #game')).toBeNull();
    expect(h.created).toHaveLength(0);
    expect($('replayProgress').textContent).toBe(progress);
    expect($(REPLAY_STATUS_ID).textContent).toBe(statusText);
    expect($(REPLAY_STATUS_ID).dataset['state']).toBe(state);

    await chooseFile(JSON.stringify(replayOf()));
    expect(h.created).toHaveLength(1);
    expect(host.querySelector('#replayViewer > #game')).not.toBeNull();
  });

  it('loads a file, starts the Arena and drives the playback controls', async () => {
    mount();
    await chooseFile(JSON.stringify(replayOf()));
    expect(h.created).toHaveLength(1);
    const made = h.created[0];
    expect(made?.host.id).toBe('game');
    expect(host.querySelector('#replayViewer > #game')).not.toBeNull();
    const pb = made?.launch.playback;
    expect(typeof (pb?.replay.header as { tickCount: number }).tickCount).toBe('number');
    const calls: string[] = [];
    const controls: PlaybackControls = {
      setSpeed: (s) => calls.push(`speed${String(s)}`),
      setPaused: (p) => calls.push(`paused${String(p)}`),
      step: () => calls.push('step'),
    };
    pb?.attach(controls);
    for (const id of ['replayPause', 'replayPlay', 'replayHalf', 'replay1x', 'replay2x', 'replayStep']) $(id).click();
    expect(calls).toEqual(['pausedtrue', 'pausedfalse', 'speed0.5', 'speed1', 'speed2', 'step']);

    pb?.onStatus(status());
    expect($('replayProgress').textContent).toBe('Playing 1x, tick 5 / 100 (0:00 / 0:02)');
    expect($(REPLAY_STATUS_ID).textContent).toBe('Playing 1x');
    expect($(REPLAY_STATUS_ID).dataset['state']).toBe('playing');
    pb?.onStatus(status({ state: 'diverged', divergentTick: 50 }));
    expect($(REPLAY_STATUS_ID).textContent).toBe('DIVERGED at tick 50');
    expect($(REPLAY_STATUS_ID).dataset['state']).toBe('diverged');
  });

  it('reports a parse failure and an unexpected exception', async () => {
    mount();
    h.parse = () => ({ ok: false, message: 'Not a replay.' });
    await chooseFile('junk');
    expect($(REPLAY_STATUS_ID).textContent).toBe('Not a replay.');
    h.parse = () => {
      throw new Error('bad json');
    };
    await chooseFile('junk');
    expect($(REPLAY_STATUS_ID).textContent).toBe('Invalid replay: bad json');
    h.parse = () => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- test rejects with a non-Error value on purpose
      throw 'oops';
    };
    await chooseFile('junk');
    expect($(REPLAY_STATUS_ID).textContent).toBe('Invalid replay: oops');
    expect(h.created).toHaveLength(0);
  });

  it('shows both fighters inputs up to the current tick and toggles the display', async () => {
    mount();
    const rep = { ...replayOf(), inputs: [[0, 2, 24, 3], [8, 5]] };
    await chooseFile(JSON.stringify(rep));
    const pb = h.created[0]?.launch.playback;
    pb?.onStatus(status({ tick: 4 }));
    expect($('inputList1').textContent).toBe('→ A×2·×2');
    expect($('inputList2').textContent).toBe('→×4');
    const toggle = $('replayInputs');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    toggle.click();
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(toggle.textContent).toBe('Inputs: off');
    expect($(INPUT_DISPLAY_ID).hidden).toBe(true);
    toggle.click();
    expect($(INPUT_DISPLAY_ID).hidden).toBe(false);
    expect($('inputList1').textContent).toBe('→ A×2·×2');
  });

  it('copies the open replay as share text and loads it back from pasted text', async () => {
    const writes: string[] = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => { writes.push(t); return Promise.resolve(); } }, configurable: true });
    mount();
    $('replayCopyText').click();
    expect($(REPLAY_STATUS_ID).textContent).toBe('Open a replay first.');
    await chooseFile(JSON.stringify(replayOf(SIM_VERSION, 77)));
    $('replayCopyText').click();
    await flush();
    expect($(REPLAY_STATUS_ID).textContent).toBe('Replay text copied.');
    expect(writes[0]?.startsWith(SHARE_PREFIX)).toBe(true);

    const paste = $<HTMLTextAreaElement>('replayPaste');
    paste.value = writes[0] ?? '';
    $('replayLoadText').click();
    await flush();
    expect(h.created).toHaveLength(2);
    expect((h.created[1]?.launch.playback?.replay.header as { tickCount: number }).tickCount).toBe(77);

    paste.value = 'nonsense';
    $('replayLoadText').click();
    expect($(REPLAY_STATUS_ID).textContent).toBe('Not replay text.');
    expect(h.created).toHaveLength(2);
  });

  it('ignores an empty file selection', async () => {
    mount();
    const input = $<HTMLInputElement>('replayFile');
    Object.defineProperty(input, 'files', { value: [], configurable: true });
    input.dispatchEvent(new Event('change'));
    await flush();
    expect($(REPLAY_STATUS_ID).textContent).toBe(REPLAY_PROMPT);
  });

  it('shows the validation message when the replay is invalid', async () => {
    mount();
    h.validate = () => ({ ok: false, message: 'Header is damaged.' });
    await chooseFile(JSON.stringify(replayOf()));
    expect($(REPLAY_STATUS_ID).textContent).toBe('Header is damaged.');
    expect(h.created).toHaveLength(0);
  });

  it('refuses a replay from another sim version', async () => {
    mount();
    await chooseFile(JSON.stringify(replayOf(SIM_VERSION - 1)));
    expect($(REPLAY_STATUS_ID).textContent).toBe(`Replay is for simVersion ${String(SIM_VERSION - 1)}; this build is ${String(SIM_VERSION)}.`);
    expect(h.created).toHaveLength(0);
  });

  it('shows the WebGL error when WebGL is missing', async () => {
    h.webgl = false;
    mount();
    await chooseFile(JSON.stringify(replayOf()));
    expect(host.textContent).toContain('WebGL is required');
    expect(h.created).toHaveLength(0);
  });

  it('opening a second replay destroys the first game and mounts a new one', async () => {
    mount();
    await chooseFile(JSON.stringify(replayOf()));
    await chooseFile(JSON.stringify(replayOf()));
    expect(h.created).toHaveLength(2);
    expect(h.created[0]?.destroyed).toBe(true);
    expect(h.created[1]?.destroyed).toBe(false);
    expect(host.querySelectorAll('#game')).toHaveLength(1);
  });

  it('unmount destroys the running game and ignores a late open', async () => {
    const screen = mount();
    await chooseFile(JSON.stringify(replayOf()));
    screen.unmount();
    await flush();
    expect(h.created[0]?.destroyed).toBe(true);
    expect(host.querySelector('#replayViewer')).toBeNull();
  });

  it('lists recent playtests and opens one on click', async () => {
    const list = vi.fn(() => Promise.resolve([{ replay: replayOf(SIM_VERSION, 40) }, { replay: replayOf(SIM_VERSION, 80) }]));
    mount({ replays: { list } as unknown as ReplayStore });
    await flush();
    const buttons = [...host.querySelectorAll('button')].filter((b) => b.textContent.startsWith('#'));
    expect(buttons.map((b) => b.textContent)).toEqual(['#1 (40 ticks)', '#2 (80 ticks)']);
    buttons[1]?.click();
    await flush();
    expect(h.created).toHaveLength(1);
    expect((h.created[0]?.launch.playback?.replay.header as { tickCount: number }).tickCount).toBe(80);
  });

  it('shows no recent list when empty or after unmount', async () => {
    mount({ replays: { list: () => Promise.resolve([]) } as unknown as ReplayStore });
    await flush();
    expect(host.textContent).not.toContain('Recent');
    host.replaceChildren();
    let resolve: (v: never[]) => void = () => undefined;
    const slow = new Promise<never[]>((r) => { resolve = r; });
    const screen = mount({ replays: { list: () => slow } as unknown as ReplayStore });
    screen.unmount();
    resolve([{ replay: replayOf() }] as never[]);
    await flush();
    expect(host.textContent).not.toContain('Recent');
  });

  async function collectRejections(run: () => Promise<void>): Promise<unknown[]> {
    const seen: unknown[] = [];
    const onRejection = (reason: unknown): void => { seen.push(reason); };
    const proc = (globalThis as unknown as { process: { on: (e: string, f: (r: unknown) => void) => void; off: (e: string, f: (r: unknown) => void) => void } }).process;
    proc.on('unhandledRejection', onRejection);
    try {
      await run();
      await nextMacrotask();
    } finally {
      proc.off('unhandledRejection', onRejection);
    }
    return seen;
  }

  it('reports an initial replay that fails to open without an unhandled rejection', async () => {
    h.validate = () => { throw new Error('boom'); };
    const seen = await collectRejections(async () => {
      mount({ initial: () => replayOf() as never });
      await flush();
    });
    expect(seen).toEqual([]);
    expect(host.querySelector('#replayStatus')?.textContent).toContain('Invalid replay: boom');
  });

  it('reports a recent replay that fails to open without an unhandled rejection', async () => {
    h.validate = () => { throw new Error('boom'); };
    const list = vi.fn(() => Promise.resolve([{ replay: replayOf() }]));
    const seen = await collectRejections(async () => {
      mount({ replays: { list } as unknown as ReplayStore });
      await flush();
      [...host.querySelectorAll('button')].find((b) => b.textContent.startsWith('#'))?.click();
      await flush();
    });
    expect(seen).toEqual([]);
    expect(host.querySelector('#replayStatus')?.textContent).toContain('Invalid replay: boom');
  });

  it('shows no recent list and raises no unhandled rejection when the store list rejects', async () => {
    const seen: unknown[] = [];
    const onRejection = (reason: unknown): void => { seen.push(reason); };
    const proc = (globalThis as unknown as { process: { on: (e: string, f: (r: unknown) => void) => void; off: (e: string, f: (r: unknown) => void) => void } }).process;
    proc.on('unhandledRejection', onRejection);
    try {
      mount({ replays: { list: () => Promise.reject(new Error('idb')) } as unknown as ReplayStore });
      await flush();
      await nextMacrotask();
    } finally {
      proc.off('unhandledRejection', onRejection);
    }
    expect(seen).toEqual([]);
    expect(host.querySelector('#replayViewer')).not.toBeNull();
    expect(host.querySelector('input[type="file"]')).not.toBeNull();
    expect(host.textContent).not.toContain('Recent');
  });

  describe('share link', () => {
    const writes: string[] = [];
    beforeEach(() => {
      writes.length = 0;
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => { writes.push(t); return Promise.resolve(); } }, configurable: true });
    });

    it('Copy replay link copies a #replay?t= link with the encoded text', async () => {
      mount();
      $('replayCopyLink').click();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Open a replay first.');
      const json = JSON.stringify(replayOf(SIM_VERSION, 77));
      await chooseFile(json);
      $('replayCopyLink').click();
      await flush();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Replay link copied.');
      expect(writes[0]).toContain(`#replay?t=${encodeURIComponent(encodeShareText(json))}`);
    });

    it('over MAX_LINK_LENGTH copies plain text and says so', async () => {
      mount();
      const big = { ...replayOf(SIM_VERSION, 77), pad: 'x'.repeat(MAX_LINK_LENGTH) };
      await chooseFile(JSON.stringify(big));
      $('replayCopyLink').click();
      await flush();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Replay too long for a link; replay text copied.');
      expect(writes[0]?.startsWith(SHARE_PREFIX)).toBe(true);
      expect(writes[0]).not.toContain('#replay');
    });

    it('a rejected clipboard write leaves the link selected in the paste box', async () => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) }, configurable: true });
      mount();
      await chooseFile(JSON.stringify(replayOf(SIM_VERSION, 77)));
      $('replayCopyLink').click();
      await flush();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Copy the selected replay link.');
      const paste = $<HTMLTextAreaElement>('replayPaste');
      expect(paste.value).toContain(`#replay?t=${encodeURIComponent(encodeShareText(JSON.stringify(replayOf(SIM_VERSION, 77))))}`);
    });

    it('a rejected clipboard write leaves the text in the paste box for Copy text', async () => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) }, configurable: true });
      mount();
      const json = JSON.stringify(replayOf(SIM_VERSION, 77));
      await chooseFile(json);
      $('replayCopyText').click();
      await flush();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Copy the selected replay text.');
      expect($<HTMLTextAreaElement>('replayPaste').value).toBe(encodeShareText(json));
    });

    it('a serialize failure reports Could not copy', async () => {
      mount();
      h.parse = () => ({ ok: true, value: { header: { simVersion: SIM_VERSION, tickCount: 1 }, toJSON: () => { throw new Error('boom'); } } });
      await chooseFile('{}');
      $('replayCopyText').click();
      await flush();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Could not copy: boom');
    });

    it('a damaged link shows the damaged message and opens nothing', async () => {
      mount({ hash: () => `#replay?t=${encodeURIComponent(`${SHARE_PREFIX}!!!`)}` });
      await flush();
      expect($(REPLAY_STATUS_ID).textContent).toBe('Replay text is damaged.');
      expect(h.created).toHaveLength(0);
    });

    it('a valid link loads through parseReplayChecked on mount', async () => {
      const parsed: string[] = [];
      h.parse = (t) => { parsed.push(t); return { ok: true, value: JSON.parse(t) as unknown }; };
      const json = JSON.stringify(replayOf(SIM_VERSION, 42));
      mount({ hash: () => `#replay?t=${encodeURIComponent(encodeShareText(json))}` });
      await flush();
      expect(parsed).toEqual([json]);
      expect(h.created).toHaveLength(1);
      expect((h.created[0]?.launch.playback?.replay.header as { tickCount: number }).tickCount).toBe(42);
    });
  });
});
