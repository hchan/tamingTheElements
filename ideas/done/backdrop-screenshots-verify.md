---
status: done
priority: medium
added: 2026-12-10
sim: no
size: S
---

# Backdrop screenshots verify (Online, Settings, About)

Real-game headless shots at 1280x720 through the PC e2e router, each image viewed.
Online: tests/e2e/online-lobby-shots.spec.ts (`?lobbyDemo=1#online`). Settings and About: no existing spec covers them, so a throwaway spec (not committed) opened `#settings` and `#about`.

e2e ran on: PC (queue job raw-20261210-143237-short-313956, short lane, sha b36c5a9, 2026-12-10T06:32-08:00) [MISMATCH: tested b36c5a9, HEAD is c7e7fa5; NOT proof for HEAD] -> exit 99 (all 4 tests passed; 99 is only the sha-mismatch flag)

## Findings

- Online lobby: pass. Backdrop (three creatures) visible below and behind a dark scrim panel; names, element and Join buttons readable; no overlap. The stale row (Boulder) is dimmed on purpose. No banned words.
- Settings: pass. Backdrop visible between and behind the section cards; cards are opaque enough, headings (gold) and labels readable; Back/Save footer bar does not overlap content (Display section scrolls under it). No banned words.
- About (Credits): DEFECT. The dragon art runs full brightness behind the body text with no scrim: "written by", the GitHub link, and the Credits bullets cross the red dragon wing and rock creature, so text contrast drops locally (links and list lines over bright wing/scale areas). Hint: src/ui/screens/about.ts and the About rules in the screens css; give the text block a scrim panel like the lobby, or dim the backdrop on this screen (screen-backdrop.ts).
- Coverage gap: no committed spec screenshots Settings or About; consider adding one.

Verdict: defects (About).
