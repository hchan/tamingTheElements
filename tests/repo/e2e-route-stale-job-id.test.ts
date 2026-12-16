import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runRouted as runRoutedPolicy, type Deps } from '../../tools/ci/e2e-route';
import type { Remote } from '../../tools/ci/pc-remote';
import { FAKE, failBody, fakeIo, makeDeps, okBody, P, ranOn, sink, UP } from './e2e-route-testkit';

// idea e2e-route-stale-job-id: the "ran on" line must name THIS attempt's job, not an earlier attempt's (lastId stays for reattach only).
const runRouted: typeof runRoutedPolicy = (p, env, ...rest) => runRoutedPolicy(p, { TTE_E2E_FALLBACK: 'mac', TTE_E2E_VIA_QUEUE: '0', ...env }, ...rest);

describe('e2e ran on: job id of the last PC attempt', () => {
  let root: string;
  let saved: NodeJS.ProcessEnv;
  let remote: Remote;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'sj-')));
    mkdirSync(join(root, 'home'));
    saved = { ...process.env };
    process.env['HOME'] = join(root, 'home');
    delete process.env['FAKE_SSH_DOWN'];
    remote = { alias: `sj-${String(Math.random()).slice(2)}`, distro: 'Ubuntu', ssh: FAKE };
  });
  afterEach(() => {
    process.env = saved;
    rmSync(root, { recursive: true, force: true });
  });

  it('a later attempt that submits nothing does not print the earlier job id', async () => {
    const io = fakeIo([UP]);
    // After the first PC attempt (bundle failure, exit 92, retried) the PC drops off: attempt 2 fails at the ping, before any job id exists.
    io.noteExit = (c) => {
      io.noted.push(c);
      process.env['FAKE_SSH_DOWN'] = '1';
    };
    const err = sink();
    const d: Deps = makeDeps(remote, failBody(92), sink(), err);
    await runRouted(P('run'), {}, root, d, io);
    const first = /^PC job (\S+) /m.exec(err.text())?.[1];
    expect(first).toMatch(/^\S+$/);
    expect(io.noted[0]).toBe(92);
    expect(io.noted.length).toBeGreaterThan(1);
    expect(ranOn(err)).toContain('PC (job ?');
    expect(ranOn(err)).not.toContain(first as string);
  });

  it('a reattach after exit 255 still names and targets the earlier job id', async () => {
    const count = join(root, 'follows');
    const wrap = join(root, 'ssh-wrap.sh');
    writeFileSync(wrap, `#!/bin/bash\nif [[ " $* " == *" follow "* ]]; then echo f >> '${count}'; if [ "$(wc -l < '${count}')" -le 2 ]; then exit 255; fi; fi\nexec '${FAKE}' "$@"\n`, { mode: 0o755 });
    remote.ssh = wrap;
    const err = sink();
    const d: Deps = makeDeps(remote, okBody, sink(), err);
    d.follow = { caffeinate: false, backoffMs: 20, budgetMs: 0 };
    const io = fakeIo([UP]);
    expect(await runRouted(P('run'), {}, root, d, io)).toBe(0);
    expect(io.noted).toEqual([255, 0]);
    const id = /^PC job (\S+) /m.exec(err.text())?.[1];
    expect(id).toMatch(/^\S+$/);
    expect(ranOn(err)).toContain(`PC (job ${id as string},`);
  });
});
