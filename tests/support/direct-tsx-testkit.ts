import { chmodSync, existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';

/**
 * A PATH for `mq-add.sh` on which `corepack pnpm -s exec tsx <tool>` runs as `node --import <tsx> <tool>`, one Node process
 * instead of three (corepack with pnpm, the tsx command and its child): the script starts about a dozen tools per row, and
 * that start-up was most of a test's time. Any other corepack call goes to the real one. Keep one case per file on the real
 * PATH, so the launch the script really uses stays under test.
 */
export function directTsxPath(): string {
  const path = process.env['PATH'] ?? '';
  const real = path.split(delimiter).map((d) => join(d, 'corepack')).find((f) => existsSync(f));
  if (!real) throw new Error('corepack is not on PATH');
  mkdirSync('.scratch', { recursive: true });
  const bin = mkdtempSync(join(resolve('.scratch'), 'direct-tsx-'));
  const shim = join(bin, 'corepack');
  writeFileSync(
    shim,
    `#!/bin/sh
if [ "$1 $2 $3 $4" = "pnpm -s exec tsx" ]; then
  shift 4
  PATH="${resolve('node_modules/.bin')}:$PATH" exec "${process.execPath}" --import "${resolve('node_modules/tsx/dist/loader.mjs')}" "$@"
fi
exec "${real}" "$@"
`,
  );
  chmodSync(shim, 0o755);
  return `${bin}${delimiter}${path}`;
}
