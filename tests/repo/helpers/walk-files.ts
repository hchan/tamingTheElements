import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Absolute paths of every file under `dir` (recursive) whose name ends with `ext`; [] when `dir` is missing. */
export const walkFiles = (dir: string, ext: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walkFiles(join(dir, e.name), ext) : e.name.endsWith(ext) ? [join(dir, e.name)] : [],
      )
    : [];
