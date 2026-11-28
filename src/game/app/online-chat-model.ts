/** Pure rules for where the match chat dock shows and which keys open it (no Phaser, no DOM). */
import type { QuickState } from './online-quick-model';

/** States where the dock is visible: the pre-match hero pick (matched .. checking) plus the match and its result. */
const PICK_STATES: readonly QuickState[] = ['matched', 'waiting-pick', 'checking'];
const MATCH_STATES: readonly QuickState[] = ['playing', 'ended'];

export const isPickState = (s: QuickState): boolean => PICK_STATES.includes(s);

export const chatVisibleIn = (s: QuickState): boolean => isPickState(s) || MATCH_STATES.includes(s);

/** Whether `key` (KeyboardEvent.key / .code values) opens the chat in state `s`. During pick only T opens it, Enter stays with the picker. */
export const chatKeyOpens = (s: QuickState, key: { key: string; code?: string }): boolean => {
  if (!chatVisibleIn(s)) return false;
  if (key.code === 'KeyT') return true;
  return key.key === 'Enter' && MATCH_STATES.includes(s);
};
