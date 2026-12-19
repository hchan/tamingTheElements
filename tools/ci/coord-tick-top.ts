// Top CPU processes line for the coord tick when load1 is high (names only: no args, paths or hosts).
import { spawnSync } from 'node:child_process';

/** Parse `ps -Ao pcpu,comm -r` text into "name pcpu%" entries (basename only), skipping malformed lines. */
export function parseTopProcesses(psOutput: string, n = 3): string[] {
  const out: string[] = [];
  for (const raw of psOutput.split('\n')) {
    const m = /^\s*(\d+(?:\.\d+)?)\s+(\S.*)$/.exec(raw);
    if (!m) continue;
    const name = (m[2] as string).trim().split('/').pop() ?? '';
    if (name === '') continue;
    out.push(`${name} ${m[1] as string}%`);
    if (out.length >= n) break;
  }
  return out;
}

/** One summary line naming the top 3 CPU processes, or '' below the threshold or when ps fails. */
export function topProcessesLine(loadAvg1: number, threshold = 10): string {
  if (loadAvg1 < threshold) return '';
  const p = spawnSync('ps', ['-Ao', 'pcpu,comm', '-r'], { encoding: 'utf8', timeout: 5000 });
  if (p.status !== 0 || typeof p.stdout !== 'string') return '';
  const top = parseTopProcesses(p.stdout);
  return top.length ? `top cpu: ${top.join(', ')}` : '';
}
