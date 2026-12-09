// Shared repo root for tools/ scripts (the directory holding package.json).
import { resolve } from 'node:path';

export const repoRoot = resolve(import.meta.dirname, '..');
