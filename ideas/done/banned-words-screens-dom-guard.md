---
status: done
added: 2026-11-29
---
# Banned words: DOM guard on rendered screens

Goal: one DOM test mounts the main menu, Settings, pause menu and results screen and asserts their visible text, aria-labels and titles never contain Classic, Arcade, ruleset or Capture (Snag replaces Capture). Complements the static literal scan in tests/repo/no-banned-words.test.ts, which cannot see composed strings.

Done: merged on main as c3cee70e0 Merge Merge banned words screens DOM guard (banned-words-screens-dom-guard).
