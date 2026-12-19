// Shared detector for tests/repo/git-fixture-identity.test.ts and tools/ci/mq-add-identity-precheck.ts.
// The PC has no global git identity: a fixture repo that commits, rebases or merges needs a repo-local one
// (tests/repo/helpers/git-fixture.ts `gitInit`, tests/repo/scratch-git-testkit.ts `scratchGit`, which passes `-c user.email`, or an explicit local `user.email`).
const INITS = /'init'|"init"|\bgit init\b/;
const OK = /helpers\/git-fixture|scratch-git-testkit|user\.email|GIT_COMMITTER_EMAIL/;

/** Files that exempt themselves from the identity rule (the guard itself and files that never commit). */
export const IDENTITY_EXEMPT = ['git-fixture-identity.test.ts', 'tests-never-push-real-origin.test.ts', 'workflow-script-refs.test.ts', 'mq-add-identity-precheck.test.ts'];

/** True for a tests/repo/*.test.ts path that the identity rule applies to. */
export function isIdentityChecked(path: string): boolean {
  const m = /^tests\/repo\/([^/]+\.test\.ts)$/.exec(path);
  return m !== null && !IDENTITY_EXEMPT.includes(m[1] ?? '');
}

export function filesMissingIdentity(files: readonly { name: string; text: string }[]): string[] {
  return files.filter((f) => INITS.test(f.text) && !OK.test(f.text)).map((f) => f.name);
}
