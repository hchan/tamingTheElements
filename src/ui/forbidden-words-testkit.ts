// Shared test helper (not a test): the player-facing words the menu must never show
// (CLAUDE.md "Player-facing words"). One word list, three derived regexes.
const WORDS = ['classic', 'arcade', 'ruleset', 'capture'];
const ONLINE_EXTRA = ['room', 'friend'];

/** Whole-word match of the forbidden mode words. */
export const FORBIDDEN_WORDS_RE = new RegExp(`\\b(${WORDS.join('|')})\\b`, 'i');
/** Substring match (stricter: also hits "captured", "arcades"). */
export const FORBIDDEN_WORDS_SUBSTRING_RE = new RegExp(WORDS.join('|'), 'i');
/** Whole-word match of the mode words plus the online-only words room and friend. */
export const FORBIDDEN_ONLINE_WORDS_RE = new RegExp(`\\b(${[...WORDS, ...ONLINE_EXTRA].join('|')})\\b`, 'i');
