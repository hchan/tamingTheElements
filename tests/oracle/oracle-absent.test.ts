import { it } from 'vitest';

// Rule: tests/repo/no-focused-tests.test.ts requires a reason title (4+ words, 20+ chars) on an unconditional skip,
// and lists this file as the only one allowed to hold no assertion.
// Stands in for the oracle suites (see vitest.config.ts) when .oracle/war has not been restored.
it.skip('oracle absent: run `pnpm oracle:restore` (extracts git tag legacy-crafty-1.0 into .oracle/) then `pnpm test:oracle`', () => {});
