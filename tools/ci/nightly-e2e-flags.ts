// Env flags the weekly rest run adds to the router call: every TTE_E2E_*_FULL switch found in tests/e2e.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Default repo root, resolved from this file (tools/ci), never from process.cwd(). */
const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function tsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...tsFiles(p));
    else if (e.name.endsWith('.ts')) out.push(p);
  }
  return out;
}

/** Spec switches that make a rotating e2e spec run every case (idea nightly-e2e-full-flags-1222). Only the weekly rest run sets them, so the nightly stays short. Derived by scanning <root>/tests/e2e (specs and support) for TTE_E2E_<NAME>_FULL (idea nightly-e2e-full-flags-auto-1223): a new rotation needs no edit here. Sorted, deduped, read on every call. */
export function e2eFullFlags(root: string = REPO_ROOT): string[] {
  const found = new Set<string>();
  for (const f of tsFiles(join(root, 'tests', 'e2e'))) {
    for (const m of readFileSync(f, 'utf8').matchAll(/\bTTE_E2E_[A-Z0-9_]+_FULL\b/g)) found.add(m[0]);
  }
  return [...found].sort();
}

/** Env the nightly submit adds to the router call: all *_FULL flags for the rest tier (weekly), none for important or full. The router forwards them to the PC job (e2e-route-env.ts). */
export function tierSpecEnv(tier: string, root: string = REPO_ROOT): Record<string, string> {
  return tier === 'rest' ? Object.fromEntries(e2eFullFlags(root).map((f) => [f, '1'])) : {};
}
