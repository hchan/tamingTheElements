import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { expect, it } from 'vitest';

// A fake `corepack` that listens on --port but never answers HTTP: the script must not report "up".
it('play-local.sh exits 1 with no "up:" line when the server never answers HTTP', async () => {
  const probe = createServer();
  await new Promise<void>((r) => probe.listen(0, '127.0.0.1', r));
  const port = (probe.address() as { port: number }).port;
  await new Promise<void>((r) => probe.close(() => { r(); }));

  const dir = join(process.cwd(), '.scratch', `play-local-timeout-${String(process.pid)}`);
  mkdirSync(dir, { recursive: true });
  const server = join(dir, 'server.cjs');
  writeFileSync(server, `require('net').createServer(() => {}).listen(Number(process.argv[2]));`);
  const fake = join(dir, 'corepack');
  writeFileSync(
    fake,
    `#!/usr/bin/env bash\nwhile [ $# -gt 0 ]; do [ "$1" = --port ] && p="$2"; shift; done\nexec node "${server}" "$p"\n`,
  );
  chmodSync(fake, 0o755);

  const r = spawnSync('bash', ['tools/dev/play-local.sh', 'dev', String(port)], {
    encoding: 'utf8',
    timeout: 18000,
    env: {
      ...process.env,
      NO_OPEN: '1',
      PLAY_LOCAL_POLLS: '2',
      PLAY_LOCAL_LOG: join(dir, 'log'),
      PATH: `${dir}:${process.env.PATH ?? ''}`,
    },
  });
  spawnSync('bash', ['-c', `kill $(lsof -ti tcp:${String(port)} -sTCP:LISTEN) 2>/dev/null`], { encoding: 'utf8', timeout: 60_000 });
  expect(r.stdout).not.toContain('up:');
  expect(r.status).toBe(1);
});
