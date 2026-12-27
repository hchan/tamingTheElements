---
status: idea
added: 2026-11-16
priority: medium
---

Status (2026-11-27 triage): partly built (splash S3 pickers backdrop merged); remaining: hero-select splash per hero, win/loss splashes, vs and end-of-match montages, Help header art.

# Splash and montage art (menu, title, Help, hero select, team select, vs, win/loss)

Status: S4 shipped (match-end win/lose backdrop, src/ui/styles/match-end-backdrop.css); S5 shipped (Help header rotating help backdrop, src/ui/screens/help-backdrop.ts; the Tour stage card already had elementBackdrop from S3); S6 remains.

Goal: a set of originals-style (Fiara/Treenoc look, not the scrapped grim redesigns) key-art stills and short montage sequences: title and menu backdrop, Help header art, hero-select splash per hero, win and loss splashes, and an SF/MvC-style team-select montage (team slots, hero reveal animation as each fighter is locked in, a vs/intro montage, and an end-of-match montage). Owner request 2026-11-16.

Why: the menu and select screens are the first thing players see and read bland (see [qa-menu-bland](../done/qa-menu-bland.md), [mvc-3v3-select-and-regen](../done/mvc-3v3-select-and-regen.md), [tour-select-screen-redesign](../done/tour-select-screen-redesign.md)).

- Size: L (art M, screen logic and sequencing M).
- Dependencies: roster24 art decisions ([roster24-art-redo](../done/roster24-art-redo.md)) for the 12 new heroes; extends [menu-and-graphics-animation-everywhere](../done/menu-and-graphics-animation-everywhere.md) (stills and layered motion).
- GPU-suitable: yes for the art stills (see [remote-gpu-offload](../done/remote-gpu-offload.md)); the screen logic and montage timing are render-only (no sim change) and need no GPU.
- Art: contact sheet first (as with roster24); the layout and reveal logic are pre-approved. Owner approved the code-only S6 slice (vs-montage-play.ts, no art, not wired) on 2026-12-11.
- Player-facing text: Play, Versus, Online, Settings, Help only; never Classic, Arcade, ruleset or Capture (Snag).

## Remaining (2026-12-10 triage)
Shipped: S1 helper, S3 select backdrops, S4 win/lose backdrop, S5 Help header, and splash.json groups hero, vs, intro, online, settings, credits, loading ([splash-hero-group](../done/splash-hero-group.md), [vs-backdrops-integrate](../done/vs-backdrops-integrate.md), [splash-intro-online-groups](../done/splash-intro-online-groups.md)); art is the art session's.
Progress: the team-select lock-in reveal shipped ([team-reveal-shot](../done/team-reveal-shot.md)); the rest of S6 remains.
One item left (S6): wire the hero, vs and intro groups into hero-select, Versus and arena-intro screens, plus the team-select reveal and vs/end-of-match montage sequencing (no reveal code in src/ui yet). Verify with real-game screenshots. Files: src/ui/screens, splash CSS.
Progress: the Tour pre-fight splash now wears the vs backdrop ([tour-splash-vs-backdrop](../done/tour-splash-vs-backdrop.md)); Versus and arena-intro wiring remain.
Progress: the Tour victory and Game over cards now wear the win/lose backdrop ([tour-ending-result-backdrop](../done/tour-ending-result-backdrop.md)); Versus and arena-intro wiring remain.
Progress: the Versus Loading heading now wears the arena-intro art for a chosen stage ([versus-loading-intro-backdrop](../done/versus-loading-intro-backdrop.md)); hero-select and any remaining montage wiring remain.
Progress: S6 done (code only): `playMontage` in src/game/app/vs-montage-play.ts plays the plan on a DOM node via an injected scheduler, not wired ([splash-and-montage-s6-play](../done/splash-and-montage-s6-play.md)); screen wiring and art remain.
Progress (2026-12-11): vs montage steps are styled in src/ui/styles/vs-montage.css (imported by vs-montage-wire.ts, reduced-motion variant, no new art); flag ?ff=vsMontage stays off by default; spec tests/e2e/vs-montage-steps.spec.ts screenshots each step.
- 2026-12-11 visual check of c9c5223a7 (vs-montage-steps-style): vs-montage-steps.spec.ts 2/2 green on the PC (e2e sha 2ac488e, HEAD bc2e473); 8 step shots read. Element glow (fire orange, water blue, earth tan) and the left/right reveal wash are visible in both motion modes; the probe heading is translucent over the live menu, so its "Loading..." text is faint or hidden in the reveal and backdrop steps. Reduced-motion shots are identical to the full-motion ones, as intended. Only the probe is shown, not a real montage in play (S6 play idea).
- 2026-12-11 montage heading readable (vs-montage.css): the global gold-leaf rule clipped the background to the glyphs with a transparent fill, so the probe text rendered dark; now solid bone text, dark halo, scrim layer, element glow kept. vs-montage-steps.spec.ts 2/2 green on the PC (e2e sha aa50d0e); spec asserts text fill, text-shadow and scrim. Backdrop/intro/reveal-left readable; reveal-right text sits at the screenshot's right edge and is partly cropped (probe geometry, not colour).
- 2026-12-11 montage heading inset (branch worktree-agent-ab947def6caed8427): vs-montage.css gives the heading padding-inline max(1.5em, 24px) with border-box (the global .heading is width:100%, so content-box padding pushed the right-aligned text to x=1319 of 1280 and cropped it); vs-montage-steps.spec.ts now asserts the settled text box lies inside the viewport with an 8 px margin. 2/2 green on the PC; all 8 step shots read, "Loading..." fully visible in each.
Progress (2026-12-16): the Tour victory and Game over card headings now play the match-end montage behind `?ff=vsMontage` (src/game/app/tour-cards.ts `endMontage`, test tour-cards-montage.dom.test.ts); Versus loading and results were already wired. No screenshot yet (flag-gated, no art); hero-select and online results remain.
Progress (2026-12-20): online results done: the online result heading plays the match-end montage behind `?ff=vsMontage` (src/game/app/online-quick-flow.ts `playEndMontage`, cleared on leaving the ended state or closing the screen; test online-quick-montage.dom.test.ts). The hero-select backdrop slice stays open.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

