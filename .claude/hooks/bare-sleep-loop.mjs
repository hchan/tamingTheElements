// Detector for a bare shell wait loop (until/while whose body sleeps, one line or several).
// Shared by the PreToolUse hook (reject-bare-sleep-loops.mjs) and tests/repo/wait-until.test.ts.

// The sleep must sit between `do` and the first following `done` (a sleep after the loop is not a wait loop).
export const BARE_SLEEP_LOOP = /\b(until|while)\b[^;\n]*(?:;|\n)\s*do\b(?:(?!\bdone\b)[\s\S])*?\bsleep\b/;

const HEREDOC = /<<-?[ \t]*(['"]?)([A-Za-z_]\w*)\1[^\n]*\n[\s\S]*?(?:^|\n)[ \t]*\2[ \t]*(?=\n|$)/g;
const DQUOTED = /"(?:\\[\s\S]|[^"\\])*"/g;
const SQUOTED = /'[^']*'/g;

/** Removes heredoc bodies and quoted strings (commit messages, grep patterns, echo text) so only shell syntax remains. */
export const stripQuoted = (text) => text.replace(HEREDOC, '').replace(DQUOTED, '""').replace(SQUOTED, "''");

/** Raw match with no quote stripping: for scanning markdown, where apostrophes would pair up and hide text (used by wait-until.test.ts). */
export const findBareRaw = (text) => BARE_SLEEP_LOOP.test(text);

/** Hook use: true when the command contains a shell until/while loop whose body sleeps (single or multi line), ignoring quoted text. */
export const findBare = (text) => BARE_SLEEP_LOOP.test(stripQuoted(text));
