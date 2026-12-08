---
status: done
added: 2026-12-08
sim: no
size: S
---

# Doc anchor fragments test

`tests/repo/links.test.ts` drops the `#fragment` of a link and `cadence-doc-links.test.ts` only checks `#cadence`. Add `tests/repo/doc-anchors.test.ts`: for every markdown links with a `#frag` fragment (to another file or the same file) in docs/, README.md, CLAUDE.md and .claude/rules/, check the fragment matches a GitHub-style heading slug or an `<a id="...">` in the target file. Skip docs/WEBRTC-PLAN.md (retired history) and links inside code fences. Must go red when a link points at `#nope`. Under 1 s.
