import { mkdirSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** The gitignored `.scratch/` folder, created on demand. Cwd-relative on purpose. */
export const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

/** A fresh `mkdtemp` directory with the given prefix under {@link scratchRoot}. */
export const scratchDir = (prefix: string): string => mkdtempSync(join(scratchRoot(), prefix));
