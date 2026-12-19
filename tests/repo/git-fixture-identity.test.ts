import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { filesMissingIdentity, IDENTITY_EXEMPT } from '../../tools/ci/git-fixture-identity-pure';

// Detector and rationale live in tools/ci/git-fixture-identity-pure.ts (shared with mq-add-identity-precheck).
const DIR = __dirname;

describe('tests/repo fixture repos set a local git identity', () => {
  it('flags a file that inits a repo with no helper and no local user.email', () => {
    expect(filesMissingIdentity([{ name: 'a', text: "git('init', '-q')" }])).toEqual(['a']);
    expect(filesMissingIdentity([{ name: 'b', text: "import { gitInit } from './helpers/git-fixture'; gitInit(d)" }])).toEqual([]);
  });

  it('every tests/repo test that runs git init uses the helper or sets user.email', () => {
    const files = readdirSync(DIR)
      .filter((n) => n.endsWith('.test.ts') && !IDENTITY_EXEMPT.includes(n))
      .map((name) => ({ name, text: readFileSync(join(DIR, name), 'utf8') }));
    expect(filesMissingIdentity(files)).toEqual([]);
  });
});
