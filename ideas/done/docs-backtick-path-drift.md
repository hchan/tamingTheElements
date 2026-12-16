---
status: done
added: 2026-11-29
---

# Docs: check backticked repo paths exist

`tests/repo/links.test.ts` only checked markdown links, so file paths written in backticks drifted (ideas moved folders,
retired WebRTC files, a REPO-MAP path to a script that does not exist).

## Progress

- DONE slice: links test checks backticked `src|tests|tools|docs|ideas|public|.claude|.github` file paths; ideas paths match by file name in any ideas folder; docs with a Retired banner and gitignored `.claude/*.on` flags are skipped.
- DONE slice (settled by slice 2 below): REPO-MAP no longer names fit-roster-b3.py (verified: file absent, no match in docs/REPO-MAP.md); allowlist emptied.
- DONE slice 2: links test now also covers CLAUDE.md and nested docs/**/*.md; verified red on a deliberately drifted path in docs/ARCHITECTURE.md (reverted). fit-roster-b3 no longer appears in docs, allowlist is empty.

Done: shipped, merge 79d1dcff1 (docs-backtick-path-drift).
