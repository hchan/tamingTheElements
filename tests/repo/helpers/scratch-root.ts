import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

/** The gitignored `.scratch/` folder, created on demand. Cwd-relative on purpose. */
export const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };
