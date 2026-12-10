---
status: done
priority: low
added: 2026-12-08
---

# Guest token: empty value never stored

save('', ttl) wrote an entry that load() discards. Treat an empty value like a bad ttl and clear().
