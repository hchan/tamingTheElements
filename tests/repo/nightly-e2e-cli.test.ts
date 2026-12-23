import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COLLECT_CORRUPT_STATUS, collect, main, readStatus, status, submit, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('b');
let dir: string;
let calls: { cmd: string; args: string[]; env: Record<string, string | undefined> }[];
let out: string;
let err: string;

function deps(run: (cmd: string, args: readonly string[]) => RunResult, env: Record<string, string> = {}): Deps {
  return {
    env,
    repo: join(dir, 'repo'),
    statusDir: join(dir, 'gate'),
    now: () => new Date('2026-11-20T06:00:00Z'),
    run: (cmd, args, _cwd, e) => {
      calls.push({ cmd, args: [...args], env: { ...e } });
      return run(cmd, args);
    },
    out: (s) => {
      out += s;
    },
    err: (s) => {
      err += s;
    },
  };
}
const ok = (stdout = '', stderr = ''): RunResult => ({ code: 0, stdout, stderr });

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-test-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  calls = [];
  out = '';
  err = '';
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const submitRun = (routerCode = 0) => (cmd: string, args: readonly string[]): RunResult => {
  if (cmd === 'git' && args[0] === 'rev-parse') return ok(`${SHA}\n`);
  if (cmd === 'corepack') return { code: routerCode, stdout: 'detached: pnpm e2e:remote -- --pc-attach raw-9 | --pc-cancel raw-9\n', stderr: routerCode === 0 ? 'queued raw-9 in cpu-full\n' : 'PC unreachable\n' };
  return ok();
};

describe('nightly-e2e submit', () => {
  it('queues the full suite on the PC and records pending', () => {
    expect(submit(deps(submitRun()))).toBe(0);
    const router = calls.find((c) => c.args.includes('--full'));
    expect(router?.args).toEqual(expect.arrayContaining(['run', '--full', '--pc-detach']));
    expect(router?.env['TTE_E2E_VIA_QUEUE']).toBe('1');
    expect(router?.args.join(' ')).not.toMatch(/--local/);
    expect(readStatus(join(dir, 'gate'))).toMatchObject({ state: 'pending', sha: SHA, rawId: 'raw-9' });
  });
  it('tests the tip of local main (unpushed commits included), not origin/main', () => {
    submit(deps(submitRun()));
    const revParse = calls.find((c) => c.cmd === 'git' && c.args[0] === 'rev-parse');
    expect(revParse?.args).toEqual(['rev-parse', 'main']);
  });
  it('records not-run (never pass) when the PC is unreachable', () => {
    expect(submit(deps(submitRun(94)))).toBe(0);
    expect(readStatus(join(dir, 'gate'))?.state).toBe('not-run');
    expect(err).toContain('not-run');
  });
  it('keeps the last 20 redacted router lines in the not-run record and the submit log', () => {
    const lines = Array.from({ length: 25 }, (_, i) => `router line ${String(i + 1)}`);
    lines[24] = 'ssh: connect to host 192.168.1.50 as henry@192.168.1.50 failed';
    const run = (cmd: string, args: readonly string[]): RunResult =>
      cmd === 'corepack' && args.includes('--pc-detach') ? { code: 94, stdout: '', stderr: `${lines.join('\n')}\n` } : submitRun()(cmd, args);
    expect(submit(deps(run))).toBe(0);
    const reason = readStatus(join(dir, 'gate'))?.reason ?? '';
    expect(reason).toContain('router line 6');
    expect(reason).not.toContain('router line 5 ');
    expect(reason).toContain('<user>@<addr>');
    expect(reason).not.toMatch(/192\.168|henry/);
    expect(err).toContain('router line 25'.replace('25', '24'));
    expect(err).not.toMatch(/192\.168|henry/);
  });
  it('refuses with a Mac-forcing or CI env and touches nothing', () => {
    for (const k of ['CI', 'TTE_E2E_LOCAL', 'TTE_ALLOW_MAC_E2E']) expect(submit(deps(submitRun(), { [k]: '1' }))).toBe(2);
    expect(calls).toHaveLength(0);
    expect(readStatus(join(dir, 'gate'))).toBeUndefined();
  });
});

