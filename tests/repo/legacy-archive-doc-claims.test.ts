// docs/legacy/ARCHIVE.md and home.md: tag, scripts, fixtures, gitignore and cited paths must exist (read-only git calls).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

const TAG = 'legacy-crafty-1.0';
const archivePath = resolve(root, 'docs/legacy/ARCHIVE.md');
const archive = readFileSync(archivePath, 'utf8');
const home = readFileSync(resolve(root, 'docs/legacy/home.md'), 'utf8');
const git = (...args: string[]): string => execFileSync('git', args, { cwd: root, encoding: 'utf8', timeout: 30_000 });
const scripts = (JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> })
  .scripts;

describe('docs/legacy/ARCHIVE.md claims', () => {
  it('names the tag and the tag exists locally', () => {
    expect(archive).toContain(`**\`${TAG}\`**`);
    expect(git('tag', '-l', TAG).trim()).toBe(TAG);
  });

  it('the single-file restore example and the war file count hold', () => {
    const cited = /git show ([\w.-]+):(war\/[^\s`]+)/.exec(archive);
    expect(cited?.[1]).toBe(TAG);
    expect(git('cat-file', '-t', `${TAG}:${cited?.[2] ?? ''}`).trim()).toBe('blob');
    const n = Number(/(\d+) tracked files/.exec(archive)?.[1]);
    expect(git('ls-tree', '-r', '--name-only', TAG, '--', 'war').trim().split('\n')).toHaveLength(n);
  });

  it('every pnpm script it mentions exists', () => {
    const named = [...archive.matchAll(/pnpm ((?:oracle|test|assets):[\w-]+)/g)].map((m) => m[1] ?? '');
    expect(named).toEqual(expect.arrayContaining(['oracle:restore', 'test:oracle', 'assets:build']));
    for (const s of new Set(named)) expect(scripts[s], s).toBeDefined();
  });

  it('.oracle is gitignored and the fixtures path exists', () => {
    expect(archive).toContain('.oracle');
    expect(git('check-ignore', '.oracle/war').trim()).toBe('.oracle/war');
    expect(existsSync(resolve(root, 'tests/fixtures/legacy'))).toBe(true);
  });

  it('every backticked repo path and relative link it cites exists', () => {
    const paths = [...archive.matchAll(/`((?:tests|tools|src|docs)\/[\w./-]+)`/g)].map((m) => m[1] ?? '');
    expect(paths.length).toBeGreaterThan(3);
    for (const p of paths) expect(existsSync(resolve(root, p)), p).toBe(true);
    const links = [...archive.matchAll(/\]\((\.\.?\/[^)#]+)/g)].map((m) => m[1] ?? '');
    for (const l of links) expect(existsSync(resolve(dirname(archivePath), l)), l).toBe(true);
  });
});

describe('docs/legacy/home.md claims', () => {
  it('cites the retired war/home.html, which is in the tag', () => {
    const cited = /\((war\/[\w.-]+)/.exec(home)?.[1];
    expect(cited).toBe('war/home.html');
    expect(git('cat-file', '-t', `${TAG}:${cited ?? ''}`).trim()).toBe('blob');
  });
});
