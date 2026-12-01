import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('node:child_process', async (orig) => ({
  ...(await orig<typeof import('node:child_process')>()),
  spawn: () => {
    const c = new EventEmitter();
    setImmediate(() => c.emit('close', 0, null));
    return c;
  },
}));

import { main } from '../../tools/ci/e2e-route';

afterEach(() => vi.restoreAllMocks());

function run(env: Record<string, string>, argv: string[]): Promise<{ code: number; err: string }> {
  let err = '';
  vi.spyOn(process.stderr, 'write').mockImplementation((s) => ((err += String(s)), true));
  return main(argv, env, process.cwd()).then((code) => ({ code, err }));
}

describe('e2e router CI line', () => {
  it('CI with a remote and TTE_ALLOW_MAC_E2E=1 prints "e2e ran on: Mac (CI)"', async () => {
    const r = await run({ TTE_REMOTE: 'fake-alias', CI: '1', TTE_ALLOW_MAC_E2E: '1' }, ['run']);
    expect(r.code).toBe(0);
    expect(r.err).toContain('e2e ran on: Mac (CI) -> exit 0');
  });
  it('CI=false is not CI: no Mac (CI) line', async () => {
    const r = await run({ TTE_REMOTE: 'fake-alias', CI: 'false', TTE_ALLOW_MAC_E2E: '1', TTE_E2E_LOCAL: '1' }, ['run']);
    expect(r.err).not.toContain('Mac (CI)');
  });
  it('--list prints no Mac (CI) line', async () => {
    const r = await run({ TTE_REMOTE: 'fake-alias', CI: '1' }, ['run', '--', '--list']);
    expect(r.err).not.toContain('Mac (CI)');
  });
});