describe('nightly-e2e submit precheck (gate:commit runs after the PC job is queued; red cancels it)', () => {
  const gateRun = (gateCode: number, thrown = false) => (cmd: string, args: readonly string[]): RunResult => {
    if (cmd === 'corepack' && args.includes('gate:commit')) {
      if (thrown) throw new Error('spawn blew up');
      return { code: gateCode, stdout: `${Array.from({ length: 50 }, (_, i) => `line ${String(i)}`).join('\n')}\n`, stderr: 'lint error\n' };
    }
    return submitRun()(cmd, args);
  };
  const order = (): string[] => calls.filter((c) => c.cmd === 'corepack').map((c) => (c.args.includes('gate:commit') ? 'gate' : c.args.includes('install') ? 'install' : c.args.includes('--pc-cancel') ? 'cancel' : 'router'));
  it('queues the e2e first, then runs gate:commit without credentials, and records pass', () => {
    expect(submit(deps(gateRun(0), { GITHUB_TOKEN: 'x', PATH: '/bin' }))).toBe(0);
    expect(order()).toEqual(['router', 'install', 'gate']);
    const g = calls.find((c) => c.args.includes('gate:commit'));
    expect(g?.env['GITHUB_TOKEN']).toBeUndefined();
    expect(g?.env['GIT_CONFIG_KEY_0']).toBe('remote.origin.pushurl');
    const p = JSON.parse(readFileSync(join(dir, 'gate', 'nightly-precheck.json'), 'utf8')) as Record<string, unknown>;
    expect(p).toMatchObject({ pass: true, sha: SHA });
    expect(p['tail']).toBeUndefined();
    expect(readStatus(join(dir, 'gate'))?.state).toBe('pending');
    status(deps(() => ok()));
    expect(out).toContain('precheck gate:commit at bbbbbbb: pass');
  });
  it('a red gate exits 0, cancels the queued job exactly once, records not-run with the reason and the last 30 lines', () => {
    expect(submit(deps(gateRun(1)))).toBe(0);
    expect(order()).toEqual(['router', 'install', 'gate', 'cancel']);
    expect(calls.filter((c) => c.args.includes('--pc-cancel') && c.args.includes('raw-9'))).toHaveLength(1);
    const st = readStatus(join(dir, 'gate'));
    expect(st?.state).toBe('not-run');
    expect(JSON.stringify(st)).toContain('precheck failed at bbbbbbb; not submitted');
    expect(err).toContain('precheck failed at bbbbbbb; not submitted');
    expect(out).toContain('precheck gate:commit at bbbbbbb: FAIL');
    const p = JSON.parse(readFileSync(join(dir, 'gate', 'nightly-precheck.json'), 'utf8')) as { pass: boolean; tail: string[] };
    expect(p.pass).toBe(false);
    expect(p.tail).toHaveLength(30);
    expect(p.tail.at(-1)).toBe('lint error');
    out = '';
    status(deps(() => ok()));
    expect(out).toContain('precheck gate:commit at bbbbbbb: FAIL');
    expect(out).toContain('| lint error');
  });
  it('a red gate names the failing test file in the not-run reason and keeps the precheck failed prefix', () => {
    const run = (cmd: string, args: readonly string[]): RunResult =>
      cmd === 'corepack' && args.includes('gate:commit') ? { code: 1, stdout: ' FAIL  tests/repo/x.test.ts > a\n', stderr: '' } : submitRun()(cmd, args);
    expect(submit(deps(run))).toBe(0);
    const reason = readStatus(join(dir, 'gate'))?.reason ?? '';
    expect(reason).toContain('tests/repo/x.test.ts');
    expect(reason.startsWith('precheck failed')).toBe(true);
    expect(err).toContain('tests/repo/x.test.ts');
  });
  it('a red gate on a sha main has since left is retested once on the new tip, and submits when that passes', () => {
    const NEW = 'c'.repeat(40);
    let revs = 0;
    let gates = 0;
    const run = (cmd: string, args: readonly string[]): RunResult => {
      if (cmd === 'git' && args[0] === 'rev-parse') return ok(`${revs++ === 0 ? SHA : NEW}\n`);
      if (cmd === 'corepack' && args.includes('gate:commit')) return { code: gates++ === 0 ? 1 : 0, stdout: '', stderr: 'FAIL x\n' };
      return submitRun()(cmd, args);
    };
    expect(submit(deps(run))).toBe(0);
    expect(order()).toEqual(['router', 'install', 'gate', 'install', 'gate', 'cancel', 'router']);
    expect(readStatus(join(dir, 'gate'))).toMatchObject({ state: 'pending', sha: NEW });
    expect(calls.some((c) => c.cmd === 'git' && c.args.join(' ') === `checkout --detach --force ${NEW}`)).toBe(true);
  });
  it('a red gate on an unchanged tip is not retested', () => {
    expect(submit(deps(gateRun(1)))).toBe(0);
    expect(order()).toEqual(['router', 'install', 'gate', 'cancel']);
  });
  it('a thrown gate run does not fail or block the submit', () => {
    expect(submit(deps(gateRun(0, true)))).toBe(0);
    expect(err).toContain('precheck');
    expect(readStatus(join(dir, 'gate'))?.state).toBe('pending');
  });
  it('a passing gate still records not-run when the router cannot queue the e2e', () => {
    const run = (cmd: string, args: readonly string[]): RunResult =>
      cmd === 'corepack' && args.includes('--full') ? { code: 94, stdout: '', stderr: 'PC unreachable\n' } : gateRun(0)(cmd, args);
    expect(submit(deps(run))).toBe(0);
    expect(order()).toEqual(['router']); // no job id: nothing to precheck or cancel
    expect(readStatus(join(dir, 'gate'))?.state).toBe('not-run');
  });
});

