---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Fights, sounds, words and pages hold up after sleep, on odd browsers and screens, on every stage and with Reduce motion

Twenty hunts for things a player would notice, joined into one branch so they are checked and merged once. Each hunt has its
own done idea with what it found. The branch also gives GitHub's lint step 8 GB of memory: at Node's default 4 GB it ran out on
2026-12-28 and stopped the deploy.

## Files

- `.github/workflows/ci.yml`
- `tests/repo/ci-check-timeout.test.ts`

## Outcome

- Sleep, translated pages, blocked storage, big screens, older browsers, languages, extensions, weak graphics and the shipped build.
- Mirror fights, countdowns, stage sound and particles, random picks, idle menu, replays, wording, Reduce motion, move sounds,
  the first half hour, and stage music that stops when an Online fight is lost.
- Tests that fail without the fixes include `src/game/app/online-arena-music.dom.test.ts`, `src/ui/translated-page.dom.test.ts`,
  `src/ui/tab-wrap-old-browser.dom.test.ts` and `tests/repo/ci-check-timeout.test.ts`; each carried idea names its own.
- A full lint measured 6.3 GB at its peak on the Mac; GitHub's runner has 16 GB. The GitHub run itself is proven only by the next deploy.
- Not proven: real sleep, a real translator or extension, old browsers, weak hardware, and sounds by ear.
