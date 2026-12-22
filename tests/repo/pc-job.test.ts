import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gateFastCommand, HEALTH_HEADER, LANES, formatHealthRow, renderJob, summarizeHealth, shellQuote, type JobSpec } from '../../tools/ci/pc-job';

let root: string;
beforeEach(() => {
  mkdirSync('.scratch', { recursive: true });
  root = resolve(mkdtempSync(join('.scratch', 'pcjob-')));
});
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

const base = (over: Partial<JobSpec> = {}): JobSpec => ({
  id: '20261118-120000-short-abc123',
  lane: 'short',
  source: { sha: 'a'.repeat(40), ref: 'refs/tte-remote/x', sha256: 'b'.repeat(64), bundle: 'src.bundle' },
  command: ['corepack', 'pnpm', 'e2e', '--', '--grep', 'a b $x'],
  env: { FOO: "it's" },
  fetch: ['.scratch/shots'],
  preflight: true,
  ...over,
});

const bashN = (script: string): void => {
  const f = join(root, 's.sh');
  writeFileSync(f, script);
  const r = spawnSync('bash', ['-n', f], { encoding: 'utf8', timeout: 60_000 });
  expect(r.stderr).toBe('');
  expect(r.status).toBe(0);
};

describe('renderJob', () => {
  for (const lane of ['short', 'full'] as const) {
    it(`renders valid bash for the ${lane} lane`, () => {
      const { jobSh, startSh } = renderJob(base({ lane, direct: true }));
      bashN(jobSh);
      bashN(startSh);
    });
  }

  it('has the lock, the PC-safe env, the ports and the cleanup', () => {
    const { jobSh } = renderJob(base());
    expect(jobSh).toContain('flock -w 60 9');
    expect(jobSh).toContain('locks/short.lock');
    expect(jobSh).toContain('unset DISPLAY WAYLAND_DISPLAY');
    expect(jobSh).toContain('export TTE_E2E_LOCAL=1');
    expect(jobSh).toContain(`E2E_PORT=${String(LANES.short.port)} E2E_PAGES_PORT=${String(LANES.short.port + 1)}`);
    expect(jobSh).toContain('PLAYWRIGHT_HTML_OPEN=never');
    expect(jobSh).toContain('PLAYWRIGHT_JSON_OUTPUT_FILE=');
    expect(jobSh).toContain('TTE_RESULTS=');
    expect(jobSh).toContain('trap ');
    expect(jobSh).toContain('pkill -f -- "--user-data-dir=$TMPDIR"');
    expect(jobSh).toContain('kill -TERM -- "-$PGID"');
    expect(jobSh).toContain('fail 92');
    expect(jobSh).toContain('fail 95');
    expect(jobSh).toContain('fail 96');
    expect(jobSh).toContain('git bundle verify');
    expect(jobSh).toContain('pc-frame-check.cjs');
    expect(jobSh).toContain(`timeout -k 30 ${String(LANES.short.hardSec)}`);
    expect(jobSh).toContain("export FOO='it'\\''s'");
  });

  it('uses the full lane lock and port', () => {
    const { jobSh } = renderJob(base({ lane: 'full' }));
    expect(jobSh).toContain('locks/full.lock');
    expect(jobSh).toContain(`E2E_PORT=${String(LANES.full.port)} `);
  });

  it('skips the preflight and the bundle in sha mode', () => {
    const { jobSh } = renderJob(base({ preflight: false, source: { sha: 'c'.repeat(40) } }));
    expect(jobSh).not.toContain('pc-frame-check');
    expect(jobSh).not.toContain('bundle verify');
    expect(jobSh).toContain(`'${'c'.repeat(40)}'`);
  });

  it('adds trace, reporter, output and workers only for a direct playwright run', () => {
    const direct = renderJob(base({ direct: true, workers: 2, command: ['corepack', 'pnpm', 'exec', 'playwright', 'test', 'tests/e2e/x.spec.ts'] })).jobSh;
    expect(direct).toContain("'--trace=on-first-retry'");
    expect(direct).not.toContain('retain-on-failure');
    expect(direct).toContain('"--reporter=$R"');
    expect(direct).toContain('R=list,json,html; [ -f tools/ci/e2e-reporter.ts ] && R="$R,./tools/ci/e2e-reporter.ts"');
    expect(direct).toContain("export TTE_JOB_ID='20261118-120000-short-abc123' TTE_LANE='short'");
    expect(direct).toContain('"--output=$OUT/test-results"');
    expect(direct).toContain("'--workers=2'");
    expect(renderJob(base()).jobSh).not.toContain('--trace=');
    const hunt = renderJob(base({ direct: true, command: ['playwright', 'test', '--repeat-each=5'] })).jobSh;
    expect(hunt).toContain("'--trace=retain-on-failure'");
    expect(renderJob(base({ lane: 'full', direct: true })).jobSh).toContain('"--reporter=$R"');
  });

  it('waitSec caps the lock wait (default: the lane waitSec)', () => {
    const dflt = renderJob(base()).jobSh;
    expect(dflt).toContain('flock -w 60 9');
    expect(dflt).toContain(`-ge ${String(LANES.short.waitSec)} ]`);
    const capped = renderJob(base({ waitSec: 120 })).jobSh;
    expect(capped).toContain('flock -w 60 9');
    expect(capped).toContain('-ge 120 ]');
    const none = renderJob(base({ waitSec: 0 })).jobSh;
    expect(none).toContain('flock -w 0 9');
    expect(none).toContain('-ge 0 ]');
    bashN(none);
    for (const bad of [-1, 1.5, Number.NaN]) expect(() => renderJob(base({ waitSec: bad }))).toThrow(/bad waitSec/);
  });

  it('records the frame preflight as state/frames-ok or frames-stall', () => {
    const { jobSh } = renderJob(base());
    expect(jobSh).toContain('touch "$BASE/state/frames-ok"');
    expect(jobSh).toContain('touch "$BASE/state/frames-stall"');
    expect(jobSh).toMatch(/frames-stall"; echo "ERROR[^\n]*fail 96/);
    expect(renderJob(base({ preflight: false })).jobSh).not.toContain('state/frames');
  });

  it('rejects unsafe ids and env keys', () => {
    expect(() => renderJob(base({ id: 'a b' }))).toThrow();
    expect(() => renderJob(base({ env: { 'A;B': '1' } }))).toThrow();
  });

  it('round-trips argv through shell quoting', () => {
    const argv = ['--grep', 'a b $x', "it's", '$(touch pwned)', '`x`', '"q"', '', 'a\\b', 'multi\nline'];
    const out = execFileSync('bash', ['-c', `printf '%s\\0' ${argv.map(shellQuote).join(' ')}`], { encoding: 'utf8', cwd: root, timeout: 60_000 });
    expect(out.split('\0').slice(0, -1)).toEqual(argv);
    const { jobSh } = renderJob(base({ command: ['x', ...argv] }));
    expect(jobSh).toContain(argv.map(shellQuote).join(' '));
  });

  it('leaks no Mac path, IPv4 address or user@host', () => {
    const src = readFileSync('tools/ci/pc-job.ts', 'utf8') + readFileSync('tools/ci/pc-snapshot.ts', 'utf8');
    const { jobSh, startSh } = renderJob(base({ direct: true }));
    for (const text of [jobSh, startSh, src]) {
      expect(text).not.toMatch(/\/Users\//);
      expect(text).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
      expect(text).not.toMatch(/\b[\w.-]+@[\w-]+\.[\w.-]+/);
    }
  });

  it('start.sh detaches with setsid and supports fg', () => {
    const { startSh } = renderJob(base());
    expect(startSh).toContain('setsid -f bash job.sh');
    expect(startSh).toContain('= fg');
  });
});

describe('health.csv', () => {
  it('formats rows and summarises samples with the core count', () => {
    const csv = [HEALTH_HEADER, formatHealthRow({ ts: 1, load1: 2, memMb: 9000, cores: 16 }), formatHealthRow({ ts: 31, load1: 6, memMb: 7000, gpu: '50,10', cores: 16 })].join('\n');
    expect(csv.split('\n')[1]).toBe('1,2,9000,,,16');
    expect(summarizeHealth(csv)).toBe('health: 2 samples, nproc 16, load1 avg 4.0 max 6, min free RAM 7000 MB');
    expect(summarizeHealth(HEALTH_HEADER)).toBeNull();
  });
  it('job.sh records nproc and copies health.csv into the fetched out/ dir', () => {
    const { jobSh } = renderJob(base({ lane: 'full', direct: true }));
    expect(jobSh).toContain(HEALTH_HEADER);
    expect(jobSh).toContain('nproc');
    expect(jobSh).toContain('"$OUT/health.csv"');
    expect(jobSh).toContain('"$OUT/run-summary.txt"');
    expect(jobSh).toContain('node=$(node -v');
    expect(jobSh).toContain('arch=$(uname -m)');
  });
  it('job.sh pins node with nvm use from the clone .nvmrc, exit 99 when missing', () => {
    const { jobSh } = renderJob(base({ lane: 'full', direct: true }));
    expect(jobSh).toMatch(/\[ -f \.nvmrc \] && \{ nvm use|if \[ -f \.nvmrc \]; then nvm use[^\n]*fail 99/);
    expect(jobSh.indexOf('nvm use')).toBeGreaterThan(jobSh.indexOf('nvm.sh'));
    expect(jobSh.indexOf('nvm use')).toBeLessThan(jobSh.indexOf('pnpm install --frozen-lockfile'));
  });
});

describe('gate:fast base on the detached PC checkout', () => {
  const gate = (over: Partial<JobSpec> = {}): JobSpec => base({ lane: 'unit', kind: 'gate', fast: true, command: [], env: {}, preflight: false, ...over });
  it('passes the explicit base to gate:fast, with a HEAD~1 fallback when the clone lacks it', () => {
    const sha = 'c'.repeat(40);
    const { jobSh } = renderJob(gate({ fastBase: sha }));
    expect(jobSh).toContain(`gate:fast --base "$(git cat-file -e ${sha}^{commit}`);
    expect(jobSh).toContain('|| echo HEAD~1)"');
    bashN(jobSh);
  });
  it('renders the plain gate:fast without a base, and gate:commit never takes one', () => {
    expect(renderJob(gate()).jobSh).not.toContain('--base');
    expect(renderJob(gate({ fast: false, fastBase: 'c'.repeat(40) })).jobSh).not.toContain('--base');
  });
  it('rejects a base that is not a hex sha (no shell injection)', () => {
    expect(() => gateFastCommand('x; rm -rf /')).toThrow(/hex sha/);
  });
});

describe('renderJob swallowed steps', () => {
  it('warns in the job log when the browser install or the result fetch fails, without changing rc', () => {
    const { jobSh } = renderJob(base());
    expect(jobSh).toContain('playwright install chromium >/dev/null 2>&1 || echo "WARN pc-job: playwright install exit $?"');
    expect(jobSh).toContain('} || echo "WARN pc-job: result fetch exit $?"\nfinish "$RC"');
    expect(jobSh).not.toMatch(/\|\| true\nfinish/);
  });
});

describe('full lane runs 3 workers with 1 retry (nightly e2e to 30 min, owner 2026-12-20)', () => {
  it('renders --workers=3 and TTE_E2E_RETRIES=1 for a full-lane direct run, none of it on the short lane', () => {
    const cmd = ['corepack', 'pnpm', 'exec', 'playwright', 'test', 'tests/e2e/x.spec.ts'];
    const full = renderJob(base({ direct: true, lane: 'full', command: cmd })).jobSh;
    expect(full).toContain("'--workers=3'");
    expect(full).toContain('export TTE_E2E_RETRIES=1');
    const short = renderJob(base({ direct: true, lane: 'short', command: cmd })).jobSh;
    expect(short).toContain("'--workers=1'");
    expect(short).not.toContain('TTE_E2E_RETRIES');
  });
});
