---
status: idea
added: 2026-11-12
priority: medium
---

# Online play (Arcade lockstep)

FUN-DESIGN WP 28 `WP-arcade-net`: flags and simVersion in the control-channel handshake, `inputMaskFor` per session, two-peer Arcade lockstep test, hash exchange, rollback later. Menu entry Online already exists in the five-entry menu; make it real. See docs/NETCODE.md.

## Follow-up (2026-11-16)

Add: rollback online netcode and matchmaking (see wow-matchmaking-hidden-mmr.md and the done webrtc-08-rollback-default.md). Size L. Netcode-reviewer required. GPU-suitable: no. Owner-gated: yes for any hosted matchmaking service.

Status: partly built: WebSocket relay (src/core/relay/), lockstep session, quick match and Online menu entry exist; remains rollback netcode and matchmaking (owner-gated for hosted service).

Progress 2026-11-28: moved back to brainstorm; not started, no active branch (last touched 2026-11-27).
