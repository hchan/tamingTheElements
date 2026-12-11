import { resolve } from 'node:path';

/** Absolute path of the repository root (this file lives in tests/repo/helpers). */
export const repoRoot = resolve(import.meta.dirname, '../../..');
