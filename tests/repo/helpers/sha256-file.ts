import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

/** Hex sha256 of a file's bytes. */
export function sha256File(p: string): string {
  return createHash('sha256').update(readFileSync(p)).digest('hex');
}
