---
status: planned
added: 2026-11-19
size: S
priority: medium
---

# Drop the itch.io build

Owner decision (2026-11-19): the game ships on GitHub Pages only; itch.io is not going to be used.
The backend (online WebSocket service) allows only the GitHub Pages origin, so an itch.io build could not go online anyway.

## Scope (to scope properly before building)

- `.github/workflows/itch.yml`, the `e2e:itch` script and its specs, the itch build mode in the Vite config.
- Docs that mention itch: README, docs/DEPLOYMENT.md, TESTING.md, REPO-MAP.md, BRANCHING.md and others (`git grep -il itch`).
- `.claude/hooks/push-match.mjs` and the e2e-test skill reference it.
- Shared files (REPO-MAP, size-budget, test-tiers): one agent only.

## Notes

- Do not mix this with the WebRTC removal; separate commit.
- Size: medium to large by the project rule (more than 8 files, shared files): Opus planner first.
