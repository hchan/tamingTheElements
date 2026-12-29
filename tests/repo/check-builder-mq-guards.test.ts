import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXIT_GUARDS_RED, main, mqGuardsFirst } from '../../tools/ci/check-builder';
import { touchedGuards, type GuardDeps, type TouchedGuards } from '../../tools/ci/mq-add-guards-precheck';

const fake = vi.hoisted(() => ({ guards: vi.fn(), submit: vi.fn() }));

// No git, no child process, no PC: every outside effect of main() is faked.
vi.mock('node:child_process', async (orig) => ({
  ...(await orig<typeof import('node:child_process')>()),
  execFileSync: (_cmd: string, args: string[]) => (args[0] === 'rev-list' ? '0\n' : ''),
  spawnSync: () => ({ status: 0, stdout: '', stderr: '' }),
}));
vi.mock('../../tools/ci/changed-files', async (orig) => ({ ...(await orig<typeof import('../../tools/ci/changed-files')>()), changedFiles: () => ['src/core/no-such-file.ts'] }));
vi.mock('../../tools/ci/link-node-modules', () => ({ ensureNodeModules: () => ({ ok: true }) }));
vi.mock('../../tools/ci/gate-pc', async (orig) => ({
  ...(await orig<typeof import('../../tools/ci/gate-pc')>()),
  repoRoot: () => '.',
  remoteConfigured: () => true,
  realPcDeps: () => ({ sha: 'abc', out: () => undefined }),
  runOnPc: fake.submit,
}));
vi.mock('../../tools/ci/mq-add-guards-precheck', async (orig) => {
  const real = await orig<typeof import('../../tools/ci/mq-add-guards-precheck')>();
  return { ...real, touchedGuards: (ref: string, deps?: GuardDeps) => (fake.guards.getMockImplementation() ? (fake.guards(ref) as TouchedGuards) : real.touchedGuards(ref, deps)) };
});

const RED = ' FAIL  |repo| tests/repo/links.test.ts > links resolve\n';

describe('check:builder runs the mq-add guards before the PC', () => {
  const out: string[] = [];
  beforeEach(() => {
    out.length = 0;
    fake.guards.mockReset();
    fake.submit.mockReset().mockResolvedValue(0);
    vi.stubEnv('TTE_POOL_LOAD1', '1');
    vi.spyOn(console, 'log').mockImplementation((s: unknown) => { out.push(String(s)); });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('a red guard stops with its own exit code, names the test and submits nothing', async () => {
    fake.guards.mockImplementation(() => ({ state: 'red', output: RED, refusal: 'x' }));
    expect(await main(['--pc-only'])).toBe(EXIT_GUARDS_RED);
    expect(EXIT_GUARDS_RED).toBe(88);
    expect(fake.guards).toHaveBeenCalledWith('HEAD');
    expect(fake.submit).not.toHaveBeenCalled();
    expect(out.join('\n')).toContain('tests/repo/links.test.ts > links resolve');
    expect(out.join('\n')).toContain('nothing submitted');
  });

  it('green guards submit as before', async () => {
    fake.guards.mockImplementation(() => ({ state: 'green', guards: ['tests/repo/links.test.ts'] }));
    expect(await main(['--pc-only'])).toBe(0);
    expect(fake.submit).toHaveBeenCalledTimes(1);
  });

  it('a guard run that could not run is said so, is not called green, and still submits', async () => {
    fake.guards.mockImplementation(() => ({ state: 'unrun', why: 'spawn ENOENT' }));
    expect(await main(['--pc-only'])).toBe(0);
    expect(fake.submit).toHaveBeenCalledTimes(1);
    expect(out.join('\n')).toContain('NOT run, not a pass (spawn ENOENT)');
    expect(out.join('\n')).not.toContain('guards green');
  });

  const deps = (over: Partial<GuardDeps> = {}): GuardDeps => ({ env: {}, changed: () => ['a.ts'], map: () => [], isFile: () => true, vitest: () => ({ status: 0, output: '' }), ...over });

  it('the shared run tells skipped, unmapped, nothing to run and unable to run apart from green and red', () => {
    const state = (d: Partial<GuardDeps>): string => { fake.guards.mockReset(); return touchedGuards('HEAD', deps(d)).state; };
    expect(state({})).toBe('green');
    expect(state({ vitest: () => ({ status: 1, output: RED }) })).toBe('red');
    expect(state({ env: { MQ_ADD_SKIP_GUARDS: '1' } })).toBe('skipped');
    expect(state({ map: () => { throw new Error('no git'); } })).toBe('unmapped');
    expect(state({ isFile: () => false })).toBe('none');
    expect(state({ vitest: () => ({ status: null, error: new Error('ENOENT'), output: '' }) })).toBe('unrun');
    expect(state({ vitest: () => ({ status: null, output: '' }) })).toBe('unrun');
  });

  it('no unverified state blocks the PC check or claims a pass', () => {
    const results: TouchedGuards[] = [{ state: 'skipped', why: 'w' }, { state: 'unmapped', why: 'w' }, { state: 'none', why: 'w' }, { state: 'unrun', why: 'w' }, { state: 'red', output: 'No test files found', refusal: 'x' }];
    for (const r of results) {
      const said: string[] = [];
      expect(mqGuardsFirst(() => r, (s) => said.push(s))).toBeUndefined();
      expect(said.join('\n')).toContain('not a pass');
    }
  });
});
