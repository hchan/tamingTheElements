import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { main, type FixDeps } from '../../tools/ci/nightly-fix';
import { earlyExitStatus, type PushStatus } from '../../tools/ci/nightly-push';
import { appendStages, collectResult, precheckResult, pushResult, stageLine, STAGES_FILE, type PrecheckOutcome, type StageLine } from '../../tools/ci/nightly-stage';
import { result } from '../../tools/ci/result';
import { pendingStatus, type NightlyState } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');
const NOW = (): Date => new Date(2026, 10, 20, 2, 0, 0);
const ISO = NOW().toISOString();

describe('stage mappers', () => {
  it('precheck: every outcome', () => {
    const table: [PrecheckOutcome, string][] = [['pass', 'ok'], ['fail', 'red'], ['error', 'infra-lost']];
    for (const [o, v] of table) expect(precheckResult(o).verdict).toBe(v);
  });
  it('collect: every NightlyState and a missing status', () => {
    const base = pendingStatus(SHA, 'raw', ISO);
    const table: [NightlyState, string][] = [['pass', 'ok'], ['red', 'red'], ['not-run', 'not-run'], ['pending', 'not-run']];
    for (const [state, v] of table) expect(collectResult({ ...base, state, ranOn: 'pc' }).verdict).toBe(v);
    expect(collectResult(undefined).verdict).toBe('not-run');
    expect(collectResult({ ...base, state: 'pass', ranOn: 'pc' }).ranOn).toBe('pc');
  });
  it('push: pushed, partial, blocked, not-run, missing', () => {
    const early = earlyExitStatus(SHA, 'x', ISO);
    const st = (p: Partial<PushStatus>): PushStatus => ({ ...early, ...p });
    expect(pushResult(st({ pushed: true, verdict: 'green', untestedLocal: 0 }))).toMatchObject({ verdict: 'ok', coverage: 'full' });
    expect(pushResult(st({ pushed: true, verdict: 'green', untestedLocal: 2 }))).toMatchObject({ verdict: 'ok', coverage: 'partial' });
    expect(pushResult(st({ pushed: false, verdict: 'new-red' })).verdict).toBe('red');
    expect(pushResult(st({ pushed: false, verdict: 'known-red' })).verdict).toBe('red');
    expect(pushResult(st({ pushed: false, verdict: 'not-run' })).verdict).toBe('not-run');
    expect(pushResult(undefined).verdict).toBe('not-run');
  });
});

describe('collect-and-fix writes one stages line per stage', () => {
  let dir: string;
  let gate: string;
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'stages-'));
    gate = join(dir, 'gate');
    mkdirSync(gate, { recursive: true });
    writeFileSync(join(gate, 'nightly-status.json'), JSON.stringify(pendingStatus(SHA, 'raw-1', new Date(2026, 10, 19, 23, 0, 0).toISOString())));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  it('one line per stage per run, exit code unchanged', () => {
    const d: FixDeps = { env: {}, repo: dir, statusDir: gate, now: NOW, sleep: () => undefined, out: () => undefined, err: () => undefined, run: () => ({ code: 1, stdout: '', stderr: '' }) };
    const rc = main(['collect-and-fix'], d);
    expect(rc).toBeGreaterThanOrEqual(0);
    const lines = readFileSync(join(gate, STAGES_FILE), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { stage: string; verdict: string });
    expect(lines.map((l) => l.stage)).toEqual(['precheck', 'collect', 'push']);
    main(['collect-and-fix'], d);
    expect(readFileSync(join(gate, STAGES_FILE), 'utf8').trim().split('\n')).toHaveLength(6);
  });
});

describe('stageLine', () => {
  it('copies stage, at, verdict and coverage; ranOn only when defined', () => {
    expect(stageLine('push', result('ok', 'partial'), ISO)).toEqual({ stage: 'push', at: ISO, verdict: 'ok', coverage: 'partial' });
    const withRan = stageLine('collect', result('red', 'full', 'pc'), ISO);
    expect(withRan).toEqual({ stage: 'collect', at: ISO, verdict: 'red', coverage: 'full', ranOn: 'pc' });
    expect('ranOn' in stageLine('precheck', result('infra-lost'), ISO)).toBe(false);
  });
  it('keeps an empty-string ranOn and maps every verdict through', () => {
    expect(stageLine('collect', result('not-run', 'full', ''), ISO).ranOn).toBe('');
    for (const v of ['ok', 'red', 'infra-lost', 'not-run', 'usage'] as const) expect(stageLine('precheck', result(v), ISO).verdict).toBe(v);
  });
});

describe('appendStages', () => {
  const root = (() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    return mkdtempSync(join(resolve('.scratch'), 'append-stages-'));
  })();
  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });
  const l = (stage: StageLine['stage']): StageLine => stageLine(stage, result('ok'), ISO);

  it('creates the dir, writes one JSON line per stage, newline terminated', () => {
    const d = join(root, 'a', 'b');
    appendStages(d, [l('precheck'), l('push')]);
    const raw = readFileSync(join(d, STAGES_FILE), 'utf8');
    expect(raw.endsWith('\n')).toBe(true);
    expect(raw.trim().split('\n').map((x) => JSON.parse(x) as StageLine)).toEqual([l('precheck'), l('push')]);
  });
  it('appends without clobbering existing lines', () => {
    const d = join(root, 'c');
    mkdirSync(d, { recursive: true });
    appendFileSync(join(d, STAGES_FILE), 'old line\n');
    appendStages(d, [l('collect')]);
    appendStages(d, [l('push')]);
    const lines = readFileSync(join(d, STAGES_FILE), 'utf8').split('\n');
    expect(lines[0]).toBe('old line');
    expect(lines).toHaveLength(4);
    expect((JSON.parse(lines[2] as string) as StageLine).stage).toBe('push');
  });
  it('writes nothing for no lines and never throws when the dir is unusable', () => {
    const d = join(root, 'e');
    appendStages(d, []);
    expect(readFileSync(join(d, STAGES_FILE), 'utf8')).toBe('');
    const blocker = join(root, 'file');
    writeFileSync(blocker, 'x');
    expect(() => {
      appendStages(join(blocker, 'sub'), [l('push')]);
    }).not.toThrow();
  });
});
