import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import tseslint from 'typescript-eslint';

/**
 * Ratchet on swallowed errors in tests/e2e (including support/ and parity/): `.catch(() => undefined|{}|null)` hides a real
 * failure (a hint that never showed, a click that never landed). Per-file counts in fixtures/e2e-swallowed-catch.json may only
 * go down, never up; a file not listed must have 0. Dismiss optional UI with `if (await card.isVisible()) await card.click();`.
 * Remaining entries are intentional:
 *  - hero-facing-end-shots.spec.ts (2): the end-screen stills are optional; the shot is taken either way.
 *  - loading-splash-shot.spec.ts (1): `route.continue()` races page close when the shot ends; nothing to assert.
 *  - parity/helpers.ts (1): the tour splash may already be gone; the tap is best effort.
 *  - support/test.ts (1): best-effort fixture teardown that must not mask the test's own failure.
 */

type Node = { type: string; [k: string]: unknown };

const ROOT = join(__dirname, '..', 'e2e');
const FIXTURE = join(__dirname, 'fixtures', 'e2e-swallowed-catch.json');

function isNode(v: unknown): v is Node {
  return typeof v === 'object' && v !== null && typeof (v as Node).type === 'string';
}

function walk(n: Node, visit: (n: Node) => void): void {
  visit(n);
  for (const [k, v] of Object.entries(n)) {
    if (k === 'parent' || k === 'loc' || k === 'range') continue;
    if (Array.isArray(v)) {
      for (const c of v) if (isNode(c)) walk(c, visit);
    } else if (isNode(v)) walk(v, visit);
  }
}

/** True when a handler body does nothing: `undefined`, `null`, `{}` (as expression or empty block), or `void 0`. */
function isSwallow(handler: Node): boolean {
  if (handler.type !== 'ArrowFunctionExpression' && handler.type !== 'FunctionExpression') return false;
  const body = handler.body as Node;
  if (body.type === 'BlockStatement') return (body.body as unknown[]).length === 0;
  if (body.type === 'Identifier') return body.name === 'undefined';
  if (body.type === 'Literal') return body.value === null;
  if (body.type === 'ObjectExpression') return (body.properties as unknown[]).length === 0;
  if (body.type === 'UnaryExpression') return body.operator === 'void';
  return false;
}

export function countSwallowed(source: string): number {
  const parser = tseslint.parser as unknown as { parseForESLint: (code: string, opts: object) => { ast: unknown } };
  const { ast } = parser.parseForESLint(source, { sourceType: 'module' });
  let n = 0;
  walk(ast as Node, (node) => {
    if (node.type !== 'CallExpression') return;
    const callee = node.callee;
    if (!isNode(callee) || callee.type !== 'MemberExpression' || callee.computed) return;
    const prop = callee.property;
    if (!isNode(prop) || prop.name !== 'catch') return;
    const arg = (node.arguments as unknown[])[0];
    if (isNode(arg) && isSwallow(arg)) n++;
  });
  return n;
}

function listTs(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) out.push(...listTs(p));
    else if (e.endsWith('.ts')) out.push(p);
  }
  return out.sort();
}

const actual: Record<string, number> = {};
for (const f of listTs(ROOT)) actual[relative(ROOT, f)] = countSwallowed(readFileSync(f, 'utf8'));
const allowed = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, number>;

describe('e2e swallowed catch (ratchet)', () => {
  it('no file swallows more errors than allowed (use `if (await loc.isVisible()) await loc.click()` for optional UI)', () => {
    const over: string[] = [];
    for (const [file, n] of Object.entries(actual)) {
      const g = allowed[file] ?? 0;
      if (n > g) over.push(`${file}: ${String(n)} swallowed catches > allowed ${String(g)}`);
    }
    expect(over).toEqual([]);
  });

  it('the fixture is not stale (lower a count after removing a swallow, never raise it)', () => {
    const stale: string[] = [];
    for (const [file, g] of Object.entries(allowed)) {
      const n = actual[file];
      if (n === undefined) stale.push(`${file}: no longer exists`);
      else if (g > n) stale.push(`${file}: allowed ${String(g)} but only ${String(n)} left`);
    }
    expect(stale).toEqual([]);
  });
});

describe('e2e swallowed catch (detector self-check)', () => {
  it('flags .catch(() => undefined), () => {}, () => null and an empty function body', () => {
    expect(countSwallowed('p.catch(() => undefined);')).toBe(1);
    expect(countSwallowed('p.catch(() => {});')).toBe(1);
    expect(countSwallowed('p.catch(() => ({}));')).toBe(1);
    expect(countSwallowed('p.catch(() => null);')).toBe(1);
    expect(countSwallowed('p.catch(function () {});')).toBe(1);
  });

  it('does not flag handlers that rethrow, record, or other calls', () => {
    expect(countSwallowed('p.catch((e) => { throw e; });')).toBe(0);
    expect(countSwallowed('p.catch((e) => log(e));')).toBe(0);
    expect(countSwallowed('p.then(() => undefined);')).toBe(0);
    expect(countSwallowed('p.catch();')).toBe(0);
  });
});
