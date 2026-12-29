// @vitest-environment happy-dom
// A returning player after a rules version bump (ideas/done/returning-player-version-192-1229.md): the strings below are what the
// version 191 build wrote, read by a page that says it is version 192. Replays from another version: replay-viewer-after-update
// and training-ghost-pick tests. A tab left open over the update: online-quick-stale-build.
import 'fake-indexeddb/auto';
import { SIM_VERSION } from '@core/menu-index';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createIdbSaveStore } from '../platform/storage/idb-save-store';
import { onNotice, resetNotices } from '../platform/storage/notices';
import { createMemoryStorage, SAVE_KEY } from '../platform/storage/save-store';
import { BOARD_KEY, serializeBoardRun } from './board-run';
import { openBoardRun } from './board-save';
import { BONUS_KEY, loadRewards } from './bonus-stage-store';
import { loadRun, TOUR_KEY } from './tour-store';

vi.mock('../../core/version', () => ({ SIM_VERSION: 192 }));

// Two World Tour fights won, the third to play.
const TOUR_191 = '{"v":2,"seed":123,"hero":["fiara","pax","echo"],"roster":["curomo","cyclonius","echo","fiara","ishimi","lavax","morblass","pax","rokcore","sindarosa","treenoc","wispera","kindrel","nykra","quarrak","hyalia","brazgor","glimmaw","durrok","zephra","ouroth","abyssor","vortigal","umbrel"],"stage":2,"continues":3,"status":"playing","retries":0}';
// A Board game with every piece at full life: a lower hero maximum would make the game unreadable.
const BOARD_191 = '{"v":1,"seed":7,"fights":0,"turn":0,"round":1,"hold":[0,0],"winner":-1,"endedBy":null,"pieces":[[0,"lavax",0,100,0,0],[1,"durrok",1,120,0,8],[2,"rokcore",0,120,1,0],[3,"brazgor",1,150,1,8],[4,"treenoc",0,90,2,0],[5,"ouroth",1,130,2,8],[6,"sindarosa",0,100,3,0],[7,"nykra",1,100,3,8],[8,"abyssor",0,140,5,0],[9,"morblass",1,100,5,8],[10,"hyalia",0,99,6,0],[11,"wispera",1,100,6,8],[12,"ishimi",0,100,7,0],[13,"zephra",1,75,7,8],[14,"vortigal",0,115,8,0],[15,"pax",1,150,8,8]],"level":"hard"}';
const SAVE_191 = '{"schemaVersion":2,"savedAt":5,"chapter":3,"garrisonSortOrder":1,"difficulty":0.66,"displaySettings":1.6,"reduceMotion":true,"highContrast":true,"keyBindings":{"up":["KeyI"]},"garrison":[{"id":"hero-1","experience":400,"characterName":"Fiara"}],"ladder":{"season":"2026-S4","rating":1620,"wins":9,"losses":4},"tourClears":2}';

afterEach(() => { window.localStorage.clear(); resetNotices(); });

describe('data written by version 191, read by version 192', () => {
  it('runs as the newer version', () => {
    expect(SIM_VERSION).toBe(192);
  });

  it('keeps the World Tour run and its Bonus Stage medals', () => {
    window.localStorage.setItem(TOUR_KEY, TOUR_191);
    window.localStorage.setItem(BONUS_KEY, '{"gold":1,"silver":2,"bronze":0}');
    expect(loadRun(window.localStorage)).toMatchObject({ seed: 123, stage: 2, continues: 3, status: 'playing', hero: ['fiara', 'pax', 'echo'] });
    expect(loadRewards(window.localStorage)).toEqual({ gold: 1, silver: 2, bronze: 0 });
  });

  it('resumes the Board game with every piece and no complaint', () => {
    const notices: string[] = [];
    onNotice((text) => notices.push(text));
    window.localStorage.setItem(BOARD_KEY, BOARD_191);
    const run = openBoardRun(1, false, window.localStorage);
    expect(run.resumed).toBe(true);
    expect(serializeBoardRun(run)).toBe(BOARD_191);
    expect(notices).toEqual([]);
  });

  it('keeps settings, heroes, chapter, Ladder rating and Tour clears', async () => {
    const mirror = createMemoryStorage();
    mirror.setItem(SAVE_KEY, SAVE_191);
    const loaded = await createIdbSaveStore(mirror, () => 10, { channel: null }).load();
    const stored = JSON.parse(SAVE_191) as Record<string, unknown>;
    delete stored['savedAt']; // stamped by the store that reads it
    expect(loaded).toMatchObject({ ok: true, value: stored });
  });
});
