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
});
