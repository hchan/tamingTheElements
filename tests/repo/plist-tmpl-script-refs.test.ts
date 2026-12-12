import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DETECT_JOB, DISK_GUARD_JOB, FLAKE_JOB, JOBS, METRICS_JOB, PC_GATE_JOB, PRECHECK_RETRY_JOBS, REDMAIN_JOB,
  WATCH_JOB, WEEKLY_REST_COLLECT_JOB, WEEKLY_REST_JOB, WEEKLY_REST_RETRY_JOB,
} from '../../tools/ci/nightly-install';

/**
 * Silent-failure guard: a launchd job whose template (or shell wrapper) names a renamed pnpm script or a moved
 * tools/ file fails every interval with nobody watching. Every such reference must exist today.
 */

const LAUNCHD_DIR = 'tools/ci/launchd';
/** Words after `pnpm` that are pnpm commands, not package.json script names. */
const PNPM_BUILTINS = new Set(['exec', 'run', 'install', 'i', 'dlx', 'add', 'remove', 'test', 'start', 'store', 'config', 'dedupe']);

export interface Ref {
  readonly kind: 'file' | 'script';
  readonly name: string;
  readonly line: number;
}

/** Pure: every `{{REPO}}/<path>` or bare `tools/...` file path and every `pnpm <script>` name in the text, with its 1-based line. XML comments are skipped. */
export function extractRefs(text: string): Ref[] {
  const refs: Ref[] = [];
  const lines = text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, '')).split('\n');
  lines.forEach((raw, i) => {
    const line = raw.trim().startsWith('#') ? '' : raw;
    for (const m of line.matchAll(/(?:\{\{REPO\}\}\/|(?<![\w./-]))((?:tools|scripts|src|tests)\/[\w./-]+\.(?:sh|ts|mjs|js|json))/g)) {
      refs.push({ kind: 'file', name: m[1] as string, line: i + 1 });
    }
    for (const m of line.matchAll(/\bpnpm\s+(?:run\s+)?(-s\s+)?([\w:.-]+)/g)) {
      const word = m[2] as string;
      if (!PNPM_BUILTINS.has(word) && !word.startsWith('-')) refs.push({ kind: 'script', name: word, line: i + 1 });
    }
  });
  return refs;
}

/** Problems for one file's text: `<file>:<line> missing <what>`. Follows shell wrappers (`*.sh`) named in the text one level only. */
export function findProblems(file: string, text: string, root: string, scripts: ReadonlySet<string>, follow = true): string[] {
  const problems: string[] = [];
  for (const r of extractRefs(text)) {
    if (r.kind === 'script') {
      if (!scripts.has(r.name)) problems.push(`${file}:${String(r.line)} missing pnpm script "${r.name}"`);
    } else if (!existsSync(join(root, r.name))) {
      problems.push(`${file}:${String(r.line)} missing file ${r.name}`);
    } else if (follow && r.name.endsWith('.sh')) {
      problems.push(...findProblems(r.name, readFileSync(join(root, r.name), 'utf8'), root, scripts, false));
    }
  }
  return problems;
}

const root = process.cwd();
const scripts = new Set(Object.keys((JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts));
const templates = readdirSync(join(root, LAUNCHD_DIR)).filter((f) => /\.(tmpl|template)$/.test(f));

describe('launchd template references', () => {
  it('finds the templates', () => {
    expect(templates.length).toBeGreaterThanOrEqual(5);
  });

  for (const t of templates) {
    it(`${t} names only existing files and pnpm scripts`, () => {
      const file = `${LAUNCHD_DIR}/${t}`;
      expect(findProblems(file, readFileSync(join(root, file), 'utf8'), root, scripts)).toEqual([]);
    });
  }

  it('every installer job script (the template {{SCRIPT}}) exists', () => {
    const jobs = [...JOBS, ...PRECHECK_RETRY_JOBS, WEEKLY_REST_JOB, WEEKLY_REST_RETRY_JOB, WEEKLY_REST_COLLECT_JOB, FLAKE_JOB, WATCH_JOB, PC_GATE_JOB, REDMAIN_JOB, DISK_GUARD_JOB, DETECT_JOB, METRICS_JOB];
    const missing = jobs.filter((j) => !existsSync(join(root, j.script))).map((j) => `tools/ci/nightly-install.ts job ${j.label} missing file ${j.script}`);
    expect(missing).toEqual([]);
  });

  it('the extractor flags a stale file and a stale script (pure)', () => {
    const text = '<string>{{REPO}}/tools/ci/launchd/gone.sh</string>\n<string>sh -c "pnpm no-such-script"</string>';
    const p = findProblems('x.tmpl', text, root, scripts);
    expect(p).toEqual(['x.tmpl:1 missing file tools/ci/launchd/gone.sh', 'x.tmpl:2 missing pnpm script "no-such-script"']);
  });
});
