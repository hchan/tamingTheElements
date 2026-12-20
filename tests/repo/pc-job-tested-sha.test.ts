import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderJob, type JobSpec } from '../../tools/ci/pc-job';
import { runPc } from '../../tools/ci/e2e-route';
import { ranOnTail, ranShaOf, shaLine, shaReasonOf } from '../../tools/ci/e2e-run-sha';
import type { Note } from '../../tools/ci/e2e-route-remote';
import type { Remote } from '../../tools/ci/pc-remote';
import { FAKE, makeDeps, okBody, okShaBody, P, sink } from './e2e-route-testkit';

const spec: JobSpec = {
  id: '20261201-120000-short-sha',
  lane: 'short',
  source: { sha: 'a'.repeat(40) },
  command: ['corepack', 'pnpm', 'e2e'],
  env: {},
  fetch: [],
  preflight: false,
};

describe('pc-job records the sha it tested', () => {
  const { jobSh } = renderJob(spec);

  it('reads git rev-parse HEAD after the checkout and before the run status', () => {
    const checkout = jobSh.indexOf('git checkout -q --detach');
    const revParse = jobSh.indexOf('TESTED_SHA=$(git rev-parse HEAD');
    expect(checkout).toBeGreaterThan(0);
    expect(revParse).toBeGreaterThan(checkout);
    expect(revParse).toBeLessThan(jobSh.indexOf('status running 0 pending'));
  });

  it('turns a green exit without a tested sha into exit 98 before status.json is written', () => {
    const guard = jobSh.indexOf('[ -z "$TESTED_SHA" ] && {');
    expect(guard).toBeGreaterThan(0);
    expect(guard).toBeLessThan(jobSh.indexOf('status done "$rc" "$res"'));
    expect(jobSh).toContain('rc=98');
  });

  it('writes sha and shaReason into status.json, with a reason when the checkout failed', () => {
    expect(jobSh).toMatch(/"sha":"%s","shaReason":"%s"/);
    expect(jobSh).toContain('SHA_REASON="commit unknown on the PC"');
    expect(jobSh).toContain('SHA_REASON="git rev-parse HEAD failed after checkout"');
  });
});

describe('router names a reason when the sha is unknown', () => {
  let root: string;
  let saved: NodeJS.ProcessEnv;
  let remote: Remote;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'r5-')));
    mkdirSync(join(root, 'home'));
    saved = { ...process.env };
    process.env['HOME'] = join(root, 'home');
    remote = { alias: `r5-${String(Math.random()).slice(2)}`, distro: 'Ubuntu', ssh: FAKE };
  });
  afterEach(() => {
    process.env = saved;
    rmSync(root, { recursive: true, force: true });
  });

  it('shaReasonOf reads the job reason or explains the missing file', () => {
    const dir = join(root, 'd');
    mkdirSync(dir);
    expect(shaReasonOf(dir)).toContain('no status.json');
    writeFileSync(join(dir, 'status.json'), '{"state":"done","rc":98,"sha":"","shaReason":"commit unknown on the PC"}');
    expect(shaReasonOf(dir)).toBe('commit unknown on the PC');
    writeFileSync(join(dir, 'status.json'), '{"state":"done","rc":0}');
    expect(shaReasonOf(dir)).toContain('older than the sha record');
  });

  it('a non-object or torn status.json is told apart', () => {
    const dir = join(root, 'shape');
    mkdirSync(dir);
    for (const body of ['null', '[]']) {
      writeFileSync(join(dir, 'status.json'), body);
      expect(shaReasonOf(dir)).toBe('status.json is not a JSON object');
    }
    writeFileSync(join(dir, 'status.json'), '{');
    expect(shaReasonOf(dir)).toBe('status.json is unreadable');
    writeFileSync(join(dir, 'status.json'), '{"shaReason":"r"}');
    expect(shaReasonOf(dir)).toBe('r');
    writeFileSync(join(dir, 'status.json'), 'null');
    writeFileSync(join(dir, 'meta.json'), '{"sha":"abcdef0123456"}');
    expect(ranShaOf(dir)).toBe('abcdef0123456');
  });

  it('shaLine and ranOnTail carry the reason', () => {
    expect(shaLine('abcdef0123', undefined, 'why')).toContain('ran unknown (why)');
    expect(ranOnTail(undefined, new Date(0), 'why')).toMatch(/^sha unknown \(why\), /);
  });

  it('a job whose status.json has the tested sha prints it; one without prints the reason', async () => {
    const inOut = okShaBody; // status.json with the tested sha, next to the out/ content as the real fetch delivers it
    const withSha = inOut.replace('"sha":"abcdef0123456789"', '"sha":"abcdef0123456"');
    const out = sink();
    const note: Note = {};
    await runPc(P('run', '--pc', 'a.spec.ts'), {}, root, makeDeps(remote, withSha, out, sink()), undefined, { note });
    expect(out.text()).toContain('e2e sha: requested abcdef0, ran abcdef0\n');
    expect(note.shaMismatch).toBeUndefined();

    const out2 = sink();
    const note2: Note = {};
    const noSha = inOut.replace('"sha":"abcdef0123456789","shaReason":""', '"sha":"","shaReason":"git rev-parse HEAD failed after checkout"');
    await runPc(P('run', '--pc', 'a.spec.ts'), {}, root, makeDeps(remote, noSha, out2, sink()), undefined, { note: note2 });
    expect(out2.text()).toContain('ran unknown (git rev-parse HEAD failed after checkout)');
    expect(note2.shaReason).toBe('git rev-parse HEAD failed after checkout');
  });

  it('a job that delivers no status.json prints `sha unknown (<reason>)`', async () => {
    // The job never writes status.json, so ctl.sh follow declares it lost after TTE_LOST_POLLS dead polls (0.3 s each, default 100 = 30 s); 2 keeps the same path.
    process.env['TTE_LOST_POLLS'] = '2';
    const noStatus = okBody.split('\n').filter((l) => !l.includes('status.json')).join('\n');
    const out = sink();
    const note: Note = {};
    await runPc(P('run', '--pc', 'a.spec.ts'), {}, root, makeDeps(remote, noStatus, out, sink()), undefined, { note });
    expect(out.text()).toContain('ran unknown (no status.json was fetched from the job)');
    expect(note.shaReason).toBe('no status.json was fetched from the job');
  });
});
