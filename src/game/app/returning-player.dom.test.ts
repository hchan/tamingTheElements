// @vitest-environment happy-dom
// A returning player keeps their progress: these strings were written by the deployed build (4d190aaf01, sim 183) with its own
// save code. If a format change breaks one of them, add the upgrade; do not edit the strings.
import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { parseBindings } from '../platform/input/bindings';
import { createSaveStore } from '../platform/storage/create-save-store';
import { parseBoardRun } from './board-run';
import { parseRun } from './tour-model';

const SAVE =
  '{"schemaVersion":2,"savedAt":1800000000000,"chapter":3,"garrisonSortOrder":1,"difficulty":1.25,"displaySettings":2,"garrison":[{"id":"f5935e03-15c7-4f97-8fec-a55f1041e8bd","experience":1,"characterName":"Curomo","createdTime":1800000000000,"lastModifiedTime":1800000000000}],"createdTime":1800000000000,"lastModifiedTime":1800000000000,"ladder":{"season":"2026-S4","rating":1620,"wins":9,"losses":4},"tourClears":2,"reduceMotion":true,"highContrast":true,"keyBindings":{"up":["ArrowUp","KeyW"],"down":["ArrowDown","KeyS"],"left":["ArrowLeft","KeyA"],"right":["ArrowRight","KeyD"],"slot1":["KeyJ"],"slot2":["Digit2","Enter"],"slot3":["Digit9"],"slot4":["Digit0"],"slot5":["Backslash"],"capture":["KeyC"],"super":["KeyP"],"dash":["KeyE","Digit7"],"guard":["KeyQ","Digit6"],"weather":["KeyR","Digit4"],"charge":["KeyH","Digit8"],"trap":["KeyZ","Digit3"],"elemental":["KeyV","Minus"],"cleanse":["Equal"],"run":["Backquote"],"benchHeal":["BracketLeft"],"_v":["2"]}}';
const TOUR =
  '{"v":2,"seed":4242,"hero":["curomo","cyclonius","echo"],"roster":["curomo","cyclonius","echo","fiara","ishimi","lavax","morblass","pax","rokcore","sindarosa","treenoc","wispera","kindrel","nykra","quarrak","hyalia","brazgor","glimmaw","durrok","zephra","ouroth","abyssor","vortigal","umbrel"],"stage":2,"continues":2,"status":"playing","retries":1}';
const BOARD =
  '{"v":1,"seed":99,"fights":0,"turn":0,"round":1,"hold":[0,0],"winner":-1,"endedBy":null,"pieces":[[0,"nykra",0,100,0,0],[1,"ishimi",1,100,0,8],[2,"lavax",0,100,1,0],[3,"ouroth",1,130,1,8],[4,"glimmaw",0,95,2,0],[5,"quarrak",1,140,2,8],[6,"cyclonius",0,100,3,0],[7,"rokcore",1,120,3,8],[8,"wispera",0,100,5,0],[9,"vortigal",1,115,5,8],[10,"fiara",0,130,6,0],[11,"zephra",1,75,6,8],[12,"pax",0,150,7,0],[13,"kindrel",1,85,7,8],[14,"umbrel",0,100,8,0],[15,"abyssor",1,140,8,8]]}';

it('still reads the save, key bindings, World Tour run and Board game written by the deployed build', async () => {
  localStorage.setItem('Taming the Elements', SAVE);
  const loaded = await createSaveStore(() => 1_800_000_100_000).load();
  if (!loaded.ok) throw new Error(JSON.stringify(loaded));
  expect(loaded.value).toMatchObject({ chapter: 3, difficulty: 1.25, tourClears: 2, ladder: { rating: 1620 }, garrison: [{ characterName: 'Curomo' }] });
  const bindings = parseBindings(loaded.value.keyBindings);
  expect([bindings.slot1, bindings.super]).toEqual([['KeyJ'], ['KeyP']]);
  expect(parseRun(TOUR)).toMatchObject({ hero: ['curomo', 'cyclonius', 'echo'], stage: 2, continues: 2, status: 'playing', retries: 1 });
  expect(parseBoardRun(BOARD)?.state.pieces).toHaveLength(16);
});
