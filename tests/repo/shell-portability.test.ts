// Flags macOS-only shell constructs in scripts the Linux PC gate runs (tte-run.sh passed on the
// Mac and hung on the PC, freezing main). Silence one line with a `# portable-ok: <reason>` comment.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

interface Rule {
  name: string;
  re: RegExp;
}

export const RULES: Rule[] = [
  { name: 'stat -f (BSD stat)', re: /\bstat\s+-[A-Za-z]*f\b/ },
  { name: "sed -i '' (BSD in-place)", re: /\bsed\s+-i\s*(''|"")/ },
  { name: 'date -j / date -v (BSD date)', re: /\bdate\s+(-[A-Za-z]*[jv]\b)/ },
  { name: 'gtimeout (Homebrew coreutils)', re: /\bgtimeout\b/ },
  { name: 'pbcopy/pbpaste', re: /\bpb(copy|paste)\b/ },
  { name: 'osascript', re: /\bosascript\b/ },
  { name: 'launchctl', re: /\blaunchctl\b/ },
  { name: 'md5 (use md5sum or shasum)', re: /(^|[^\w./-])md5\s/ },
  { name: 'xargs -J (BSD xargs)', re: /\bxargs\s+(-[A-Za-z]+\s+)*-J\b/ },
  { name: 'BSD-only ps -o field', re: /\bps\b[^|;&\n]*-o\s*(lstart|acflag|ucomm|wq|inblk)\b/ },
  { name: 'pmset (macOS power)', re: /\bpmset\b/ },
  { name: 'sw_vers/diskutil', re: /\b(sw_vers|diskutil)\b/ },
];

export interface Hit {
  line: number;
  rule: string;
  text: string;
}

/** Scan one script's text; comment-only lines and `# portable-ok:` lines are skipped. */
export function scanShell(text: string): Hit[] {
  const hits: Hit[] = [];
  text.split('\n').forEach((raw, i) => {
    if (/^\s*#/.test(raw) || /#\s*portable-ok:\s*\S/.test(raw)) return;
    for (const r of RULES) if (r.re.test(raw)) hits.push({ line: i + 1, rule: r.name, text: raw.trim() });
  });
  return hits;
}

/** Scope: scripts the PC runs or the repo test suite executes. */
const SCOPE = [/^tools\/ci\/[^/]+\.sh$/, /^tools\/gpu-queue\/.*\.sh$/, /^tools\/dev\/.*\.sh$/, /^\.claude\/hooks\/.*\.sh$/];

/** Deliberately Mac-only files (path -> reason). */
export const ALLOW: Record<string, string> = {};

function trackedScripts(): string[] {
  const out = execFileSync('git', ['ls-files', '*.sh'], { timeout: 60_000, cwd: ROOT, encoding: 'utf8' });
  return out.split('\n').filter((f) => f && SCOPE.some((re) => re.test(f)));
}

describe('shell portability (PC runs Linux)', () => {
  it('scanner flags stat -f, sed -i empty-suffix, date -v and gtimeout', () => {
    expect(scanShell('size=$(stat -f %z "$f")')).toHaveLength(1);
    expect(scanShell("sed -i '' 's/a/b/' x")).toHaveLength(1);
    expect(scanShell('date -v-1d +%F')).toHaveLength(1);
    expect(scanShell('gtimeout 5 cmd')).toHaveLength(1);
    expect(scanShell('h=$(md5 -q f)')).toHaveLength(1);
  });

  it('scanner ignores portable forms, comments and portable-ok lines', () => {
    expect(scanShell('sed -i.bak 1d f')).toEqual([]);
    expect(scanShell('stat -c %s f')).toEqual([]);
    expect(scanShell('md5sum f')).toEqual([]);
    expect(scanShell('# stat -f is BSD only')).toEqual([]);
    expect(scanShell('stat -f %z f # portable-ok: guarded by uname check')).toEqual([]);
    expect(scanShell('stat -f %z f # portable-ok:')).toHaveLength(1);
  });

  it('scopes at least tools/ci and tools/gpu-queue scripts', () => {
    expect(trackedScripts().some((f) => f.startsWith('tools/ci/'))).toBe(true);
  });

  it('no macOS-only constructs in PC-run scripts', () => {
    const bad: string[] = [];
    for (const f of trackedScripts()) {
      if (ALLOW[f]) continue;
      for (const h of scanShell(readFileSync(resolve(ROOT, f), 'utf8'))) {
        bad.push(`${f}:${String(h.line)} ${h.rule}: ${h.text}`);
      }
    }
    expect(bad, 'add `# portable-ok: <reason>` or fix:\n' + bad.join('\n')).toEqual([]);
  });
});
