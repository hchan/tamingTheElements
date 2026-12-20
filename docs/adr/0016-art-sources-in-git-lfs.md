# ADR-0016: Art sources in Git LFS; runtime = exported PNG/atlases

Status: accepted

## Context

`imgWorkArea` holds dozens of top-level xcf files (about 122 MB) plus vsd diagrams, which bloat the repository.

## Decision

Store xcf/vsd sources in Git LFS, in place in `imgWorkArea` (there is no `art/` directory). The runtime loads exported PNGs and packed atlases generated from the exported art.

Current state: the LFS filter lines for `*.xcf` and `*.vsd` in `.gitattributes` are still commented out, so the sources are not yet in LFS.

## Consequences

Small clones for code-only work. Cost: collaborators need LFS installed and there is a quota.
