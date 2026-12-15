import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Player-facing words (CLAUDE.md): the menu is World Tour, Versus, Online, Settings, Help; players never see the words
// Classic, Arcade, ruleset or Capture (Snag replaces Capture). This scans string literals in src/ui and src/game
// (non-test files), plus index.html attributes and text. Identifiers, comments, import paths, object keys, comparisons, switch cases and single-token strings
// (ids, CSS classes, data keys such as 'arcade') are not player-visible and are ignored. A visible string is one that
// has a space or starts with a capital letter, e.g. 'Classic mode' or 'Capture'.
import { repoRoot as root } from './helpers/repo-root';
const BANNED = /\b(classic|arcade|rulesets?|capture[ds]?|capturing)\b/i;
const files = execFileSync('git', ['ls-files', 'src/ui', 'src/game'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
  .split('\n')
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.includes('/tester/'));

const isVisible = (s: string): boolean => /\s/.test(s) || /^[A-Z]/.test(s);
// A single lowercase token is still player-visible when it is assigned to a user-visible attribute or text property.
const VISIBLE_SINK =
  /(\b(title|alt|placeholder|ariaLabel|textContent|innerText|label)\s*(:|=(?!=))|setAttribute\(\s*['"](title|alt|aria-label|placeholder)['"]\s*,|['"](title|alt|aria-label|placeholder)['"]\s*:)\s*$/;
const LOOKUP_BEFORE =
  /(===?|!==?|\bcase|\bfrom|\bimport|\[|(querySelector(All)?|getElementById|closest|matches|contains|add|remove|toggle|has|includes|startsWith|setAttribute|getAttribute)\()\s*$/;

interface Lit {
  line: number;
  text: string;
  before: string;
  after: string;
}

/** Minimal tokenizer (typescript 7 has no JS API): string/template literals outside comments, with surrounding context. */
function literals(src: string): Lit[] {
  const out: Lit[] = [];
  let i = 0;
  let line = 1;
  while (i < src.length) {
    const c = src[i] as string;
    const two = src.slice(i, i + 2);
    if (c === '\n') line++;
    if (two === '//') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (two === '/*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end < 0 ? src.length : end + 2;
      line += src.slice(i, stop).split('\n').length - 1;
      i = stop;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      const start = i++;
      const startLine = line;
      let statics = '';
      while (i < src.length && src[i] !== c) {
        if (src[i] === '\\') {
          statics += src[i] as string;
          i++;
        } else if (c === '`' && src[i] === '$' && src[i + 1] === '{') {
          // template expression: code, scanned recursively; only the static parts count as text
          let depth = 1;
          const exprStart = (i += 2);
          while (i < src.length && depth > 0) {
            if (src[i] === '{') depth++;
            else if (src[i] === '}') depth--;
            i++;
          }
          for (const inner of literals(src.slice(exprStart, i - 1))) out.push({ ...inner, line: line + inner.line - 1 });
          continue;
        }
        if (src[i] === '\n') line++;
        statics += src[i] as string;
        i++;
      }
      i++;
      out.push({
        line: startLine,
        text: statics,
        before: src.slice(Math.max(0, start - 60), start),
        after: src.slice(i, i + 3),
      });
      continue;
    }
    i++;
  }
  return out;
}

function findBanned(text: string): string[] {
  const hits: string[] = [];
  for (const l of literals(text)) {
    if (!BANNED.test(l.text) || !(isVisible(l.text) || VISIBLE_SINK.test(l.before))) continue;
    const sink = VISIBLE_SINK.test(l.before);
    const isKey = !sink && /^\s*:/.test(l.after) && /[{,]\s*$/.test(l.before); // `{ 'Key': v }`, not a ternary branch
    if ((!sink && LOOKUP_BEFORE.test(l.before)) || isKey || /^\s*\]/.test(l.after)) continue; // comparisons, keys, lookups
    hits.push(`${String(l.line)}: ${l.text}`);
  }
  return hits;
}

const cssFiles = execFileSync('git', ['ls-files', '*.css'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
  .split('\n')
  .filter((f) => f.length > 0 && (f.startsWith('src/') || f.startsWith('public/')));

/** Strings in CSS `content:` declarations (rendered by ::before/::after), comments stripped. */
function findBannedCss(css: string): string[] {
  const hits: string[] = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  for (const m of clean.matchAll(/\bcontent\s*:([^;}]*)/g)) {
    const line = clean.slice(0, m.index).split('\n').length;
    for (const q of (m[1] as string).matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)) {
      const text = q[1] ?? q[2] ?? '';
      if (BANNED.test(text)) hits.push(`${String(line)}: ${text}`);
    }
  }
  return hits;
}

/** Visible HTML: title/alt/aria-label/placeholder/value attributes and text nodes (scripts, styles and comments dropped). */
function findBannedHtml(html: string): string[] {
  const hits: string[] = [];
  const clean = html
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, (m) => m.replace(/[^\n]/g, ' '));
  const lineAt = (i: number): number => clean.slice(0, i).split('\n').length;
  for (const m of clean.matchAll(/\b(?:title|alt|aria-label|placeholder)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const text = m[1] ?? m[2] ?? '';
    if (BANNED.test(text)) hits.push(`${String(lineAt(m.index))}: ${text}`);
  }
  for (const m of clean.matchAll(/>([^<>]+)</g)) {
    if (BANNED.test(m[1] as string)) hits.push(`${String(lineAt(m.index))}: ${(m[1] as string).trim()}`);
  }
  return hits;
}

describe('no banned player-facing words', () => {
  it('HTML detector flags visible attributes and text (fixture)', () => {
    expect(findBannedHtml(`<button title="capture">x</button>`)).toHaveLength(1);
    expect(findBannedHtml(`<img alt='Arcade logo'><input placeholder="ruleset">`)).toHaveLength(2);
    expect(findBannedHtml(`<p>Classic mode</p>`)).toHaveLength(1);
    expect(findBannedHtml(`<div id="arcade" class="classic" data-x="capture"><!-- Classic --><script>var a='Arcade'</script></div>`)).toHaveLength(0);
  });

  it('index.html shows none of the banned words', () => {
    expect(findBannedHtml(readFileSync(resolve(root, 'index.html'), 'utf8'))).toEqual([]);
  });

  it('single-token strings in visible sinks are flagged (fixture)', () => {
    expect(findBanned(`el.title = 'capture';`)).toHaveLength(1);
    expect(findBanned(`b.setAttribute('aria-label', 'capture');`)).toHaveLength(1);
    expect(findBanned(`const o = { alt: 'arcade' };`)).toHaveLength(1);
    expect(findBanned(`el.textContent = 'classic';`)).toHaveLength(1);
    expect(findBanned(`if (el.title === 'capture') {} el.setAttribute('data-k', 'capture');`)).toHaveLength(0);
  });

  it('CSS content: detector flags banned strings (fixture)', () => {
    expect(findBannedCss(`.a::before { content: 'Classic mode' / ''; }`)).toHaveLength(1);
    expect(findBannedCss(`.a::after { content: "Capture"; }`)).toHaveLength(1);
    expect(findBannedCss(`.a { content: attr(data-arcade); } /* content: 'Arcade' */ .b { content: 'Next'; }`)).toHaveLength(0);
  });

  it('CSS content: strings show none of the banned words', () => {
    expect(cssFiles.length).toBeGreaterThan(20);
    const offenders: string[] = [];
    for (const f of cssFiles) {
      for (const h of findBannedCss(readFileSync(resolve(root, f), 'utf8'))) offenders.push(`${f}:${h}`);
    }
    expect(offenders).toEqual([]);
  });

  it('detector flags visible strings and ignores code-only ones', () => {
    expect(findBanned(`const a = 'Classic mode';`)).toHaveLength(1);
    expect(findBanned('const a = `Capture ${x}`;')).toHaveLength(1);
    expect(findBanned(`const a = 'arcade'; const b = { 'Arcade': 1 }; // Classic`)).toHaveLength(0);
    expect(findBanned(`if (m === 'Arcade ruleset') {}`)).toHaveLength(0);
  });

  it('src/ui and src/game show none of Classic, Arcade, ruleset, Capture', () => {
    expect(files.length).toBeGreaterThan(20);
    const offenders: string[] = [];
    for (const f of files) {
      for (const h of findBanned(readFileSync(resolve(root, f), 'utf8'))) offenders.push(`${f}:${h}`);
    }
    expect(offenders).toEqual([]);
  });
});
