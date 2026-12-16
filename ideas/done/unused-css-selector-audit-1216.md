---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Unused CSS selector audit

Method: every class token in `src/**/*.css` (389 distinct) was searched, as a bare substring and then as a whole word, across tracked non-CSS files in src, tests, index.html, tools and docs. Candidates were then grepped for prefix construction (template literals).

Result: no selector is definitely dead; 0 blocks removed. Every candidate is built by string concatenation, and the rest of the whole-word hits are not selectors.

| selector | evidence | removed/kept |
| --- | --- | --- |
| `el-fire`, `el-water`, `el-air`, `el-earth`, `el-void` | built in src/ui/screens/guide.ts as `el-${e}`, `el-${c.element}`, `el-${w.caster}`, `el-${g.element}` | kept |
| `element-water`, `element-earth`, `element-air` | `element-${v.element}` in src/ui/screens/garrison.ts and character-details.ts | kept |
| `preview-rain`, `preview-gale`, `preview-sun`, `preview-sandstorm`, `preview-eclipse` | `preview-${w.id}` in guide.ts | kept |
| `montage-step-intro` | `montage-step-${step.kind}` in src/game/app/vs-montage-play.ts | kept |
| `vsP1`, `vsP2`, `vsVs` | whole-word miss only because of the quoting in `side: 'vsP1' | 'vsP2'`; used in src/ui/screens/arcade-versus.ts | kept |
| `back`, `info`, `over`, `json`, `scss`, `webp` | not class selectors (decimals or file extensions caught by the token regex, e.g. `0.8s` style or `.json` in values) | kept |

Visual rule applied: nothing removed when unsure.
