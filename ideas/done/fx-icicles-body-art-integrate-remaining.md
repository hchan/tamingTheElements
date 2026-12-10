---
status: done
priority: low
added: 2026-12-08
sim: no
---

# Icicles body art: candidate rejected, regenerate

Candidate `fx_iciclesBody_r6_50602_d0.4_1536x512.png` (art session staging, 1536x512 RGB on black, five icicle rows) was REJECTED by the art-director on 2026-12-08. Nothing was committed.

Code path exists: `icicles` (80x42, `public/assets/img/fx/icicles.png`, manifest coords 0,0,80,42) and `iciclesLoop` (160x84). No asset-manifest change is needed if the replacement keeps those sizes (see `tools/assets/integrate-roster24-fx-art.ts` pin/approval flow).

Findings:
- Each icicle is a needle of about 530x50 px (10:1); fitted to 80 px wide it is 5-8 px tall and reads as a line or lightsaber, not the chunky diamond that fills the shipped frame.
- Soft blue glow fading to black: keying to alpha leaves a dark fringe or eats the thin body. The RGB sheet has no alpha, so a keying step would be new tooling.
- Debris trail is dark navy on black; lost after keying and a 19x downscale.
- Style is smooth and glowing (sci-fi blade), not grim faceted painterly ice. Best row if reused: row 1 (top).

Revise (art session): i2i from the shipped icicles.png upscaled, denoise 0.35-0.45, or t2i on 1024x512 with one short thick shard filling 60 percent of the height. Prompt: "short thick jagged ice shard, faceted frozen crystal, dark outline, muted steel blue, painterly texture, pointing right, pure black background"; negative: glow, bloom, lightsaber, sword, text, people, cartoon, smooth gradient. Keep a pale ice-chip trail. Ship at 160x84 for the loop asset.

## Closed 2026-12-10

Closed 2026-12-10: the only remaining work is art regeneration, which belongs to the tte-art-gpu-server session (shipped icicles.png and its manifest entry stay; the rejected r6 candidate was never committed). No narrower idea carries it; a new candidate is a fresh art-session submission. See [parent](fx-icicles-body-art-integrate.md).
