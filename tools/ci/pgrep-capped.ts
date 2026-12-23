// `pgrep -fl <pattern>` with each line cut to pid plus 120 characters: a vitest process lists hundreds of test paths (31 KB on 2026-12-23).
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const MAX_PROC_LINE = 120;

/** Cuts every line of `pgrep -fl` output to the pid, one space and the first `max` characters of the command, marking a cut with an ellipsis. */
export function capProcLines(out: string, max: number = MAX_PROC_LINE): string {
  return out
    .split('\n')
    .map((l) => {
      const m = /^(\s*\d+)\s(.*)$/.exec(l);
      if (!m || m[2] === undefined || m[2].length <= max) return l;
      return `${m[1]} ${m[2].slice(0, max)}...`;
    })
    .join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  if (args.length !== 1 || args[0] === undefined || args[0].startsWith('-')) {
    console.error('usage: tsx tools/ci/pgrep-capped.ts <pattern>');
    process.exit(2);
  }
  const r = spawnSync('pgrep', ['-fl', args[0]], { encoding: 'utf8', timeout: 10_000 });
  process.stdout.write(capProcLines(r.stdout ?? ''));
  process.exit(r.status === 1 ? 1 : 0);
}
