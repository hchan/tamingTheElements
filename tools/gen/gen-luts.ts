// Generates src/core/math/lut.generated.ts from the legacy rules fixture.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { repoRoot as root } from '../repo-root';
import { rejectArgs } from '../assets/bake-rig-args';
import { renderLutModule, type LutRules } from './gen-luts-pure';

rejectArgs(process.argv.slice(2), 'tsx tools/gen/gen-luts.ts');

const rules = JSON.parse(
  readFileSync(resolve(root, 'tests/fixtures/legacy/rules.json'), 'utf8'),
) as LutRules;

writeFileSync(resolve(root, 'src/core/math/lut.generated.ts'), renderLutModule(rules));
