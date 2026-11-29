---
status: idea
added: 2026-11-29
sim: no | size: small | blocked-by: none
---

# Builders: one completion notice, wait for e2e in-turn

Builders that background an e2e run emit interim completion notices that look like a finished agent, so the coordinator refills or merges early. The brief template should tell builders to wait for the e2e run in the same turn through the router (never background it and end the turn), and to send a single final report. Update the brief template under `.claude/` and the agent rules; add a repo test pinning the sentence.
