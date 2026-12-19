import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GRANT_FRAMES_PER_SEC, LOBBY_PASS_RUNS, LOBBY_SMOKE_FRAMES_PER_RUN } from '../../tools/live-match-constants';
import { LOBBY_JOIN_FRAMES_PER_RUN } from '../../tools/live-lobby-smoke';
import { repoRoot as ROOT } from './helpers/repo-root';

const doc = readFileSync(join(ROOT, 'docs/ONLINE-LIVE-LOBBY-RUNBOOK.md'), 'utf8');
const liveMatch = readFileSync(join(ROOT, 'tools/live-match.ts'), 'utf8');

describe('lobby runbook numbers match the code', () => {
  it('states the frame grant', () => {
    expect(doc).toContain(`at most ${String(GRANT_FRAMES_PER_SEC)} client-sent frames/s`);
  });
  it('states the lobby pass run count, frames per run and OK steps', () => {
    expect(doc).toContain(`Lobby pass (${String(LOBBY_PASS_RUNS)} runs of open, list, list, leave, ${String(LOBBY_SMOKE_FRAMES_PER_RUN)} frames each`);
    expect(doc).toContain(`${String(LOBBY_PASS_RUNS)} OK steps`);
  });
  it('states the join variant frames and the 12-run repeat', () => {
    expect(doc).toContain(`one host/guest run, ${String(LOBBY_JOIN_FRAMES_PER_RUN)} frames`);
    expect(doc).toContain(`${String(LOBBY_PASS_RUNS)}-run pass, run the command ${String(LOBBY_PASS_RUNS)} times`);
    expect(doc).toContain(`lobby-join: OK (${String(LOBBY_JOIN_FRAMES_PER_RUN)} frames sent)`);
  });
  it('names only flags that live-match.ts knows', () => {
    const known = /const known = new Set\(\[([^\]]*)/.exec(liveMatch)?.[1] ?? '';
    for (const flag of ['--lobby', '--lobby-join']) {
      expect(doc).toContain(`online:live-match ${flag}\``);
      expect(known).toContain(`'${flag}'`);
    }
    expect(liveMatch).toContain("(['lobby', 'lobby-join'] as const)");
  });
});
