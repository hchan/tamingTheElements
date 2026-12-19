// `pnpm coord:tick-lite`: a few state lines from files and small git outputs only. No child process runs through a
// shell pipe with big output (no pool:check / coord:show), so it cannot hit ENOBUFS; a failing section prints its own
// error line and the rest still print. Output is redacted (no hosts, IPs, URLs or home paths).
import { execFileSync } from 'node:child_process';
import { closeSync, existsSync, fstatSync, openSync, readdirSync, readFileSync, readSync, statfsSync } from 'node:fs';
import { homedir, loadavg } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { redact } from './redact';

export interface LiteDeps {
  load1: () => number;
  /** Free GB on the repo volume. */
  freeGb: () => number;
  /** Small git output (rev-list counts, rev-parse); throws on failure. */
  git: (args: string[]) => string;
  /** Last `bytes` of a file, or null when it does not exist. */
  tail: (path: string, bytes: number) => string | null;
  read: (path: string) => string | null;
  list: (dir: string) => string[];
  commonDir: string;
  mqDir: string;
}

const lastLine = (s: string): string => s.trim().split(/[\r\n]+/).pop() ?? '';

export const SECTIONS: readonly (readonly [string, (d: LiteDeps) => string])[] = [
  ['load', (d) => `load1 ${d.load1().toFixed(1)}`],
  ['disk', (d) => `free disk ${d.freeGb().toFixed(0)} GB`],
  ['main', (d) => {
    const n = d.git(['rev-list', '--count', 'origin/main..main']).trim();
    return `main ${d.git(['rev-parse', '--short', 'main']).trim()}, ${n} ahead of origin/main`;
  }],
  ['runner', (d) => {
    const log = d.tail(join(d.mqDir, 'mq-runner.log'), 2048);
    const queue = d.read(join(d.mqDir, 'mq.queue'));
    const rows = queue === null ? 0 : queue.split('\n').filter((l) => l.trim() !== '' && !l.trim().startsWith('#')).length;
    return `merge runner: ${String(rows)} queued; last log line: ${log === null ? 'no log' : lastLine(log).slice(0, 160)}`;
  }],
  ['agents', (d) => {
    const claims = d.list(join(d.commonDir, 'tte-locks', 'claims')).filter((f) => f.endsWith('.json'));
    return `live claims: ${String(claims.length)}`;
  }],
  ['pc-gate', (d) => {
    const raw = d.read(join(d.commonDir, 'tte-gate', 'pc-gate-status.json'));
    if (raw === null) return 'pc gate: no status file';
    const j = JSON.parse(raw) as { state?: string; sha?: string; lastGreenSha?: string | null; updatedAt?: string };
    return `pc gate: ${j.state ?? 'unknown'} on ${(j.sha ?? '?').slice(0, 9)}, last green ${(j.lastGreenSha ?? 'none').slice(0, 9)}, updated ${j.updatedAt ?? '?'}`;
  }],
];

/** One line per section, in order; a throwing section becomes `<name>: ERROR <message>`. */
export function liteLines(d: LiteDeps, sections: typeof SECTIONS = SECTIONS): string[] {
  return sections.map(([name, fn]) => {
    try {
      return redact(fn(d));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return redact(`${name}: ERROR ${msg.split('\n')[0] ?? ''}`);
    }
  });
}

export function realDeps(): LiteDeps {
  const git = (args: string[]): string => execFileSync('git', args, { encoding: 'utf8', timeout: 15_000, maxBuffer: 1 << 20 });
  return {
    load1: () => loadavg()[0] ?? 0,
    freeGb: () => { const s = statfsSync('.'); return (s.bavail * s.bsize) / 1024 ** 3; },
    git,
    tail: (p, bytes) => {
      if (!existsSync(p)) return null;
      const fd = openSync(p, 'r');
      try {
        const size = fstatSync(fd).size;
        const len = Math.min(bytes, size);
        const buf = Buffer.alloc(len);
        readSync(fd, buf, 0, len, size - len);
        return buf.toString('utf8');
      } finally { closeSync(fd); }
    },
    read: (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null),
    list: (dir) => (existsSync(dir) ? readdirSync(dir) : []),
    commonDir: git(['rev-parse', '--path-format=absolute', '--git-common-dir']).trim(),
    mqDir: process.env.TTE_MQ_DIR || join(homedir(), 'claudetmp'),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.length > 2) { console.error('usage: pnpm coord:tick-lite (no arguments)'); process.exit(2); }
  console.log(liteLines(realDeps()).join('\n'));
}
