---
status: done
sim: no
size: S
added: 2026-12-01
---
# pc:probe reported "PC down" when sshd only throttled connections

Tries were 0.5 s and 1 s apart, so instant "Connection closed" / kex_exchange_identification drops (sshd MaxStartups) used all three tries in about 2 s and the probe said down while jobs reached the PC.

Done: tries now start at 0, 3, 8 s (PROBE_BACKOFF_MS); new `closed` error category; a reach that fails only with closed/reset/banner is busy (why ssh-throttled, detail unavailable); refused, timeout, network, denied, other or a hung try stay down. Category only in output. `why` union in pc-decide.ts widened by one literal.
