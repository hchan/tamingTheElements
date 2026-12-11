import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The PC has no global git identity: a fixture repo that commits, rebases or merges needs a repo-local one
// (tests/repo/helpers/git-fixture.ts `gitInit`, tests/repo/scratch-git-testkit.ts `scratchGit`, which passes `-c user.email`, or an explicit local `user.email`).
const DIR = __dirname;
const INITS = /'init'|"init"|\bgit init\b/;
const OK = /helpers\/git-fixture|scratch-git-testkit|user\.email|GIT_COMMITTER_EMAIL/;

function filesMissingIdentity(files: { name: string; text: string }[]): string[] {
  return files.filter((f) => INITS.test(f.text) && !OK.test(f.text)).map((f) => f.name);
}

describe('tests/repo fixture repos set a local git identity', () => {
  it('flags a file that inits a repo with no helper and no local user.email', () => {
    expect(filesMissingIdentity([{ name: 'a', text: "git('init', '-q')" }])).toEqual(['a']);
    expect(filesMissingIdentity([{ name: 'b', text: "import { gitInit } from './helpers/git-fixture'; gitInit(d)" }])).toEqual([]);
  });

  it('every tests/repo test that runs git init uses the helper or sets user.email', () => {
    const files = readdirSync(DIR)
      .filter((n) => n.endsWith('.test.ts') && !['git-fixture-identity.test.ts', 'tests-never-push-real-origin.test.ts', 'workflow-script-refs.test.ts'].includes(n))
      .map((name) => ({ name, text: readFileSync(join(DIR, name), 'utf8') }));
    expect(filesMissingIdentity(files)).toEqual([]);
  });
});
