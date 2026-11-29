---
status: done
added: 2026-11-18
---

# Ability tutorials and a short lesson per hero

Owner idea (2026-11-18): the abilities need a tutorial, and perhaps one tutorial per hero.

Two layers:
1. **Ability basics** (shared): a short guided drill for the ability set every hero has (attack, ranged, Run, Snag, super, element push), using the existing Help lessons as the script. Each step waits for the player to do the thing, shows the touch or key prompt, and skips cleanly.
2. **Hero lesson** (per hero, 24 heroes eventually, 14 released now): a 30-60 s drill built from that hero's own kit: what makes it different, one combo or setup to try, one counter to watch for. Offered on the hero picker ("Learn this hero") and after first picking a hero; never forced.

Open questions: build on the training-mode work in `sf-training-mode.md` and `mvc-training-mode-assists.md` (dummy that acts on cue) rather than a new system; where lessons live (data per hero next to the ability data, so new heroes get one for free); reward (a chip on the hero card once done); words for players only (Play, Versus, Online, Settings, Help; no Classic/Arcade/ruleset/Capture, use Snag); phone-first prompts at 44 px targets.

Needs: an Opus plan, then Sonnet build. UI and scripted-dummy work only, no sim change, so it can run beside a sim agent. Not art work: reuse existing hero art.

## Progress (2026-11-27)

- Done: per-ability lesson data (`src/ui/screens/ability-lessons.ts`, all released heroes), tutorial drill (`src/game/app/tutorial*.ts`), Help lessons.
- Done: "Learn this hero" collapsed block on the hero panel (`hero-lesson.ts`, `hero-lesson.dom.test.ts`).
- Done: the lesson block shows the live key and pad prompt via `promptFor` (current bindings and pad overrides); the "Done" chip on the hero tile exists (`tileDoneChip`).
- Open: scripted dummy per-hero drill. Styling of `.heroLesson*` needs `main/07-hero-grid.css` (shared file).

Status: partly built: hero lesson with live key prompts and src/game/platform/hero-lesson-done.ts exist (commit 0e03df3fe); remains per-hero drills for all heroes and the shared ability-basics drill if not yet covered.

Progress (2026-11-28, ideas hygiene): 0e03df3fe shipped live key prompts in the hero lesson. Remains: scripted per-hero dummy drills and shared ability-basics drill.

Progress (2026-11-29, per-hero-drill-slice): pure drill data and advance rule added in src/game/app/hero-drill-steps.ts (+ test), no wiring. Hit `ability` is an ability-def index (abilitySlugAt), Snag box = trap hit (no slug). Next: wire into tutorial.ts and a Practise button on the hero panel.

Progress (2026-11-29, per-hero-drill-wiring): wired. `#tutorial?hero=<slug>` (router keeps the query; `drillHeroFromHash`) runs `heroDrillSteps` against the fixed drill foe via `advanceDrill`; finishing sets the hero's Done chip and "Back to Versus". "Practise" button at the end of the "Learn this hero" block (`practiseButton`). Verified in a real run (curomo): a Snag-slot hit does not complete the attack box, the attack hit does, and the Snag hit then completes the Snag box. Box 0 = primary (slot 1), box 1 = secondary (slot 2), matching `promptFor`/`ability-probe`; the older plain lesson 1 rings the secondary slot as "attack" (not touched). Open: `.heroPractise` has no CSS (needs shared `main/07-hero-grid.css`); the shared ability-basics drill is the existing Help > Practice.

Progress (2026-11-29, shipped check): all slices on main (lesson data, hero lesson block, live prompts, Done chip, per-hero drill, Practise button, `.heroPractise` CSS in 07-hero-grid.css, shared basics drill = Help > Practice). Moved to done.
