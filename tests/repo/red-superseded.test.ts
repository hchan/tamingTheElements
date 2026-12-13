import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addNotice } from '../../tools/ci/red-notices';
import { cleanGitEnv, liveNoticesBlock, liveNoticesText, splitSuperseded } from '../../tools/ci/red-superseded';

const n = (id: string, sha: string, acked = false) => ({ id, at: 'x', sha, failed: ['a'], acked, redmain: false });

describe('red-superseded', () => {
  it('hides unacked notices older than the green sha and says so', () => {
    const out = liveNoticesBlock([n('rn1', 'aaaaaaa'), n('rn2', 'bbbbbbb')], (s) => s === 'aaaaaaa', 'ccccccc1234');
    expect(out).toContain('rn2 ');
    expect(out).not.toContain('rn1 x');
    expect(out).toContain('hidden: superseded by green ccccccc; ids rn1');
  });
  it('shows (none) when nothing is open', () => {
    expect(liveNoticesBlock([n('rn1', 'a', true)], () => true, 'g')).toBe('(none)');
    expect(splitSuperseded([n('rn1', 'a')], () => false).live).toHaveLength(1);
  });
  it('cleanGitEnv drops every GIT_* variable and keeps the rest', () => {
    const out = cleanGitEnv({ GIT_DIR: '/x', GIT_INDEX_FILE: 'i', PATH: '/bin', HOME: '/h' });
    expect(out).toEqual({ PATH: '/bin', HOME: '/h' });
  });
  it('shows torn red-notice lines instead of dropping them', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const gate = mkdtempSync(join(process.cwd(), '.scratch', 'rt-'));
    writeFileSync(join(gate, 'red-notices.jsonl'), '{"torn":\n');
    const only = liveNoticesText(gate);
    expect(only).not.toBe('(none)');
    expect(only).toContain('1 unreadable');
    addNotice(gate, { at: new Date(0), sha: 'abcdef1', failed: ['zz-live'], redmain: false });
    const text = liveNoticesText(gate);
    expect(text).toContain('zz-live');
    expect(text).toContain('1 unreadable red-notice line(s)');
  });
  it('reads lastGreenSha and git ancestry from a real gate dir', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const root = mkdtempSync(join(process.cwd(), '.scratch', 'rs-'));
    const git = (...a: string[]): string =>
      execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', '-c', 'safe.directory=*', ...a], {
        encoding: 'utf8',
        timeout: 60_000,
        env: cleanGitEnv(),
      }).trim();
    git('init', '-q');
    git('commit', '-q', '--allow-empty', '-m', 'one');
    const old = git('rev-parse', 'HEAD').slice(0, 7);
    git('commit', '-q', '--allow-empty', '-m', 'two');
    const green = git('rev-parse', 'HEAD');
    const gate = join(root, '.git', 'tte-gate');
    mkdirSync(gate);
    addNotice(gate, { at: new Date(0), sha: old, failed: ['zz-old'], redmain: false });
    addNotice(gate, { at: new Date(1), sha: green, failed: ['zz-live'], redmain: false });
    writeFileSync(join(gate, 'pc-gate-status.json'), JSON.stringify({ lastGreenSha: green }));
    const text = liveNoticesText(gate);
    expect(text).toContain('zz-live');
    expect(text).not.toContain('zz-old');
    expect(text).toContain('superseded by green');
  });
});
