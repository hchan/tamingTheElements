---
status: idea
priority: low
added: 2026-12-08
---
# Ice impact fx: regenerate art (r5 candidate rejected)

Candidate fx_impactIce_r5_50510_d0.6.png (1024x1024 RGB, black bg, single still) was rejected by the art-director at game size (score about 2.6). No asset committed; shipped public/assets/img/fx/impact/impactIce.png (12 x 128, RGBA, registered in tools/assets/extract-legacy-manifest.ts) stays.

Findings:
- One still cannot replace a 12-frame strip; no flash, burst or fade.
- Dim (shards peak about 235 but mean lit lum about 80), muddy dark core vanishes under luminance keying; key by max(R,G,B) instead.
- Subject fills only about 55% of the frame (about 70 px at 128); want about 85%.
- Soft and blurry, little facet detail.

Next: generate 4 to 6 seed-locked keyframes (bright white-cyan flash, burst, expand, scatter, fade), sharper facets, interpolate to 12 frames, then pack via tools/assets (never hand-edit the generated manifest) and re-run the art-director.