describe('nightly-e2e collect', () => {
  it('a corrupt status file gives a stderr line, exit 5 and unchanged bytes', () => {
    mkdirSync(join(dir, 'gate'), { recursive: true });
    const p = join(dir, 'gate', 'nightly-status.json');
    writeFileSync(p, '{"schema":1,"state":"pend');
    const before = readFileSync(p);
    expect(collect(deps(() => ok()))).toBe(COLLECT_CORRUPT_STATUS);
    expect(COLLECT_CORRUPT_STATUS).toBe(5);
    expect(err).toContain(p);
    expect(err).toContain('corrupt status');
    expect(out).not.toContain('nothing to collect');
    expect(readFileSync(p).equals(before)).toBe(true);
    // Only the shadow-evidence sha lookup runs; no router, install or tree call (the fake returns an empty sha).
    expect(calls.map((c) => c.args.join(' '))).toEqual(['rev-parse main']);
  });
  it('an empty rev-parse main result never produces a ^{tree} call', () => {
    mkdirSync(join(dir, 'gate'), { recursive: true });
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), '{"schema":1,"state":"pend');
    expect(collect(deps(() => ok()))).toBe(COLLECT_CORRUPT_STATUS);
    expect(calls.some((c) => c.args.some((a) => a.includes('^{tree}')))).toBe(false);
  });
  it('a missing status file is still nothing to collect, exit 0', () => {
    expect(collect(deps(() => ok()))).toBe(0);
    expect(out).toContain('nothing to collect (no status)');
    expect(err).toBe('');
  });
  const seedPending = (): void => {
    submit(deps(submitRun(), { TTE_NIGHTLY_TARGET: 'tip' })); // opt-out: a repeat submit of one sha must not be skipped as an unchanged night
    calls = [];
  };
  const attachRun = (code: number, results?: unknown) => (cmd: string, args: readonly string[]): RunResult => {
    if (cmd !== 'corepack') return ok();
    const to = calls[calls.length - 1]?.env['PLAYWRIGHT_JSON_OUTPUT_FILE'];
    if (results !== undefined && to) writeFileSync(to, JSON.stringify(results));
    expect(args).toContain('--pc-attach');
    return { code, stdout: '', stderr: `e2e ran on: PC (queue job raw-9, full lane) -> exit ${String(code)}\n` };
  };
  it('records red with failing tests', () => {
    seedPending();
    const results = { suites: [{ file: 'a.spec.ts', specs: [{ title: 'boom', file: 'a.spec.ts', tests: [{ status: 'unexpected' }] }] }] };
    collect(deps(attachRun(1, results)));
    const s = readStatus(join(dir, 'gate'));
    expect(s?.state).toBe('red');
    expect(s?.failed).toEqual([{ file: 'a.spec.ts', title: 'boom' }]);
    expect(s?.ranOn).toContain('PC');
    expect(readFileSync(join(dir, 'gate', 'nightly-history.jsonl'), 'utf8').split('\n').filter(Boolean)).toHaveLength(2);
  });
  it('counts preview EXITED and gave up lines from the fetched server logs into previewExited', () => {
    seedPending();
    const raw = readStatus(join(dir, 'gate'))?.rawId ?? '';
    const ld = join(dir, 'repo', '.scratch', 'nightly-wt', '.scratch', 'remote-e2e', raw);
    mkdirSync(ld, { recursive: true });
    writeFileSync(join(ld, 'e2e-server.log'), '[t] preview EXITED unexpectedly after 3.0 s: code 1\nok line\n[t] preview EXITED unexpectedly after 9.0 s: signal\n');
    collect(deps(attachRun(0, { suites: [{ file: 'a', specs: [{ title: 't', file: 'a', tests: [{ status: 'expected' }] }] }] })));
    expect(readStatus(join(dir, 'gate'))?.previewExited).toBe(2);
    out = '';
    status(deps(() => ok()));
    expect(out).toContain('preview server exits: 2');
  });
  it('writes previewExited 0 on a clean night', () => {
    seedPending();
    collect(deps(attachRun(0, { suites: [{ file: 'a', specs: [{ title: 't', file: 'a', tests: [{ status: 'expected' }] }] }] })));
    expect(readStatus(join(dir, 'gate'))?.previewExited).toBe(0);
  });
  describe('known-red close proposal', () => {
    const seedKnownRed = (): string => {
      const f = join(dir, 'repo', 'tools', 'ci', 'known-red.json');
      mkdirSync(join(dir, 'repo', 'tools', 'ci'), { recursive: true });
      writeFileSync(f, JSON.stringify({ entries: [{ file: 'a.spec.ts', titleIncludes: 'boom', firstSeen: '2026-11-01' }] }));
      return f;
    };
    const closable = join('gate', 'known-red-closable.json');
    it('a green run writes known-red-closable.json and leaves the tracked file alone', () => {
      const f = seedKnownRed();
      const before = readFileSync(f, 'utf8');
      seedPending();
      collect(deps(attachRun(0, { suites: [{ file: 'a.spec.ts', specs: [{ title: 'boom', file: 'a.spec.ts', tests: [{ status: 'expected' }] }] }] })));
      const p = JSON.parse(readFileSync(join(dir, closable), 'utf8')) as { closable: unknown };
      expect(p.closable).toEqual([{ file: 'a.spec.ts', titleIncludes: 'boom' }]);
      expect(readFileSync(f, 'utf8')).toBe(before);
    });
    it('a red run does not write known-red-closable.json', () => {
      seedKnownRed();
      seedPending();
      collect(deps(attachRun(1, { suites: [{ file: 'a.spec.ts', specs: [{ title: 'boom', file: 'a.spec.ts', tests: [{ status: 'unexpected' }] }] }] })));
      expect(readStatus(join(dir, 'gate'))?.state).toBe('red');
      expect(existsSync(join(dir, closable))).toBe(false);
    });
  });
  it('records pass on exit 0 with results, not-run without', () => {
    seedPending();
    collect(deps(attachRun(0, { suites: [{ file: 'a', specs: [{ title: 't', file: 'a', tests: [{ status: 'expected' }] }] }] })));
    expect(readStatus(join(dir, 'gate'))?.state).toBe('pass');
    seedPending();
    collect(deps(attachRun(94)));
    const s = readStatus(join(dir, 'gate'));
    expect(s?.state).toBe('not-run');
    expect(s?.reason).toBe('PC unreachable');
  });
  it('a failed collect keeps the last 12 stderr lines, redacted, and status prints them', () => {
    seedPending();
    const noise = Array.from({ length: 20 }, (_, i) => `line ${String(i + 1)}`).join('\n');
    collect(deps((cmd) => (cmd === 'corepack' ? { code: 94, stdout: '', stderr: `${noise}\nssh henry@gpu.lan failed to 10.1.2.3 in /Users/henry/x\n` } : ok())));
    const s = readStatus(join(dir, 'gate'));
    expect(s?.state).toBe('not-run');
    expect(s?.collectTail).toHaveLength(12);
    expect(s?.collectTail?.[0]).toBe('line 10');
    const raw = readFileSync(join(dir, 'gate', 'nightly-status.json'), 'utf8');
    expect(raw).not.toMatch(/10\.1\.2\.3|henry@|gpu\.lan|\/Users\/henry/);
    out = '';
    status(deps(() => ok()));
    expect(out.split('\n').filter((l) => l.trim() === 'line 20')).toHaveLength(1);
  });
  it('a status file without collectTail validates; a malformed collectTail does not', () => {
    seedPending();
    const p = join(dir, 'gate', 'nightly-status.json');
    expect(readStatus(join(dir, 'gate'))?.state).toBe('pending');
    const o = JSON.parse(readFileSync(p, 'utf8')) as Record<string, unknown>;
    writeFileSync(p, JSON.stringify({ ...o, collectTail: [1] }));
    expect(readStatus(join(dir, 'gate'))).toBeUndefined();
  });
  it('does nothing without a pending job; status never fails', () => {
    expect(collect(deps(() => ok()))).toBe(0);
    expect(calls).toHaveLength(0);
    expect(status(deps(() => ok()))).toBe(0);
    expect(out).toContain('not-run');
    mkdirSync(join(dir, 'gate'), { recursive: true });
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), '{corrupt');
    expect(main(['--', 'status'], deps(() => ok()))).toBe(0);
    expect(main(['bogus'], deps(() => ok()))).toBe(2);
  });
});
