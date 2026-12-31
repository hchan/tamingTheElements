---
status: done
added: 2026-12-31
priority: medium
class: chore
---
# Solo-owner mode after release

## Files
- CLAUDE.md
- .claude/rules/coordinator-loop.md
- .claude/rules/multiplayer-loop.md
- .claude/settings.local.json
- .gitignore
- .github/dependabot.yml

## Outcome
Owner approved on 2026-12-31: no agent pool, ask before pushing, the loop rules load only when the pool switch file
exists, `.claude/settings.local.json` is no longer tracked, Dependabot version-update pull requests are off (security
updates stay) and the weekly Visual QA workflow is disabled on GitHub.
