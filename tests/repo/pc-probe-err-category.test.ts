import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { errCategory, probe } from '../../tools/ci/pc-probe';

const TABLE: [string, ReturnType<typeof errCategory>][] = [
  ['kex_exchange_identification: read: Connection reset by peer', 'reset'],
  ['kex_exchange_identification: Connection closed by remote host', 'closed'],
  // Documented ambiguity: a banner timeout matches "banner" before "timed out", and counts as throttled in probe().
  ['Connection timed out during banner exchange', 'banner'],
  ['connect to host x port 22: Connection refused', 'refused'],
  ['ssh: connect to host x port 22: Operation timed out', 'timed-out'],
  ['Permission denied (publickey).', 'denied'],
  ['ssh: Could not resolve hostname x: Name or service not known', 'network'],
  ['connect to host x port 22: Network is unreachable', 'network'],
  ['Host key verification failed.', 'other'],
  ['', undefined],
  ['  \n\t ', undefined],
];

describe('errCategory', () => {
  it.each(TABLE)('%j -> %s', (stderr, want) => {
    expect(errCategory(stderr)).toBe(want);
  });
});

describe('probe with banner failures', () => {
  let dir: string | undefined;
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });
  it('three banner failures are ssh-throttled (busy), not down', async () => {
    mkdirSync('.scratch', { recursive: true });
    dir = resolve(mkdtempSync(join('.scratch', 'pcerr-')));
    const ssh = join(dir, 'ssh.sh');
    writeFileSync(ssh, '#!/bin/sh\necho "Connection timed out during banner exchange" >&2\nexit 255\n');
    chmodSync(ssh, 0o755);
    const p = await probe({ alias: 'a', distro: 'd', ssh }, { sleep: () => Promise.resolve() });
    expect(p).toMatchObject({ state: 'busy', why: 'ssh-throttled', err: 'banner', tries: 3 });
  });
});
