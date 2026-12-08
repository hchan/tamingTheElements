import { describe, expect, it } from 'vitest';
import { isHandshakeReset, launchWithRetry, SSH_RETRIES, type Ran } from '../../tools/ci/ssh-retry';

const script = (...rs: Ran[]): { run: () => Promise<Ran>; calls: () => number } => {
  let n = 0;
  return { run: () => Promise.resolve(rs[Math.min(n++, rs.length - 1)] as Ran), calls: () => n };
};
const kex: Ran = { code: 255, stdout: '', stderr: 'kex_exchange_identification: read: Connection reset by peer' };
const ok: Ran = { code: 0, stdout: '', stderr: '' };
const slept: number[] = [];
const opts = {
  sleep: (ms: number): Promise<void> => {
    slept.push(ms);
    return Promise.resolve();
  },
};

describe('launch ssh retry on handshake reset', () => {
  it('retries 255 + kex stderr twice, then succeeds', async () => {
    slept.length = 0;
    const s = script(kex, kex, ok);
    expect((await launchWithRetry(s.run, opts)).code).toBe(0);
    expect(s.calls()).toBe(3);
    expect(slept).toHaveLength(2);
  });
  it('does not retry a 255 without handshake text', async () => {
    const s = script({ code: 255, stdout: '', stderr: 'Permission denied (publickey)' });
    expect((await launchWithRetry(s.run, opts)).code).toBe(255);
    expect(s.calls()).toBe(1);
  });
  it('does not retry other exit codes', async () => {
    const s = script({ code: 1, stdout: '', stderr: 'Connection reset by peer' });
    expect((await launchWithRetry(s.run, opts)).code).toBe(1);
    expect(s.calls()).toBe(1);
  });
  it('gives up after the shared retry count', async () => {
    const s = script(kex);
    expect((await launchWithRetry(s.run, opts)).code).toBe(255);
    expect(s.calls()).toBe(SSH_RETRIES + 1);
  });
  it('matches the three handshake messages', () => {
    for (const m of ['kex_exchange_identification', 'Connection reset by peer', 'Connection closed by remote host']) expect(isHandshakeReset(m)).toBe(true);
    expect(isHandshakeReset('Host key verification failed')).toBe(false);
  });
});
