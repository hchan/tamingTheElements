import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Phaser 4 Shader game objects (NoiseSimplex2D and the other Noise*, Gradient, Shader, CaptureFrame objects) ignore setAlpha: it is a
// documented no-op. stage-noise.ts set alpha 0.10-0.16 on one and the layer drew fully opaque over the arena for weeks. Put the alpha in
// the colours (setNoiseColor, premultiplied) instead. This static scan fails when a source file that creates a Shader-family object
// calls setAlpha / sets .alpha / tweens alpha on it, or declares setAlpha on a type that has noise members.
// Escape hatch: a `shader-alpha-ok` comment on the same or the previous line.
import { repoRoot as root } from './helpers/repo-root';
const files = execFileSync('git', ['ls-files', 'src'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
  .split('\n')
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));

const FACTORY = /add(?:\.|\[\s*')(?:noise\w*|gradient|shader|captureframe)\b/i;
const NOISE_MEMBER = /\b(noiseFlow|setNoiseColor|noiseCells|setGradient|setShader)\b/;
const ASSIGNED = /\b(\w+)\s*=\s*(?:[^;=]*\b(?:make|factory|create\w*)\b(?:\.call)?\(|[^;]*add(?:\.|\[\s*')(?:noise\w*|gradient|shader|captureframe))/i;

/** Offending lines of one file's text. */
function shaderAlphaOffenders(src: string): string[] {
  if (!FACTORY.test(src) && !NOISE_MEMBER.test(src)) return [];
  const lines = src.split('\n');
  const ok = (n: number): boolean => /shader-alpha-ok/.test(lines[n] ?? '') || /shader-alpha-ok/.test(lines[n - 1] ?? '');
  const names = new Set<string>();
  for (const l of lines) {
    const m = ASSIGNED.exec(l);
    if (m?.[1]) names.add(m[1]);
  }
  const out: string[] = [];
  lines.forEach((line, n) => {
    if (ok(n)) return;
    // A type with noise members must not declare setAlpha: the call would be a silent no-op.
    if (/^\s*setAlpha\(/.test(line)) {
      let start = n;
      while (start > 0 && !/^\s*(export\s+)?(interface|type)\b/.test(lines[start] ?? '')) start--;
      let end = n;
      while (end < lines.length - 1 && !/^\}/.test(lines[end] ?? '')) end++;
      if (NOISE_MEMBER.test(lines.slice(start, end + 1).join('\n'))) out.push(`${String(n + 1)}: ${line.trim()}`);
    }
    for (const id of names) {
      const call = new RegExp(`\\b${id}\\??\\.(setAlpha\\(|alpha\\s*=[^=])`);
      const tween = new RegExp(`targets:\\s*${id}\\b`);
      if (call.test(line)) out.push(`${String(n + 1)}: ${line.trim()}`);
      else if (tween.test(line) && /\balpha\s*:/.test(lines.slice(Math.max(0, n - 3), n + 6).join('\n'))) out.push(`${String(n + 1)}: ${line.trim()}`);
    }
  });
  return out;
}

describe('Shader-family game objects ignore setAlpha', () => {
  it('no source file sets alpha on a Shader-family object', () => {
    const offenders: string[] = [];
    for (const f of files) {
      for (const o of shaderAlphaOffenders(readFileSync(resolve(root, f), 'utf8'))) offenders.push(`${f}:${o}`);
    }
    expect(offenders, 'move the alpha into the colours (setNoiseColor), or mark the line `shader-alpha-ok`').toEqual([]);
  });

  it('flags the pre-fix stage-noise pattern and honours the escape comment', () => {
    const bad = [
      'const add = scene.add as unknown as { noisesimplex2d?: Factory };',
      'interface NoiseObj {',
      '  noiseFlow: number;',
      '  setAlpha(a: number): unknown;',
      '}',
      'obj = make({ noiseCells: [6, 4] }, 0, 0, w, h);',
      'obj.setAlpha(0.1);',
    ].join('\n');
    expect(shaderAlphaOffenders(bad).length).toBe(2);
    const escaped = bad.replace('obj.setAlpha(0.1);', '// shader-alpha-ok\nobj.setAlpha(0.1);').replace('  setAlpha(a', '  // shader-alpha-ok\n  setAlpha(a');
    expect(shaderAlphaOffenders(escaped)).toEqual([]);
  });
});
