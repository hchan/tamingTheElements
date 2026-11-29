---
status: done
added: 2026-11-29
sim: no | size: small | blocked-by: none
---

# Builders: one completion notice, wait for e2e in-turn

Builders that background an e2e run emit interim completion notices that look like a finished agent, so the coordinator refills or merges early. The brief template should tell builders to wait for the e2e run in the same turn through the router (never background it and end the turn), and to send a single final report. Update the brief template under `.claude/` and the agent rules; add a repo test pinning the sentence.

## Evidence

Done 2026-11-29: .claude/agents/wp-implementer.md step 6 and the pool-launch brief skeleton now require foreground e2e via the router and one final report; pinned by tests/repo/builder-e2e-single-notice.test.ts.
