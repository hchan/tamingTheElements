import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SIM_FLAGS,
  SIM_VERSION,
  characterId,
  RandomBot,
  collectCommands,
  createMatch,
  parseReplay,
  serializeReplay,
  step,
  type MatchSetup,
  type ReplayFile,
} from '@core/index';
import { replayFilename } from '../app/download';
import { createReplayStore } from '../platform/storage/replay-store';
import { ReplayCursor } from './cursor';
import { PlaytestRecorder } from './playtest-recorder';

// Moved from tests/e2e/playtest-replay.spec.ts: a scripted playtest is recorded, saved as the download file, kept in the replay store,
// and the viewer's cursor plays the file back to "ok" on the recorded tick count.
const SETUP: MatchSetup = {
  simVersion: SIM_VERSION,
  seed: 7,
  flags: DEFAULT_SIM_FLAGS,
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('lavax'), xp: 20 }],
  p2: [{ character: characterId('pax'), xp: 20 }],
};
const TICKS = 240;

/** The scripted "human": held right/attack bits that change every 20 ticks, against a bot. */
function playtest(): ReplayFile {
  const rec = new PlaytestRecorder(SETUP);
  const live = createMatch(SETUP);
  const bot = new RandomBot('p2');
  for (let t = 0; t < TICKS; t++) {
    const enemy = collectCommands(live, [undefined, bot])[1];
    const cmds: [number, number] = [t % 40 < 20 ? 8 : 16, enemy];
    rec.record(live, cmds);
    step(live, cmds);
  }
  const file = rec.finish();
  if (!file) throw new Error('nothing recorded');
  return file;
}
const play = (file: ReplayFile): ReplayCursor => {
  const c = new ReplayCursor(file);
  while (c.next()) {
    /* run to the end or the first divergence */
  }
  return c;
};

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('a recorded playtest as a downloaded file', () => {
  it('the download text parses back with the seed and tick count, and plays to ok on that tick', () => {
    const file = playtest();
    const loaded = parseReplay(serializeReplay(file));
    expect(loaded.header.seed).toBe(7);
    expect(loaded.header.tickCount).toBe(TICKS);
    expect(loaded.header.tickCount).toBeGreaterThan(50);
    expect(replayFilename(loaded)).toBe(`tte-7-${String(TICKS)}.replay.json`);
    const c = play(loaded);
    expect(c.state).toBe('ok');
    expect(c.tick).toBe(loaded.header.tickCount);
  });

  it('a changed checkpoint hash in the file stops the viewer at a divergent checkpoint instead of reading OK', () => {
    const loaded = parseReplay(serializeReplay(playtest()));
    const tampered = { ...loaded, hashes: loaded.hashes.map((h, i) => (i === 2 ? h ^ 1 : h)) };
    expect(play(tampered).state).toBe('diverged');
  });

  it('the store keeps the recording (one after one add)', async () => {
    const store = createReplayStore(() => 1);
    await store.add(playtest());
    const listed = await store.list();
    expect(listed).toHaveLength(1);
    expect(listed[0]?.replay.header.seed).toBe(7);
    expect(play(listed[0]?.replay as ReplayFile).state).toBe('ok');
  });
});
