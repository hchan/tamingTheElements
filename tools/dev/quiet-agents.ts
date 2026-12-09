/**
 * List subagent output files whose mtime (stat follows symlinks) is older than --minutes (default 15).
 * Dir: first positional arg, else env TTE_AGENT_TASKS_DIR, else the newest /private/tmp/claude-* /<project>/<session>/tasks.
 * Prints "<agent id> <age> min" per quiet agent; exit 0 always.
 */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export interface QuietAgent {
  id: string;
  ageMin: number;
}

export function findQuiet(entries: { name: string; mtimeMs: number }[], nowMs: number, minutes: number): QuietAgent[] {
  return entries
    .filter((e) => e.name.endsWith('.output'))
    .map((e) => ({ id: e.name.slice(0, -'.output'.length), ageMin: Math.floor((nowMs - e.mtimeMs) / 60000) }))
    .filter((a) => a.ageMin >= minutes)
    .sort((a, b) => b.ageMin - a.ageMin);
}

export function parseArgs(argv: string[], env: Record<string, string | undefined>): { dir: string | null; minutes: number } {
  let raw: string | undefined;
  let dir: string | null = env.TTE_AGENT_TASKS_DIR ? env.TTE_AGENT_TASKS_DIR : null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === '--minutes') {
      const nx = argv[i + 1];
      if (nx !== undefined && !nx.startsWith('--')) { raw = nx; i++; }
    } else if (a.startsWith('--minutes=')) raw = a.slice(10);
    else if (a.startsWith('--')) throw new Error(`Unknown argument: ${a}`);
    else dir = a;
  }
  // Only plain decimals above zero (7 or 7.5); empty, 0, negative, hex, exponent fall back to 15.
  const minutes = raw !== undefined && /^\d+(\.\d+)?$/.test(raw) && Number.isFinite(Number(raw)) && Number(raw) > 0 ? Number(raw) : 15;
  return { dir, minutes };
}

function safeStat(p: string): { mtimeMs: number } | null {
  try {
    return statSync(p);
  } catch {
    return null;
  }
}

function ls(p: string): string[] {
  try {
    return readdirSync(p);
  } catch {
    return [];
  }
}

function newestTasksDir(root: string): string | null {
  let best: { dir: string; m: number } | null = null;
  for (const top of ls(root).filter((n) => n.startsWith('claude-'))) {
    for (const proj of ls(join(root, top))) {
      for (const sess of ls(join(root, top, proj))) {
        const dir = join(root, top, proj, sess, 'tasks');
        const st = safeStat(dir);
        if (st && (best === null || st.mtimeMs > best.m)) best = { dir, m: st.mtimeMs };
      }
    }
  }
  return best?.dir ?? null;
}

function main(): void {
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs(process.argv.slice(2), process.env);
  } catch (e) {
    console.error((e as Error).message);
    process.exitCode = 2;
    return;
  }
  const { dir: given, minutes } = parsed;
  const dir = given ?? newestTasksDir('/private/tmp');
  if (dir === null) {
    console.log('no tasks dir found');
    return;
  }
  const entries = ls(dir).flatMap((name) => {
    const st = safeStat(join(dir, name));
    return st ? [{ name, mtimeMs: st.mtimeMs }] : [];
  });
  const quiet = findQuiet(entries, Date.now(), minutes);
  for (const q of quiet) console.log(`${q.id} ${q.ageMin} min`);
  console.log(`${quiet.length} quiet agent(s) (>= ${minutes} min) in ${dir}`);
}

if (process.argv[1] !== undefined && /quiet-agents\.ts$/.test(process.argv[1])) main();
