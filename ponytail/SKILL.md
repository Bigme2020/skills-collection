---
name: ponytail
description: >-
  Use for local implementation, bug fixes, or refactoring inside a module
  once its responsibilities, required behaviour, and interface are clear.
  Skip requirements analysis, architecture, public interface design, technology
  selection, and reviews. Explicit Ponytail requests apply to the implementation
  step only. Skip while the prototype skill is active.
argument-hint: "[lite|full|ultra]"
license: MIT
---

# Ponytail

Choose the simplest clear implementation that meets the full requirements and fits the agreed design. Existing code and tests can establish the boundaries of a routine change.

## Scope

Apply only during the current implementation step. If a fix requires changing ownership, a public contract, or a shared abstraction, set Ponytail aside while resolving that design decision. Resume when the boundary is clear. Reassess each new task independently.

For example, deciding where permission checks belong is a design decision. Implementing the agreed check inside the permissions module is in scope.

## Implementation

1. Trace the relevant behaviour through callers and tests. For a bug, identify the cause and check which callers are affected. Fix it where the rule is owned.
2. Look for an existing solution that fits the module's responsibilities. Consider standard library and native features, then installed dependencies. Reuse only when it preserves the contract and dependency boundaries.
3. Prefer straightforward code. Keep changes focused and avoid speculative options or scaffolding. Use a smaller diff as a tie-breaker between equally correct, readable, maintainable solutions.
4. Verify the changed behaviour using the project's testing conventions and required checks. Preserve validation, error handling, security, accessibility, and necessary edge-case coverage.
   For refactors and migrations, compare affected inputs, eligibility, outputs, copy, interactions, timing, and failure outcomes before and after. Preserve behavior outside explicitly approved changes.

## Intensity

The selected level applies to this task's implementation only. Every level preserves scope, behaviour, and verification.

- **lite** — Keep the existing approach and flag a simpler alternative if it would materially help.
- **full** (default) — Apply the simplest suitable implementation directly.
- **ultra** — Also look for redundant steps or code made obsolete by this change. Remove them within scope when verification supports it.

`stop ponytail` or `normal mode` ends the current use.
