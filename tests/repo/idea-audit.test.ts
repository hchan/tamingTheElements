import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { branchMatchesSlug, isStale, newestActivity, STALE_HOURS } from '../../tools/coord/idea-audit';

const H = 3600;
describe('idea-audit age rule', () => {
  const now = 1_000_000;
  it('is stale at exactly the limit, fresh just under', () => {
    expect(isStale(now - STALE_HOURS * H, now)).toBe(true);
    expect(isStale(now - STALE_HOURS * H + 1, now)).toBe(false);
  });
  it('treats missing activity as not stale', () => {
    expect(isStale(null, now)).toBe(false);
    expect(isStale(Number.NaN, now)).toBe(false);
  });
  it('honours a custom limit', () => {
    expect(isStale(now - 2 * H, now, 1)).toBe(true);
  });
  it('newestActivity picks the max and ignores nulls', () => {
    expect(newestActivity([null, 5, 9, 2])).toBe(9);
    expect(newestActivity([null])).toBeNull();
  });
});

describe('idea-audit argv', () => {
  const run = (...args: string[]) => spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/coord/idea-audit.ts', ...args], { encoding: 'utf8', timeout: 180_000 });
  it('exits 2 on an unknown flag, naming it, before any output', () => {
    const r = run('--aply');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--aply');
    expect(r.stderr).toContain('Usage');
    expect(r.stdout).toBe('');
  });
  it('--help and -h print usage and exit 0', () => {
    for (const f of ['--help', '-h']) {
      const r = run(f);
      expect(r.status).toBe(0);
      expect(r.stdout).toContain('Usage');
    }
  });
});

describe('idea-audit branchMatchesSlug', () => {
  it('matches the slug itself or a -<slug> suffix', () => {
    expect(branchMatchesSlug('chat-lobby', 'chat-lobby')).toBe(true);
    expect(branchMatchesSlug('wt-idea-chat-lobby', 'chat-lobby')).toBe(true);
    expect(branchMatchesSlug('wt-gap-red-triage', 'red-triage')).toBe(true);
  });
  it('does not match a longer slug that merely contains it', () => {
    expect(branchMatchesSlug('wt-idea-chat-lobby-01-prematch-dock', 'chat-lobby')).toBe(false);
    expect(branchMatchesSlug('red-triage-overlap-score-test', 'red-triage')).toBe(false);
  });
});
