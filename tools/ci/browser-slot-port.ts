/** Port probing helpers for browser-slot.ts (re-exported there). */
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:net';

const PORT_TRIES = 20;

/** True when nothing listens on `port` at 127.0.0.1 and ::1 (an unavailable ::1 counts as free). */
export function portFree(port: number): Promise<boolean> {
  const probe = (host: string): Promise<boolean> =>
    new Promise((res) => {
      const s = createServer();
      s.once('error', (e: NodeJS.ErrnoException) => res(e.code !== 'EADDRINUSE'));
      s.listen(port, host, () => s.close(() => res(true)));
    });
  return Promise.all([probe('127.0.0.1'), probe('::1')]).then(([a, b]) => a && b);
}

/** Who listens on `port` (`pid N (command)` per listener, via lsof), or a note when unknown. Best effort, never throws. */
export function portHolders(port: number, run: (args: string[]) => string = lsofRun): string {
  const out = run(['-nP', `-iTCP:${String(port)}`, '-sTCP:LISTEN', '-Fpc']);
  const found: string[] = [];
  let pid = '';
  for (const line of out.split('\n')) {
    if (line.startsWith('p')) pid = line.slice(1);
    else if (line.startsWith('c') && pid) found.push(`pid ${pid} (${line.slice(1)})`);
  }
  return found.length > 0 ? found.join(', ') : 'holder unknown (lsof found no listener or is missing)';
}

function lsofRun(args: string[]): string {
  const r = spawnSync('lsof', args, { encoding: 'utf8' });
  return r.status === 0 ? r.stdout : '';
}

/** First free port from `start` (up to `tries` ports), or undefined. */
export async function pickPort(start: number, tries = PORT_TRIES, free: (p: number) => Promise<boolean> = portFree): Promise<number | undefined> {
  for (let p = start; p < start + tries; p++) if (await free(p)) return p;
  return undefined;
}
