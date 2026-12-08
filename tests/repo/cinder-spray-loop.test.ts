import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as ROOT } from './helpers/repo-root';
const sha = (p: string): string => createHash('sha256').update(readFileSync(resolve(ROOT, p))).digest('hex');
const prov = JSON.parse(readFileSync(resolve(ROOT, 'tools/assets/loop-proc/cinder-r1012.json'), 'utf8')) as {
  source: string; sourceSha256: string; output: string; outputSha256: string; frames: number; frame: number; frameSha256: string[];
};
const approval = JSON.parse(readFileSync(resolve(ROOT, 'tools/assets/loop-proc/sources/cinder-r1012-approval.json'), 'utf8')) as Record<string, { approved: string; reviewer: string; beats_shipped: boolean }>;
const manifest = JSON.parse(readFileSync(resolve(ROOT, 'src/game/assets/manifest.generated.json'), 'utf8')) as { sprites: Record<string, { url: string; coords: number[] }> };

describe('Kindrel cinderSprayLoop from approved still r1012 (tools/assets/loop-proc/cinder_r1012.py)', () => {
  it('is art-director approved and the source and installed strip match the pins', () => {
    const a = approval.cinderSpray_loop_body;
    expect(a?.reviewer).toBe('art-director');
    expect(a?.beats_shipped).toBe(true);
    expect(a?.approved).toBe('loop_cinder_i2i_r1012_101021_d0.55_512x512.png');
    expect(sha(prov.source)).toBe(prov.sourceSha256);
    expect(sha(prov.output)).toBe(prov.outputSha256);
    const b = readFileSync(resolve(ROOT, prov.output));
    expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([prov.frame * prov.frames, prov.frame]);
  });

  it('has a CPU flicker: at least 6 distinct frames', () => {
    expect(prov.frameSha256).toHaveLength(8);
    expect(new Set(prov.frameSha256).size).toBeGreaterThanOrEqual(6);
  });

  it('manifest row points at the installed strip with the 160px frame the view expects', () => {
    const row = manifest.sprites.cinderSprayLoop;
    expect(row?.url).toBe('img/fx/loop/cinderSprayLoop.png');
    expect(row?.coords).toEqual([0, 0, prov.frame, prov.frame]);
    expect(prov.output).toBe(`public/assets/${row?.url ?? ''}`);
  });
});
