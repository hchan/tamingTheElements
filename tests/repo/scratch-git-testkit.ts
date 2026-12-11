import { execFileSync } from 'node:child_process';

/**
 * Runs git inside a scratch repo with a fixed identity and commit signing off, so tests never depend on the
 * machine's git config. Returns untrimmed stdout (utf8); a non-zero exit throws, as execFileSync does.
 * `repo` may be a getter for tests that create the repo in beforeEach.
 */
export function scratchGit(repo: string | (() => string)): (...args: string[]) => string {
  return (...args: string[]): string =>
    execFileSync(
      'git',
      ['-C', typeof repo === 'string' ? repo : repo(), '-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...args],
      { encoding: 'utf8' },
    );
}
