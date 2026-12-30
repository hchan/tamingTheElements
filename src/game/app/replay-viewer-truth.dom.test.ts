// @vitest-environment happy-dom
// The replay viewer's messages with the real replay parser (only WebGL and Phaser are faked).
import versusGolden from '@fixtures/replays/arcade-1v1.replay.json';
import golden from '@fixtures/replays/random-vs-random.replay.json';
import { SIM_VERSION } from '@core/menu-index';
import type { ReplayFile } from '@core/menu-index';
import { byIdAs as $ } from '@ui/typed-byid-testkit';
import { describe, expect, it, vi } from 'vitest';
import { h, phaserConfigMock, webglMock } from './replay-viewer-mocks-testkit';

vi.mock('../boot/webgl-check', () => webglMock());
vi.mock('../boot/phaser-config', () => phaserConfigMock());

import { flush } from './flow-kit';
import { encodeShareText } from './replay-share';
import { REPLAY_STATUS_ID } from './replay-viewer';
import { chooseFile, mount, status, useViewerHarness } from './replay-viewer-testkit';

useViewerHarness();

/** A recorded match as this build's own: the version is stamped so only the change under test can trip the parser. */
const current = (r: unknown): ReplayFile => {
  const file = r as ReplayFile;
  return { ...file, header: { ...file.header, simVersion: SIM_VERSION } };
};
const real = current(golden);
const withHeader = (over: Record<string, unknown>): string => JSON.stringify({ ...real, header: { ...real.header, ...over } });
const line = (): string => $(REPLAY_STATUS_ID).textContent;
const otherVersion = (v: number): string =>
  `This replay is from a different version of the game, so it cannot be played (replay version ${String(v)}, game version ${String(SIM_VERSION)}).`
  // A newer replay means this tab is the old one, and a reload is what fixes that.
  + (v > SIM_VERSION ? ' Reload the page, then open it again.' : '');

async function paste(text: string): Promise<void> {
  $<HTMLTextAreaElement>('replayPaste').value = text;
  $('replayLoadText').click();
  await flush();
}

describe('replay viewer messages', () => {
  it('keeps a message on screen while the replay behind it plays on', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() }, configurable: true });
    mount();
    await chooseFile(JSON.stringify(real));
    const playback = h.created[0]?.launch.playback;
    playback?.onStatus(status());
    expect(line()).toBe('Playing 1x');
    $('replayCopyText').click();
    await flush();
    playback?.onStatus(status({ tick: 6 }));
    expect(line()).toBe('Replay text copied.');
    await paste('nonsense');
    playback?.onStatus(status({ tick: 7 }));
    expect(line()).toBe('Not replay text.');
    playback?.onStatus(status({ tick: 8, paused: true }));
    expect(line()).toBe('Paused 1x');
  });

  it.each([
    ['a newer file with a rule this build lacks', SIM_VERSION + 1, { flags: 'futureRule' }],
    ['an older file with a hero this build lacks', SIM_VERSION - 1, { setup: { ...real.header.setup, p1: [{ character: 'gone', xp: 0 }] } }],
    ['an older file that still reads', SIM_VERSION - 1, {}],
  ])('says %s is from another version of the game', async (_name, version, over) => {
    const json = withHeader({ ...over, simVersion: version });
    mount();
    await chooseFile(json);
    expect(line()).toBe(otherVersion(version));
    await chooseFile(JSON.stringify(real));
    await paste(encodeShareText(json));
    expect(line()).toBe(otherVersion(version));
    expect(h.created).toHaveLength(1);
    expect(h.created[0]?.destroyed).toBe(false);
  });

  it('says the same for a replay handed over by the screen itself', async () => {
    const old = JSON.parse(withHeader({ simVersion: SIM_VERSION - 1 })) as ReplayFile;
    mount({ initial: () => old });
    await flush();
    expect(line()).toBe(otherVersion(SIM_VERSION - 1));
    expect(h.created).toHaveLength(0);
  });

  it('names the buttons of a Versus replay after what they do there', async () => {
    const versus = current(versusGolden);
    const ticks = versus.header.tickCount;
    mount();
    await chooseFile(JSON.stringify({ ...versus, inputs: [[1 << 10, ticks], [1 << 9, ticks]] }));
    h.created[0]?.launch.playback?.onStatus(status({ tick: 4 }));
    expect($('inputList1').textContent).toBe('E×4');
    expect($('inputList2').textContent).toBe('X×4');
  });

  it('never shows the word "ruleset" for inputs the game does not allow', async () => {
    mount();
    await chooseFile(JSON.stringify({ ...real, inputs: [[1 << 17, real.header.tickCount], real.inputs[1]] }));
    expect(line()).toBe('The replay contains inputs this game does not allow.');
  });

  it.each([
    ['a rule this build does not know', withHeader({ flags: 'futureRule' }), 'This replay is damaged, so it cannot be played.'],
    ['a header with a bad number', withHeader({ seed: -1 }), 'This replay is damaged, so it cannot be played.'],
    ['a team with a hero nobody has', withHeader({ setup: { ...real.header.setup, p1: [{ character: 'gone', xp: 0 }] } }), 'This replay is damaged, so it cannot be played.'],
    ['text that was cut short', '{"header":', 'This is not a replay file, or it is damaged.'],
  ])('refuses %s in plain words, from a file and from pasted text', async (_name, json, words) => {
    mount();
    await chooseFile(json);
    expect(line()).toBe(words);
    $(REPLAY_STATUS_ID).textContent = '';
    await paste(json);
    expect(line()).toBe(words);
    expect(h.created).toHaveLength(0);
  });
});

describe('replay viewer: Pause while a replay is loading', () => {
  /** What the new playback was told when it took the buttons, as the Arena does once it has loaded. */
  const attach = (n: number): boolean[] => {
    const paused: boolean[] = [];
    h.created[n]?.launch.playback?.attach({ setSpeed: () => undefined, setPaused: (p) => paused.push(p), step: () => undefined });
    return paused;
  };

  it('starts paused when Pause was pressed while the game was loading', async () => {
    mount();
    await chooseFile(JSON.stringify(real));
    $('replayPause').click();
    expect(attach(0)).toEqual([true]);
  });

  it('starts paused when Pause was pressed while the file was still being read', async () => {
    mount();
    const reading = chooseFile(JSON.stringify(real));
    $('replayPause').click();
    await reading;
    expect(attach(0)).toEqual([true]);
  });

  it('starts playing when Play followed Pause', async () => {
    mount();
    await chooseFile(JSON.stringify(real));
    $('replayPause').click();
    $('replayPlay').click();
    expect(attach(0)).toEqual([]);
  });

  it('forgets the Pause for the next replay chosen and for Restart', async () => {
    mount();
    await chooseFile(JSON.stringify(real));
    attach(0);
    $('replayPause').click();
    await chooseFile(JSON.stringify(real));
    expect(attach(1)).toEqual([]);
    $('replayPause').click();
    $('replayRestart').click();
    await flush();
    expect(attach(2)).toEqual([]);
  });
});
