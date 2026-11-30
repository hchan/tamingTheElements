/**
 * `.scratch/builder-result.txt`: five `key: value` lines a builder writes last, so the coordinator reads the outcome
 * without opening the transcript (idea builder-writes-result-file).
 * Usage: tsx tools/ci/builder-result.ts --gate "gate:commit full" --exit 0 [--e2e "e2e ran on: PC"] [--followups "a,b"]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const RESULT_KEYS = ['sha', 'gate', 'e2e', 'followups', 'worktree clean'] as const;
export const RESULT_FILE = join('.scratch', 'builder-result.txt');

export interface BuilderResult {
  sha: string;
  gate: string;
  exit: number;
  e2e: string;
  followups: string[];
  clean: boolean;
}

/** Pure: exactly five lines, keys in RESULT_KEYS order. */
export function formatBuilderResult(r: BuilderResult): string {
  const lines = [
    `sha: ${r.sha}`,
    `gate: ${r.gate} | exit ${r.exit}`,
    `e2e: ${r.e2e || 'none'}`,
    `followups: ${r.followups.length ? r.followups.join(', ') : 'none'}`,
    `worktree clean: ${r.clean ? 'yes' : 'no'}`,
  ];
  return lines.join('\n') + '\n';
}

/** Pure: reads the five lines back; null when the text is not a well-formed result. */
export function parseBuilderResult(text: string): Record<(typeof RESULT_KEYS)[number], string> | null {
  const lines = text.trimEnd().split('\n');
  if (lines.length !== RESULT_KEYS.length) return null;
  const out = {} as Record<(typeof RESULT_KEYS)[number], string>;
  for (const [i, k] of RESULT_KEYS.entries()) {
    const l = lines[i] ?? '';
    if (!l.startsWith(`${k}: `)) return null;
    out[k] = l.slice(k.length + 2);
  }
  return out;
}

function arg(argv: string[], name: string): string | undefined {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
}

function main(): number {
  const argv = process.argv.slice(2);
  const gate = arg(argv, 'gate');
  const exit = Number(arg(argv, 'exit'));
  if (!gate || !Number.isInteger(exit)) {
    console.error('usage: tsx tools/ci/builder-result.ts --gate <label> --exit <n> [--e2e <line>] [--followups a,b]');
    return 2;
  }
  const git = (a: string[]): string => execFileSync('git', a, { encoding: 'utf8' });
  const text = formatBuilderResult({
    sha: git(['rev-parse', 'HEAD']).trim(),
    gate,
    exit,
    e2e: arg(argv, 'e2e') ?? '',
    followups: (arg(argv, 'followups') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    clean: git(['status', '--porcelain']).trim() === '',
  });
  mkdirSync('.scratch', { recursive: true });
  writeFileSync(RESULT_FILE, text);
  process.stdout.write(text);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exit(main());
