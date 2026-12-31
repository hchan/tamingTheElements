import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Every image folder that ships needs a licence row in docs/ART-REFERENCES.md.
const ROOT = 'public/assets/img';
const IMAGE = /\.(png|webp|jpe?g|gif|svg)$/i;

function imageFolders(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const own = entries.some((e) => e.isFile() && IMAGE.test(e.name)) ? [dir] : [];
  return own.concat(
    entries.filter((e) => e.isDirectory()).flatMap((e) => imageFolders(join(dir, e.name))),
  );
}

describe('art licence table', () => {
  const rows = readFileSync('docs/ART-REFERENCES.md', 'utf8')
    .split('\n')
    .filter((line) => line.startsWith(`| \`${ROOT}`));

  it('has a row with a status for every image folder', () => {
    const covered = rows
      .filter((row) => /\| (clear|unclear|not cleared) \|$/.test(row))
      .map((row) => row.split('`')[1]);
    expect(imageFolders(ROOT).filter((dir) => !covered.includes(dir))).toEqual([]);
  });
});
