import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mergeQueueArgs, nextRow, parseQueueLine } from '../../tools/ci/mq-runner-pure';

// Bug class (2026-12-23): the live runner was an old ~/claudetmp copy that passed only branch and subject, so a --fix row
// was held by the PC-gate freeze and starved. The repo runner is the only start path; this pins that and its docs.
describe('merge runner: the repo runner is the one start path', () => {
  it('a fix row under a frozen gate is picked and merge:queue gets --fix', () => {
    const rows = ['a\tsa', 'b\tsb\t--fix'];
    const row = nextRow(rows, true);
    expect(row).toBe('b\tsb\t--fix');
    expect(mergeQueueArgs(parseQueueLine(row as string))).toEqual(['pnpm', 'merge:queue', '--fix', 'b', 'sb']);
  });

  it('mq-runner.ts hands the parsed row to mergeQueueArgs, not a bare branch and subject', () => {
    const src = readFileSync('tools/ci/mq-runner.ts', 'utf8');
    expect(src).toContain("spawnSync('corepack', mergeQueueArgs(row)");
    expect(src).not.toMatch(/'merge:queue',\s*branch/);
  });

  it('mq-runner.sh execs the repo runner and the LaunchAgent template points at the script', () => {
    expect(readFileSync('tools/ci/mq-runner.sh', 'utf8')).toContain('tools/ci/mq-runner.ts');
    expect(readFileSync('tools/ci/launchd/dev.tte.mq-runner.plist.tmpl', 'utf8')).toContain('{{REPO}}/tools/ci/mq-runner.sh');
  });

  it('docs name tools/ci/mq-runner.sh as the start path and give the one-time switch step', () => {
    const doc = readFileSync('docs/OPTIMISTIC-CI.md', 'utf8');
    expect(doc).toContain('## Merge runner: one start path (tools/ci/mq-runner.sh)');
    expect(doc).toContain('nightly:install --mq-runner-only');
    expect(doc).toContain('pgrep -fl mq-runner.sh');
  });

  it('no tracked doc, rule or tool names ~/claudetmp/mq-runner.sh as a way to start the runner', () => {
    const files = execFileSync('git', ['ls-files', 'docs', '.claude', 'tools', 'package.json'], { encoding: 'utf8', timeout: 30000 }).split('\n').filter((f) => f && existsSync(f) && !f.endsWith('.png'));
    const hits = files.filter((f) => /(nohup|sh|bash)\s+~\/claudetmp\/mq-runner\.sh/.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});
