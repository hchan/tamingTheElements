---
status: done
added: 2026-12-10
wp: ai-slime-leech-flutter-tusks-devil-match-tests
---

# Match-level tests for the slime, leech, flutter, tusks and devil AI plant rules

One stepped Arcade duel per rule (`src/core/agents/scripted-ai/arcade-<name>-match.test.ts`, pattern of the shell and gnarl match tests): the hero's
`ArcadeTactics` issues a plant command within 120 ticks with both flags forced on (the `*PlantWanted` call is wrapped with `vi.spyOn`), never with the
real dark defaults. Each test was shown to fail with the rule forced to return false (`expected 0 to be greater than 0`). Test-only, no sim change.
