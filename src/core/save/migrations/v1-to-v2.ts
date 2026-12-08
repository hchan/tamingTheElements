import type { SaveV1 } from '../v1';
import { newLadderRecord, type SaveV2 } from '../v2';

/** Pure: adds the default ladder record and a zero tour-clear counter; every other field is kept. */
export function migrateV1ToV2(v1: SaveV1): SaveV2 {
  return { ...v1, schemaVersion: 2, ladder: newLadderRecord(), tourClears: 0 };
}
