# Art references (study, do not copy)

Research notes from 2026-11-12 (idea `ideas/done/free-sprite-research.md`). Nothing here was downloaded or imported. The game's art is
original and procedurally generated (`tools/assets/rig-gen/`); these sources are for **style study**. Importing any asset needs a licence note
in the manifest (see `docs/FUN-DESIGN.md`) and, for attribution licences, an in-game credits entry. Licence terms below come from the sites'
own pages and search summaries, not legal advice; re-check the asset page before any import.

## Licence table

| Source | Licence | Attribution | Import verdict |
| --- | --- | --- | --- |
| [Kenney](https://kenney.nl/support) (all packs) | CC0 1.0 | none needed | Safe to import. Style is flat, clean vector-like; useful for UI and tiles, less for rich heroes. |
| [OpenGameArt Pixel Art Spells](https://opengameart.org/content/pixel-art-spells) | CC0 | none | Safe. Greyscale projectile shapes (fire, ice lance, rock, wind) meant to be tinted: best fit for tintable effects. |
| [OGA "cc0 special effects" collection](https://opengameart.org/content/cc0-special-effects) | CC0 per item (collection of links) | none | Safe per item (Earth Impact, Fire Wrath, Pixel FX Pack); confirm each page. |
| [OGA Magical or Elemental Attacks collection](https://opengameart.org/content/magical-or-elemental-attacks-art-collection) | Mixed, page states none | check each | Reference only until each item's licence is read (earthspike, ice patch, fireball, elemental absorption). |
| [OGA JS Monster Set - Elementals](https://opengameart.org/content/js-monster-set-elementals) | Check page | check | Reference for elemental creature silhouettes. |
| [SpritePilot free assets](https://spritepilot.com/free-game-assets) | CC0 (per site) | none | Frost-contrail crystal spike and flaming ball, 8 frames at 12 fps: good timing reference. |
| [Liberated Pixel Cup / LPC](https://opengameart.org/content/liberated-pixel-cup-lpc-base-assets-sprites-map-tiles) | CC-BY-SA 3.0 + GPL 3.0 (some items CC0, CC-BY or OGA-BY) | required, credits file reachable in-game | Reference only: share-alike would infect derived sheets. [LPC Revised](https://github.com/ElizaWy/LPC) is CC-BY 3.0 / OGA-BY 3.0, usable with credit. |
| OpenGameArt licences ([FAQ](https://opengameart.org/content/faq)) | CC0 / CC-BY 3.0, 4.0 / OGA-BY 3.0 / CC-BY-SA / GPL | CC-BY and OGA-BY need credit; OGA-BY drops the DRM clause | Accept CC0, OGA-BY, CC-BY. Avoid SA and GPL art. Record the exact licence version. |
| [Patch pixelfx](https://patch.gg/patch/pixel-effects) / [Sprite Fusion VFX](https://www.spritefusion.com/pixel-art-vfx) | MIT (code-drawn effects) | licence notice | Reference for procedural effects with palette ramps plus a separate glow buffer; matches our generator approach. |
| itch.io golem packs ([tag list](https://itch.io/game-assets/free/tag-golem), [Batareya](https://batareya.itch.io/pixel-art-golems-elementals-sprite-pack)) | Varies per page; Batareya's is AI-generated | check | Reference only. Provenance of AI-made packs is unclear, do not import. |
| [Lospec palettes](https://lospec.com/palette-list/endesga-32) (Endesga 32/64, Resurrect 64) | Site says free to use, credit optional (no formal text) | optional, credit anyway | Fine to borrow ramps as study; our own ramps are already hand-set. |
| Paid itch.io packs (e.g. [GandalfHardcore projectiles](https://gandalfhardcore.itch.io/pixel-art-projectile-effects)) | Paid licence | n/a | Look at preview only. |

## Style lessons (what makes the good ones look rich)

Sources: [Slynyrd Pixelblog 1](https://www.slynyrd.com/blog/2018/1/10/pixelblog-1-color-palettes), [pixel-editor.com outlines](https://www.pixel-editor.com/articles/pixel-art-outlines),
[the-pixel.art hue shifting](https://the-pixel.art/articles/hue-shifting-pixel-art-shading/), [ParticleFX fireball notes](https://particlefx.studio/pixel-art/fireball).

1. **Hue-shifted ramps, 4 to 6 steps.** Straight brightness ramps look flat. Shift hue about 10 to 20 degrees per step: shadows toward blue/purple,
   highlights toward yellow/orange (flip for cool light). Darker steps carry more saturation; lower saturation again at the brightest step.
2. **Outline in the darkest ramp colour, not black.** Use a per-element dark (near-black of its own hue). Selective outlining: dark where the form
   turns from the light, one lighter step on the lit side. One pixel per edge, one per corner; no doubled lines.
3. **Silhouette first.** If the pose does not read with detail blurred away, shading will not rescue it. Break the outline with spikes, horns, tufts,
   asymmetric limbs; avoid a rounded blob.
4. **Few shading steps, clear light direction.** 3 to 5 flat bands with one consistent light (we use upper-left). Add a one-pixel rim on the lit
   edge that is lighter than the base, which separates the sprite from a same-hued floor.
5. **Contrast against the floor.** Keep the sprite's value range wider than the floor's; the floor stays mid-value and low-saturation, heroes get the
   darkest dark and the brightest highlight on the screen.
6. **Accent colour for life.** One saturated accent (glowing cracks, eyes, gems) against a desaturated body draws the eye; glow is a separate
   additive layer, not a lighter ramp step.
7. **Rock and earth creatures.** Read as chunky stacked plates with visible seams, cracks, lichen or moss on top surfaces, uneven plate sizes and one
   or two oversized parts (fists, shoulders); warm browns and ochre with a cool purple shadow beat grey. Crystal or amber veins add the "magic".
8. **Effects: shape language per element.** Fire is a teardrop with a flickering tail and shed embers, white-yellow core to red edge. Ice is hard
   angular shards with a pale cyan core, white sparkle pixels and a frost contrail. Earth is chunky debris with ground cracks and dust puffs. Air is
   thin curved streaks and swirl rings with few colours and a high-contrast leading edge.
9. **Projectile versus impact are separate sprites.** Looping projectile: 6 to 12 frames at about 12 fps, 8 to 12 art pixels wide at our zoom. Impact:
   10 to 20 frames, bigger than the projectile, with a bright first frame (white flash) then fade through the ramp.
10. **Animate by squash, anticipation and overlap**, not just colour cycling: a 2 to 3 frame wind-up, one oversized frame at the strike, trailing
    parts lagging a frame behind.
11. **Palette discipline.** One shared master palette (about 32 to 64 colours) per element family so heroes, effects and tiles harmonise; derive
    variants by hue-rotating a ramp (Slynyrd: 8 ramps, 45 degrees apart).

## Recommendations

1. **Pax (`tools/assets/rig-gen/pax.py`).** Keep the warm stone ramp (now `GRANITE`/`BASALT`/`EMBER` in `pax.py`, shaded through `E.ramp`) but add a purple-leaning shadow step (e.g. 46,34,46 toward 52,36,66) and
   push the lightest step to a warmer yellow; the ramp is already near this, so the main gain is silhouette: add 2 to 3 oversized plates (shoulder
   boulders, one larger fist) and a ragged top edge so the shape reads without colour.
2. **Pax outline.** Make the outline selective: the darkest ramp colour on the shadow side, a stone-ramp step-1 colour on the lit side, and keep a 1-px rim
   only on the upper-left. Check against the blue Air floor and sandy Earth floor in a screenshot, not just the sheet.
3. **Pax detail budget.** Limit to 4 stone bands plus amber accent; reduce mottling noise on large plates (it reads as grey fuzz at game zoom) and
   put the detail into seams, cracks and moss on top faces only.
4. **Curomo ice-shock effect.** Replace a soft glow blob with angular shards: pale cyan core (about 200,245,255), mid cyan, deep blue-violet outline,
   white sparkle pixels, and a short frost contrail of 3 to 4 fading shard fragments. Separate sprites: 6 to 8 frame loop (projectile) and a
   10 to 14 frame burst impact with a one-frame white flash, then ground frost that lingers. Reference: SpritePilot frost spike, OGA Pixel Art Spells ice lance.
5. **Greyscale tintable effect shapes.** Generate effect sprites in greyscale ramps and tint per element at runtime (the Pixel Art Spells approach)
   so fire, ice, earth, air projectiles share silhouettes; each hero then needs only colour ramps, saving budget. Pair with the Phaser 4 glow
   filter for an additive glow layer instead of baking glow into the sheet.
6. **Fire heroes.** Teardrop with flickering tail and embers, white-yellow core; add heat-orange rim light on neighbours is optional. The shared
   helper now exists: `tools/assets/rig-gen/palette.py` has `ramp()` and `hue_shift(rgb, deg)` for new rigs (`pax.py` and `treenoc.py` keep their own ramps so their baked output stays byte-identical).
7. **Air heroes.** Rely on silhouette: swirl rings and trailing streaks with only 3 colours and a bright leading edge; keep floor contrast by using
   a darker blue-grey than the Air floor.
8. **Shared palette file.** Done: `tools/assets/rig-gen/palette.py` holds the per-element 5-step ramps (`ELEMENT_RAMPS`), and
   `tools/assets/rig-gen/contrast-check.py` reports each sprite's lightest/darkest value against each arena floor (see `docs/VISUAL-QA.md`).
9. **Do not import AI-generated packs** (e.g. the Stable Diffusion golem pack). If real assets are imported, prefer CC0 (Kenney, OGA CC0) and list
   them in the manifest licence notes.

## Art direction: "dark fantasy" means mystic, not dark (owner, 2026-11-13)

The look is mystic: rich, luminous colour, magical glow, readable silhouettes. It is not murk. Do not crush brightness or saturation in stage
tints, scrims, hero grading or sprite bakes. The painted portraits (hero select, Tour, Versus) are the quality and lighting reference for
the in-game rigged sprites.

## Shipped image licence status

Audit of 2026-12-31, ahead of a possible sale of the game. It reads the repo's generation records; it is **not legal advice**. The root
`LICENSE` says "All rights reserved" for the project's own work (several older `license.txt` files still say "to be decided in README.md").
Art carried over from the original game is the owner's own work by the owner's statement.

Status: `clear` = the records name the source and no open licence condition blocks sale (attribution or use restrictions may still apply);
`unclear` = the repo does not show which model made a file, or records disagree; `not cleared` = at least one file is recorded as SDXL-Turbo
output and no Stability registration is recorded. A folder takes the status of its worst file. Rows cover files directly in the folder.

| Folder | Generated by | Model | Licence as recorded in the repo | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| `public/assets/img` | original game art; procedural `stagebg`, `arenafloor`, `tilefloor` | none | owner's own work; project-own | `tools/assets/build-assets.ts`, `tools/assets/stage-gen/license.txt`, `tools/assets/tile-gen/license.txt` | clear |
| `public/assets/img/arena-art` | `arena-gen` | SDXL base 1.0 | Open RAIL++-M; the file calls shipping terms an "open owner question" (see below) | `public/assets/img/arena-art/CREDITS.txt`, `tools/assets/arena-gen/install-arena-art.py` | clear |
| `public/assets/img/background` | original game art | none | owner's own work | `tools/assets/build-assets.ts` | clear |
| `public/assets/img/cutin` | hero art composited over AI backdrops | recorded as SDXL-Turbo; wispera confirmed, the other 20 disputed (below) | "SDXL-Turbo terms" / "SDXL terms" | `tools/assets/originals-cutin/README.md`, `tools/assets/cutin-comp/README.md` | not cleared |
| `public/assets/img/floor` | `batch-h-floors.py` | none | project-own | `tools/assets/stage-gen/batch-h-floors.py` | clear |
| `public/assets/img/fx` | procedural scripts and project-own AI plates | per-file model not recorded for the AI plates | project-own | `tools/assets/fx-gen/license.txt`, `tools/assets/fx-gen/provenance` | unclear |
| `public/assets/img/fx/impact` | `batch-i-loops-impacts.py` | none | project-own | `tools/assets/fx-gen/batch-i-loops-impacts.py` | clear |
| `public/assets/img/fx/loop` | procedural loops and AI stills | per-file model not recorded for the AI stills | project-own | `tools/assets/fx-gen/provenance/real-loops.json` | unclear |
| `public/assets/img/fx/status` | AI-generated, not rerunnable | not recorded | project-own | `tools/assets/status-ring/README.md`, `public/assets/img/fx/status/approval.json` | unclear |
| `public/assets/img/hud` | `hud-gen/actions.py` | none | project-own | `tools/assets/hud-gen/actions.py` | clear |
| `public/assets/img/hud/ability-icons` | J. W. Bjerk, "Painterly Spell Icons" | not generated here | CC BY 3.0, credit required | `public/assets/img/hud/ability-icons/CREDITS.txt` | clear |
| `public/assets/img/hud/ability-icons-ai` | `icon-gen`, procedural; two game-icons.net icons | SDXL base 1.0 or none | Open RAIL++-M; CC BY 3.0 (Lorc, Delapouite), credit required | `public/assets/img/hud/ability-icons-ai/index.json`, `tools/assets/icon-gen/install-ai-ability-icons.py` | clear |
| `public/assets/img/ko` | `ko-gen` warps of the project's portraits and mattes | none at this step; roster24 sources are SDXL (rig licence also names Turbo) | no third-party art | `public/assets/img/ko/CREDITS.txt` | unclear |
| `public/assets/img/map` | original portraits; wispera img2img; roster24 from mattes | SDXL-Turbo (wispera); SDXL base (roster24, see below) | owner's own; Open RAIL++-M; Turbo terms "to confirm" | `imgWorkArea/rigs/wispera/license.txt`, `tools/assets/roster24-art/install-large-provenance.json` | not cleared |
| `public/assets/img/menu` | `menu-gen` from procedural art and the owner's hero art | none | project-own | `tools/assets/menu-gen/license.txt` | clear |
| `public/assets/img/sheets` | rig bakes of the portraits and mattes | as `map` (treenoc has an SDXL img2img repaint) | as `map` | `imgWorkArea/rigs`, `tools/assets/portrait-rig/body_plans/common.py` | not cleared |
| `public/assets/img/splash` | `splash-gen` | SDXL base 1.0 | Open RAIL++-M; "open owner question" (see below) | `tools/assets/splash-gen/license.txt`, `tools/assets/splash-gen/provenance/meta.jsonl` | clear |
| `public/assets/img/tour` | `tour-tiles.py` | none | project-own | `tools/assets/tour-gen/tour-tiles.py` | clear |
| `public/assets/img/victory` | GPU img2img and CPU warps; wispera is a CPU warp of her Turbo portrait | SDXL base 1.0; SDXL-Turbo (wispera) | no third-party art | `public/assets/img/victory/CREDITS.txt`, `tools/assets/victory-gen/w2.py` | not cleared |

### Files that depend on SDXL-Turbo or sd-turbo

Paths are under `public/assets/img/`.

1. **Confirmed by generation records (5):** `map/wisperaLarge.png`, `map/wispera.png`, `sheets/wispera.png`, `victory/wispera_victory.png`,
   `cutin/wispera.png`. The portrait (`public/assets/img/map/wisperaLarge.png`) is SDXL-Turbo img2img of `imgWorkArea/portrait-src/wispera/e_8.png` (strength 0.6, seed 4511).
2. **Backdrop recorded as SDXL-Turbo, records disagree (20):** `cutin/` `curomo`, `ishimi`, `lavax`, `morblass`, `pax`, `rokcore`,
   `sindarosa`, `treenoc`, `abyssor`, `brazgor`, `durrok`, `glimmaw`, `hyalia`, `kindrel`, `nykra`, `ouroth`, `quarrak`, `umbrel`,
   `vortigal`, `zephra` (all `.png`). The two cut-in READMEs say Turbo. The backdrops came from the GPU job queue, and
   `tools/assets/roster24-art/gpu-queue.py` loads only SDXL base. No per-image model record was found.
3. **Generic wording only:** the licence text in `tools/assets/portrait-rig/body_plans/common.py` names "sd-turbo/SDXL-Turbo for
   refinements" for the 12 roster24 heroes (`sheets/`, `map/`, `ko/`, `victory/` files derived from their mattes). No generation record
   shows such a refinement, and the init-image history of the mattes is not recorded. No shipped file has a specific sd-turbo record.

The roster24 `map/*Large.png` files made with SDXL-Turbo on 2026-11-16 were later replaced from the approved mattes
(`tools/assets/roster24-art/approved-large/approval.json`). Wispera's cut is made by `tools/assets/wispera-art/refine_cut.py`.
SDXL-Turbo is also used for portrait re-paints and concepts (`tools/assets/portrait-sd/`, `tools/assets/concepts-dark.py`, output in
`imgWorkArea/portrait-sd`); those outputs are not shipped. `tools/assets/portrait-sd/license.txt` has the older licence wording.

### What the model licences say (official pages, checked 2026-12-31)

SDXL-Turbo and sd-turbo (the two licence files are identical), "Stability AI Community License Agreement", "Last Updated: July 5,
2024": [sdxl-turbo](https://huggingface.co/stabilityai/sdxl-turbo/blob/main/LICENSE.md),
[sd-turbo](https://huggingface.co/stabilityai/sd-turbo/blob/main/LICENSE.md).

- "If You are using or distributing the Stability AI Materials for a Commercial Purpose, You must register with Stability AI at
  (https://stability.ai/community-license)."
- Licences terminate if annual revenue exceeds "USD $1,000,000"; an enterprise licence must then be requested.
- "As between You and Stability AI, You own any outputs generated from the Models or Derivative Works to the extent permitted by
  applicable law."
- The definition of Derivative Works says they "do not include the output of any Model."

So the "non-commercial unless a membership applies" wording elsewhere in the repo (for example `tools/assets/hero-sd/models.lock.json`)
does not match the current page. Commercial use is allowed under conditions, including registration, and the repo records no
registration. The acceptable use policy and distribution clauses also apply; read them, or take advice, before deciding.

SDXL base 1.0, "CreativeML Open RAIL++-M License dated July 26, 2023"
([licence](https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0/blob/main/LICENSE.md)):

- "Except as set forth herein, Licensor claims no rights in the Output You generate using the Model. You are accountable for the Output
  you generate and its subsequent uses. No use of the output can contravene any provision as stated in the License."

That is the basis for `clear` on SDXL base rows, subject to the licence's use restrictions. It says nothing about whether an AI image
can be protected by copyright.

**Owner choices for the Turbo files:** register with Stability AI and keep them, or regenerate them with SDXL base and record the model
per file.
