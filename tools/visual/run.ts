// `pnpm visual:capture | visual:abilities | visual:stills | visual:pacing | visual:regress | visual:update`: thin wrapper over
// `playwright test --config playwright.visual.config.ts` (see docs/VISUAL-QA.md).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { captureSummary, cleansOutput, visualArgs } from './run-modes';

const mode = process.argv[2] ?? '';
const parsed = visualArgs(process.argv.slice(2));
if ('help' in parsed) {
  console.log(parsed.help);
  process.exit(0);
}
if ('error' in parsed) {
  console.error(parsed.error);
  process.exit(2);
}

const out = join(process.cwd(), 'test-results', 'visual');
if (cleansOutput(mode)) {
  rmSync(out, { recursive: true, force: true });
  rmSync(join(process.cwd(), 'test-results', 'visual-run'), { recursive: true, force: true });
}

const r = spawnSync('corepack', ['pnpm', 'exec', 'playwright', 'test', '--config', 'playwright.visual.config.ts', ...parsed.args], {
  stdio: 'inherit',
});

if (mode === 'capture' && existsSync(join(out, 'manifest.json'))) {
  for (const line of captureSummary(readFileSync(join(out, 'manifest.json'), 'utf8'), out)) console.log(line);
}
process.exit(r.status ?? 1);
