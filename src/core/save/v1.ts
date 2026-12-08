import {
  DEFAULT_DIFFICULTY,
  DISPLAY_SCALE,
  DEFAULT_GARRISON_SORT_ORDER,
} from '../data/settings';

export interface GarrisonMemberV1 {
  id: string;
  experience: number;
  characterName: string;
  createdTime?: number;
  lastModifiedTime?: number;
  [extra: string]: unknown;
}

/** Historic v1 shape (migration input; the live type is SaveV2). v1 is a v0 superset: same top-level fields, normalised, plus `schemaVersion` and `savedAt`. Unknown fields are kept. */
export interface SaveBaseV1 {
  /** Epoch ms of the last write; taken from v0 `lastModifiedTime` on migration (core never reads a clock). */
  savedAt: number;
  chapter: number;
  garrisonSortOrder: number;
  difficulty: number;
  displaySettings: number;
  garrison: GarrisonMemberV1[];
  createdTime?: number;
  lastModifiedTime?: number;
  completeTime?: number;
  /** Accessibility: absent means "follow the OS `prefers-reduced-motion`". Non-boolean values are ignored. */
  reduceMotion?: boolean;
  /** Accessibility: absent means "follow the OS `prefers-contrast`". Non-boolean values are ignored. */
  highContrast?: boolean;
  /** Remapped keys (`KeyboardEvent.code` lists per action); absent means the default bindings. Sanitised on read. */
  keyBindings?: Record<string, string[]>;
  [extra: string]: unknown;
}

export interface SaveV1 extends SaveBaseV1 {
  schemaVersion: 1;
}

/** The v1 empty state; v0-to-v1 takes its defaults from here. Current code uses newEmptyState (v2). */
export function newEmptyStateV1(): SaveV1 {
  return {
    schemaVersion: 1,
    savedAt: 0,
    chapter: 0,
    garrisonSortOrder: DEFAULT_GARRISON_SORT_ORDER,
    difficulty: DEFAULT_DIFFICULTY,
    displaySettings: DISPLAY_SCALE.Largest, // new players start at Largest; stored saves keep theirs
    garrison: [],
  };
}
