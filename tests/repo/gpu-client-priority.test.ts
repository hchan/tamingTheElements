import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { queueClient } from '../../tools/gpu-queue/client';

/** Stub `ssh`: logs the remote command line, answers `version` with the given caps (or exit 1) and `submit-raw` with an id. */
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const setup = (versionReply: object | 'fail') => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const dir = mkdtempSync(join(process.cwd(), '.scratch', 'prio-'));
  dirs.push(dir);
  const log = join(dir, 'log');
  const ssh = join(dir, 'ssh');
  const ver = versionReply === 'fail' ? 'exit 1' : `echo '${JSON.stringify({ proto: 1, ...versionReply })}'`;
  writeFileSync(ssh, `#!/bin/sh\ncat >/dev/null\necho "$*" >> '${log}'\ncase "$*" in\n*submit-raw*) echo '{"proto":1,"id":"raw-x"}';;\n*version*) ${ver};;\nesac\n`);
  chmodSync(ssh, 0o755);
  const job = join(dir, 'job');
  mkdirSync(job);
  writeFileSync(join(job, 'job.sh'), 'exit 0\n');
  const sink = { write: () => true } as unknown as NodeJS.WritableStream;
  const q = queueClient({ alias: 'pc-alias', distro: 'd', ssh }, { TTE_JOBS_OWNER: 'o1', TTE_JOBS_TOKEN: 'tok' }, dir, sink);
  const submits = (): string[] => readFileSync(log, 'utf8').split('\n').filter((l) => l.includes('submit-raw'));
  return { q, job, submits };
};

describe('queueClient.submitRaw priority', () => {
  it('sends --priority high only when the server lists raw-priority', async () => {
    const a = setup({ caps: ['raw-e2e'] });
    expect(await a.q.submitRaw('cpu-short', 'j1', a.job, 'high')).toBe('raw-x');
    expect(a.submits()[0]).not.toContain('--priority');
    const b = setup({ caps: ['raw-e2e', 'raw-priority'] });
    await b.q.submitRaw('cpu-short', 'j1', b.job, 'high');
    expect(b.submits()[0]).toContain('--priority high');
  });
  it('never sends the flag for a normal job', async () => {
    const a = setup({ caps: ['raw-e2e', 'raw-priority'] });
    await a.q.submitRaw('cpu-short', 'j1', a.job);
    expect(a.submits()[0]).not.toContain('--priority');
  });
  it('a failing version call means no flag and the submit still succeeds', async () => {
    const a = setup('fail');
    expect(await a.q.submitRaw('cpu-short', 'j1', a.job, 'high')).toBe('raw-x');
    expect(a.submits()[0]).not.toContain('--priority');
  });
});
