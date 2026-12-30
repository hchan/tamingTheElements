// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { SIM_VERSION } from '@core/menu-index';
import type { PlaybackControls } from '../scenes/launch';
import { byIdAs as $ } from '@ui/typed-byid-testkit';
import { h, lazyIndexMock, phaserConfigMock, webglMock } from './replay-viewer-mocks-testkit';

vi.mock('../boot/webgl-check', () => webglMock());
vi.mock('../boot/phaser-config', () => phaserConfigMock());
vi.mock('@core/lazy-index', () => lazyIndexMock());

import { REPLAY_PROMPT, REPLAY_STATUS_ID } from './replay-viewer';
import { SHARE_PREFIX } from './replay-share';
import { flush } from './flow-kit';
import { focusHeading, noteRouteChange } from '@ui/keyboard';
import { INPUT_DISPLAY_ID } from './input-display';
import { chooseFile, host, mount, replayOf, status, useViewerHarness } from './replay-viewer-testkit';

useViewerHarness();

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

  it('names the bar, which scrolls in a short window and is then a Tab stop in Firefox', () => {
    mount();
    const box = host.querySelector('.replayBar');
    expect(box?.getAttribute('role')).toBe('group');
    expect(box?.getAttribute('aria-label')).toBe('Replay controls');
    // No tabindex=-1: that would take away keyboard scrolling of the box.
    expect(box?.hasAttribute('tabindex')).toBe(false);
  });

  it('opened from Settings, Back returns to Settings', () => {
    noteRouteChange('settings', 'replay');
    mount();
    expect([...host.querySelectorAll('a')].find((a) => a.textContent === 'Back')?.getAttribute('href')).toBe('#settings');
    noteRouteChange('main', 'replay');
  });

  it('opened from the results screen with "Watch replay", Back returns to the results', () => {
    noteRouteChange('victory', 'replay');
    mount();
    expect([...host.querySelectorAll('a')].find((a) => a.textContent === 'Back')?.getAttribute('href')).toBe('#victory');
    noteRouteChange('main', 'replay');
  });

  it('with nothing open, playback buttons start nothing and say to open a replay', async () => {
    mount();
    const errors: unknown[] = [];
    const onError = (e: ErrorEvent): void => {
      errors.push(e.error);
    };
    window.addEventListener('error', onError);
    const progress = $('replayProgress').textContent;
    const state = $(REPLAY_STATUS_ID).dataset['state'];
    try {
      for (const id of ['replayRestart', 'replayPause', 'replayPlay', 'replayHalf', 'replay1x', 'replay2x', 'replayStep']) {
        $(REPLAY_STATUS_ID).textContent = REPLAY_PROMPT;
        $(id).click();
        expect($(REPLAY_STATUS_ID).textContent, id).toBe('Open a replay first.');
      }
    } finally {
      window.removeEventListener('error', onError);
    }
    expect(errors).toEqual([]);
    expect(host.querySelector('#replayViewer > #game')).toBeNull();
    expect(h.created).toHaveLength(0);
    expect($('replayProgress').textContent).toBe(progress);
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
    expect($('replayProgress').textContent).toBe('frame 5 / 100 (0:00 / 0:02)');
    expect($(REPLAY_STATUS_ID).textContent).toBe('Playing 1x');
    expect($(REPLAY_STATUS_ID).dataset['state']).toBe('playing');
    pb?.onStatus(status({ state: 'diverged', divergentTick: 50 }));
    expect($(REPLAY_STATUS_ID).textContent).toBe('From 0:01 this replay no longer matches the original fight');
    expect($(REPLAY_STATUS_ID).dataset['state']).toBe('diverged');
  });

  it('the bar states the playback state once, and keeps it when a message takes the status line', async () => {
    mount();
    await chooseFile(JSON.stringify(replayOf()));
    const pb = h.created[0]?.launch.playback;
    pb?.attach({ setSpeed: () => undefined, setPaused: () => undefined, step: () => undefined });
    const line = (): string => `${$(REPLAY_STATUS_ID).textContent} | ${$('replayProgress').textContent}`;
    pb?.onStatus(status({ paused: true, speed: 2 }));
    expect(line()).toBe('Paused 2x | frame 5 / 100 (0:00 / 0:02)');
    pb?.onStatus(status({ state: 'ok', tick: 100 }));
    expect(line()).toBe('Replay finished | frame 100 / 100 (0:02 / 0:02)');
    pb?.onStatus(status({ state: 'diverged', divergentTick: 50 }));
    expect(line()).toBe('From 0:01 this replay no longer matches the original fight | frame 5 / 100 (0:00 / 0:02)');
    pb?.onStatus(status({ paused: true }));
    $(REPLAY_STATUS_ID).textContent = 'Replay text copied.';
    pb?.onStatus(status({ paused: true }));
    expect(line()).toBe('Replay text copied. | Paused 1x, frame 5 / 100 (0:00 / 0:02)');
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
    expect($(REPLAY_STATUS_ID).textContent).toBe('This replay could not be opened.');
    h.parse = () => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- test rejects with a non-Error value on purpose
      throw 'oops';
    };
    await chooseFile('junk');
    expect($(REPLAY_STATUS_ID).textContent).toBe('This replay could not be opened.');
    expect(h.created).toHaveLength(0);
  });

  it('does not call a replay invalid when a code file of the game did not load', async () => {
    mount();
    h.parse = () => {
      throw new TypeError('Failed to fetch dynamically imported module: assets/lazy-index-abc.js');
    };
    await chooseFile('junk');
    expect($(REPLAY_STATUS_ID).textContent).toBe('Part of the game did not load. Reload the page to fix it.');
  });

  it('shows both fighters inputs up to the current tick and toggles the display', async () => {
    mount();
    const rep = { ...replayOf(), inputs: [[0, 2, 24, 3], [8, 5]] };
    await chooseFile(JSON.stringify(rep));
    const pb = h.created[0]?.launch.playback;
    pb?.onStatus(status({ tick: 4 }));
    expect($('inputList1').textContent).toBe('→ A×2·×2');
    expect($('inputList2').textContent).toBe('→×4');
    // The columns hang from the control bar, so they cannot cover "Choose File" (e2e: replay-input-display).
    expect($(INPUT_DISPLAY_ID).parentElement).toBe($('replayFile').parentElement);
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
    expect($(REPLAY_STATUS_ID).textContent).toBe(`This replay is from a different version of the game, so it cannot be played (replay version ${String(SIM_VERSION - 1)}, game version ${String(SIM_VERSION)}).`);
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

  it('Restart plays the finished replay again from the start', async () => {
    mount();
    $('replayRestart').click();
    await flush();
    expect(h.created).toHaveLength(0);
    await chooseFile(JSON.stringify(replayOf()));
    h.created[0]?.launch.playback?.onStatus(status({ state: 'ok', tick: 100 }));
    expect($(REPLAY_STATUS_ID).textContent).toBe('Replay finished');
    $('replayRestart').click();
    await flush();
    expect(h.created).toHaveLength(2);
    expect(h.created[0]?.destroyed).toBe(true);
    expect(h.created[1]?.destroyed).toBe(false);
    expect(h.created[1]?.launch.playback?.replay).toEqual(h.created[0]?.launch.playback?.replay);
    expect($('replayRestart').textContent).toBe('Restart');
  });

  it('after the end, Play starts the replay again and the other buttons say it has finished', async () => {
    mount();
    await chooseFile(JSON.stringify(replayOf()));
    const calls: string[] = [];
    const controls: PlaybackControls = {
      setSpeed: () => calls.push('speed'),
      setPaused: () => calls.push('paused'),
      step: () => calls.push('step'),
    };
    const first = h.created[0]?.launch.playback;
    first?.attach(controls);
    const hint = 'Replay finished. Press Restart or Play to watch it again.';
    first?.onStatus(status({ state: 'ok', tick: 100 }));
    for (const [id, at] of [['replayStep', ''], ['replayPause', ''], ['replayHalf', ' at 0.5x'], ['replay2x', ' at 2x'], ['replay1x', ' at 1x']] as const) {
      $(REPLAY_STATUS_ID).textContent = 'Replay finished';
      $(id).click();
      expect($(REPLAY_STATUS_ID).textContent, id).toBe(`Replay finished. Press Restart or Play to watch it again${at}.`);
    }
    $(REPLAY_STATUS_ID).textContent = hint;
    expect(calls).toEqual([]);
    // The playback goes on reporting: the answer stays, and the bar does not say "finished" twice.
    first?.onStatus(status({ state: 'ok', tick: 100 }));
    expect($(REPLAY_STATUS_ID).textContent).toBe(hint);
    expect($('replayProgress').textContent).toBe('frame 100 / 100 (0:02 / 0:02)');

    $('replayPlay').click();
    await flush();
    expect(h.created).toHaveLength(2);
    expect(h.created[0]?.destroyed).toBe(true);
    const second = h.created[1]?.launch.playback;
    expect(second?.replay).toEqual(first?.replay);
    second?.attach(controls);
    // Before its first report the new playback already takes the buttons.
    $('replayStep').click();
    expect(calls).toEqual(['step']);
    second?.onStatus(status({ tick: 0 }));
    expect($(REPLAY_STATUS_ID).textContent).toBe('Playing 1x');
    $('replayPlay').click();
    expect(calls).toEqual(['step', 'paused']);
    expect(h.created).toHaveLength(2);
  });

  it('keeps the chosen speed through Restart, Play after the end and the next fight', async () => {
    mount();
    await chooseFile(JSON.stringify(replayOf()));
    const speeds: number[] = [];
    const attach = (n: number): void => {
      h.created[n]?.launch.playback?.attach({ setSpeed: (s) => speeds.push(s), setPaused: () => undefined, step: () => undefined });
    };
    attach(0);
    expect(speeds).toEqual([]);
    $('replay2x').click();
    $('replayRestart').click();
    await flush();
    attach(1);
    expect(speeds).toEqual([2, 2]);

    // Picked once the replay is over: taken for the next playback, and the line says so.
    h.created[1]?.launch.playback?.onStatus(status({ state: 'ok', tick: 100, speed: 2 }));
    $('replayHalf').click();
    expect($(REPLAY_STATUS_ID).textContent).toBe('Replay finished. Press Restart or Play to watch it again at 0.5x.');
    $('replayPlay').click();
    await flush();
    attach(2);
    expect(speeds).toEqual([2, 2, 0.5]);

    await chooseFile(JSON.stringify(replayOf(SIM_VERSION, 200)));
    attach(3);
    expect(speeds).toEqual([2, 2, 0.5, 0.5]);
  });

  it('after a replay stops matching the fight, Step says that and not that it finished', async () => {
    mount();
    await chooseFile(JSON.stringify(replayOf()));
    const pb = h.created[0]?.launch.playback;
    pb?.attach({ setSpeed: () => undefined, setPaused: () => undefined, step: () => undefined });
    pb?.onStatus(status({ state: 'diverged', divergentTick: 50 }));
    $('replayStep').click();
    expect($(REPLAY_STATUS_ID).textContent).toBe('From 0:01 this replay no longer matches the original fight. Press Restart or Play to watch it again.');
  });

  it('unmount destroys the running game and ignores a late open', async () => {
    const screen = mount();
    await chooseFile(JSON.stringify(replayOf()));
    screen.unmount();
    await flush();
    expect(h.created[0]?.destroyed).toBe(true);
    expect(host.querySelector('#replayViewer')).toBeNull();
  });
});
