---
status: done
merge: 1b3472809
size: S
added: 2026-11-30
---
# Red notices: brief and idea subcommands

red-notice-pc-to-mac shipped list and ack only. Add 'brief <id>' (prints an S-brief with the failed files and log pointer, redacted) and 'idea <id>' (writes an ideas/brainstorm file for the red) to tools/ci/red-notices.ts. Files: tools/ci/red-notices.ts, tests/repo/red-notices.test.ts. Acceptance: idea writes one valid frontmatter file (ideas-queue test passes); no host/IP/user in output.

No src/core. No laptop gates; PC via the router or pnpm gpu:* only. Source: coordinator follow-up filing 2026-11-30.