Checked: the 2026-12-20 line is the latest (online results montage, fb66c5376); no hero-select backdrop commit on main since and no `hero-select` backdrop idea in ideas/done. Stale wording: the status line "S6 remains" and "the rest of S6 remains" are out of date, S6 play and the Tour, Versus and online result wiring are done (above). Real next slice: wire the `hero` splash group into the hero-select screen (src/ui/screens, splash CSS, a real-game screenshot), the only item left besides art owned by the art session.
Progress (2026-12-23): hero-select backdrop wired: the Versus picker page wears the `hero` splash group for Player 1's lead hero behind `?ff=vsMontage` (src/ui/screens/hero-select-backdrop.ts, cleared on hashchange; test hero-select-backdrop.dom.test.ts). No screenshot yet (flag-gated); Tour picker and art remain.
Progress (2026-12-24): the code half is done: the `?ff=vsMontage` flag is removed, so the montage and the hero-select backdrop are always on ([versus-montage-go-live-1224](../done/versus-montage-go-live-1224.md)). Art remains with the art session.
Progress (2026-12-24): the World Tour picker wears the same `hero` backdrop, keyed to the Hero 1 slot ([tour-picker-hero-backdrop-1224](../done/tour-picker-hero-backdrop-1224.md)). Art remains with the art session.

## Outcome

Done on 2026-12-27 (the splash art is per element, not per hero).

- Art: `public/assets/img/splash/` (listed in `splash.json`: help, settings, credits, loading, online, team, hero, vs, win, lose and more, per element) and menu key art `public/assets/img/menu/keyart-hires.webp`.
- Wiring: hero-select backdrop (`src/ui/screens/hero-select-backdrop.ts`, Versus and World Tour pickers), Help header (`src/ui/screens/help-backdrop.ts`), team lock-in reveal (`src/ui/screens/team-stack.ts`), VS card (`src/game/app/vs-montage-wire.ts`), match-end montage in World Tour (`src/game/app/tour-cards.ts`) and Online (`src/game/app/online-quick-flow.ts`). No feature flag ([versus-montage-go-live-1224](../done/versus-montage-go-live-1224.md), [tour-picker-hero-backdrop-1224](../done/tour-picker-hero-backdrop-1224.md)).
- Tests: `hero-select-backdrop.dom.test.ts`, `vs-montage-wire.dom.test.ts`, `tour-cards-montage.dom.test.ts`, `online-quick-montage.dom.test.ts`, `team-stack.dom.test.ts` (run for this triage, green). The builders recorded real-game screenshots; none was re-taken here.
- Not done: separate splash art for each hero on hero select; the backdrop follows the lead hero's element.
