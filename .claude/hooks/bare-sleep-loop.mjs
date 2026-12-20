// Detector for a bare shell wait loop (until/while/for whose body sleeps, one line or several).
// Shared by the PreToolUse hook (reject-bare-sleep-loops.mjs) and tests/repo/wait-until.test.ts.

// The sleep must be a command (after ; & | ( { newline do then else), so `grep sleep` is not flagged.
// The sleep must sit between `do` and the first following `done` (a sleep after the loop is not a wait loop).
export const BARE_SLEEP_LOOP = /\b(until|while|for)\b[^;\n]*(?:;|\n)\s*do\b(?:(?!\bdone\b)[\s\S])*?(?<=(?:^|[;&|({\n]|\b(?:do|then|else))[ \t]*)(?:timeout[ \t]+(?:-\S+[ \t]+)*\d\S*[ \t]+)?(?:[\w./-]*\/)?sleep(?![\w./-])/;

const HEREDOC = /<<-?[ \t]*(['"]?)([A-Za-z_]\w*)\1[^\n]*\n[\s\S]*?(?:^|\n)[ \t]*\2[ \t]*(?=\n|$)/g;
// One left-to-right pass, so whichever quote opens first wins and a `"` inside '...' (or a `'` inside "...") is plain text.
const QUOTED = /"(?:\\[\s\S]|[^"\\])*"|'[^']*'/g;

/** Removes heredoc bodies and quoted strings (commit messages, grep patterns, echo text) so only shell syntax remains. */
export const stripQuoted = (text) => text.replace(HEREDOC, '').replace(QUOTED, (q) => (q[0] === '"' ? '""' : "''"));

/** Raw match with no quote stripping: for scanning markdown, where apostrophes would pair up and hide text (used by wait-until.test.ts). */
export const findBareRaw = (text) => BARE_SLEEP_LOOP.test(text);

/** Hook use: true when the command contains a shell until/while loop whose body sleeps (single or multi line), ignoring quoted text. */
export const findBare = (text) => BARE_SLEEP_LOOP.test(stripQuoted(text));
