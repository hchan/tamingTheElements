---
status: idea
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---
# Builder briefs: never end a turn with a background run pending

Two builders on 2026-12-23 (roll range sweep, Treenoc flip) ended their turn while their own background run was pending; the run dies or the result is lost. Add the line to the builder brief template and wp-implementer agent file, and a tests/repo check that the agent file carries it.
