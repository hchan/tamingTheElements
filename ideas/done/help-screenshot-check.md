---
status: done
added: 2026-11-28
---
# Help screen screenshot check

Real-game headless Chromium, dev server on port 5391 (killed by pid), menu -> Help.
Script and shots: `.scratch/help-shot/` (shot.mjs, words.mjs, help-1280.png, help-1920.png, full-page variants).

- 1280x720 and 1920x1080: text readable, no horizontal overflow (scrollWidth == innerWidth, 0 elements past the edges), jump-to pills wrap cleanly, "How to fight" list renders in two columns, nothing cut off.
- Banned words (Classic, Arcade, ruleset, Capture): none in visible text, and none in the full textContent of all 30 `details` sections (including closed ones).
- No defect found; no src change.
