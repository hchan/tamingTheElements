/** New-game save (legacy GamePersist.saveStart): a random playable race at XP 1, chapter 1, default settings. */
import {
  DEFAULT_DIFFICULTY,
  DISPLAY_SCALE,
  DEFAULT_GARRISON_SORT_ORDER,
} from '../data/settings';
import type { Sfc32 } from '../rng/sfc32';
import { newLadderRecord, type SaveV2 } from '../save/v2';
import { metaIdSource } from './garrison';
import type { Clock } from './garrison';
import { OPPONENT_POOL } from './opponents';

export function newGame(meta: Sfc32, clock: Clock): SaveV2 {
  const characterName = meta.pick(OPPONENT_POOL); // legacy charactersArray: no last boss, no Dummy
  const id = metaIdSource(meta).next();
  const now = clock.now();
  return {
    schemaVersion: 2,
    savedAt: now,
    chapter: 1,
    garrisonSortOrder: DEFAULT_GARRISON_SORT_ORDER,
    difficulty: DEFAULT_DIFFICULTY,
    displaySettings: DISPLAY_SCALE.Largest, // new players start at Largest; stored saves keep theirs
    garrison: [{ id, experience: 1, characterName, createdTime: now, lastModifiedTime: now }],
    createdTime: now,
    lastModifiedTime: now,
    ladder: newLadderRecord(),
    tourClears: 0,
  };
}
