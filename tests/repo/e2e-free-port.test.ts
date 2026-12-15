import { createServer as createHttp } from 'node:http';
import { createServer as createNet, type Server } from 'node:net';
import { describe, expect, it } from 'vitest';
import { freePort } from '../e2e/support/free-port';
import { waitUp } from '../e2e/support/wait-up';

function listen(s: Server, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    s.once('error', reject);
    s.listen(port, '127.0.0.1', () => { resolve(); });
  });
}
function close(s: Server): Promise<void> {
  return new Promise((resolve) => { s.close(() => { resolve(); }); });
}

describe('e2e free-port helpers', () => {
  it('freePort returns a bindable in-range port; a second call while the first is bound differs', async () => {
    const first = await freePort();
    expect(Number.isInteger(first)).toBe(true);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThanOrEqual(65535);
    const s = createNet();
    try {
      await listen(s, first);
      const second = await freePort();
      expect(second).toBeGreaterThan(0);
      expect(second).toBeLessThanOrEqual(65535);
      expect(second).not.toBe(first);
    } finally {
      await close(s);
    }
  });

  it('waitUp resolves when a local http server answers 2xx', async () => {
    const port = await freePort();
    const s = createHttp((_req, res) => { res.statusCode = 200; res.end('ok'); });
    try {
      await listen(s, port);
      await waitUp(`http://127.0.0.1:${String(port)}/`, 10_000);
    } finally {
      await close(s);
    }
  });

  it('waitUp rejects within its short timeout when nothing listens', async () => {
    const port = await freePort();
    await expect(waitUp(`http://127.0.0.1:${String(port)}/`, 500)).rejects.toThrow(/did not come up/);
  });
});
