/** Runtime directory of the merge queue (queue file, runner log, status files): `TTE_MQ_DIR` or `~/claudetmp`. */
import { homedir } from 'node:os';
import { join } from 'node:path';

export function mqDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.TTE_MQ_DIR || join(homedir(), 'claudetmp');
}
