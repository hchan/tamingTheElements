---
status: idea
added: 2026-12-19
sim: no
size: S
priority: low
---

# Pin the net handshake flag bits after withMagic

From the M2a determinism review: withMagic (bit 256) shifts five later flags up one bit; the handshake sends flagBits with simVersion, but no test pins the bit values for the new layout. Add a test pinning flagBits for each flag name (yAssist 8192) so a future insert is a deliberate SIM_VERSION change. Blocked-by: archon-magic-resource M2a merged. Files: src/core/flags.test.ts or src/core/net handshake test.
