/** Read-only count of other live CPU-slot holders (gates and other heavy jobs running beside this one); -1 when unreadable, never throws. */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pidAlive } from './browser-slot';
import { lockHolder } from './gate-locks';
import { SLOT_ENV } from './cpu-slot-release';
import { git } from './gate-git';

export function overlapGates(cwd: string, env: NodeJS.ProcessEnv = process.env): number {
  try {
    const root = env['TTE_CPU_LOCK_ROOT'] ?? env[SLOT_ENV.root] ?? join(git(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim(), 'tte-cpu-slots');
    const own = env[SLOT_ENV.name];
    let n = 0;
    for (const f of readdirSync(root)) {
      const m = /^(cpu-slot-[\w-]+)\.lock$/.exec(f);
      if (!m?.[1] || m[1] === own) continue;
      const o = lockHolder({ root }, m[1]);
      if (o && pidAlive(o.pid)) n++;
    }
    return n;
  } catch {
    return -1;
  }
}
