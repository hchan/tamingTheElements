/** Pure risk-path classifier: decides whether a changed-file list needs the full gate (risky) or gate:fast (safe). */
export type RiskVerdict = { risk: 'risky' | 'safe'; reason: string };

const RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/^src\/core\//, 'sim core (src/core)'],
  [/(^|\/)version\.ts$/, 'SIM_VERSION'],
  [/^src\/game\/net\//, 'net/replay'],
  [/(^|\/)(net|netcode|replay|replays)(\/|\.|-)/, 'net/replay'],
  [/^tests\/fixtures\/balance\//, 'balance baseline'],
  [/^tests\/fixtures\/replays\//, 'golden replay'],
  [/(golden|baseline)/i, 'golden/balance baseline'],
  [/^tests\/fixtures\//, 'test fixtures'],
  [/^tools\/ci\//, 'CI tooling (tools/ci)'],
  [/^\.github\//, 'CI workflow'],
  [/^\.claude\//, 'agent config (.claude)'],
  [/(^|\/)package\.json$/, 'package.json'],
  [/^pnpm-lock\.yaml$/, 'lockfile'],
  [/^pnpm-workspace\.yaml$/, 'workspace config'],
  [/^(vite|vitest|playwright|eslint)[^/]*\.(config\.)?[cm]?[jt]s$/, 'tool config'],
  [/^playwright[^/]*\.ts$/, 'tool config'],
  [/(^|\/)tsconfig[^/]*\.json$/, 'tsconfig'],
  [/^\.dependency-cruiser/, 'depcruise config'],
];

/** First matching risk rule wins; any risky path makes the whole change risky. */
export function classify(paths: readonly string[]): RiskVerdict {
  for (const raw of paths) {
    const p = raw.replace(/^\.\//, '');
    for (const [re, why] of RULES) if (re.test(p)) return { risk: 'risky', reason: `${why}: ${p}` };
  }
  return { risk: 'safe', reason: 'no risk path touched' };
}
