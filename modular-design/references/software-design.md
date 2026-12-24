# Software Design

Design **deep modules**: hide substantial behaviour behind an interface callers can learn and tests can exercise. In review, apply the core checks to the change and follow any matching reference triggers below.

## Vocabulary

Use these terms consistently when discussing architecture:

- **Module**: anything with an **interface** and an **implementation**, from a function to a package or a cross-tier slice. The implementation is what it does internally.
- **Interface**: everything callers must know to use the module correctly: signatures, invariants, ordering, failure modes, configuration, and relevant performance constraints.
- **Depth**: useful behaviour per unit of interface a caller must learn, not a ratio of lines of code. A shallow module exposes almost as much complexity as it hides.
- **Seam**: where an interface lets you vary behaviour without editing the code at that point. An **adapter** is a concrete implementation that fits there. A seam can be private to a module or part of its external interface.
- **Leverage**: callers get more done with fewer rules to learn. **Locality**: a rule and the code and tests that enforce it stay together.

## Core checks

1. **Interface burden.** What does a caller have to remember beyond the signature? Hide ordering, coordination, and error handling where the module can own them.
2. **Deletion test.** If this layer goes away, does complexity disappear, or does it spread back to callers? Share a rule when its callers should change together. Matching values or appearance alone are insufficient.
3. **Test surface.** Test observable behaviour through the same interface callers use. Keep test-only substitution private; internal rearrangements should not break interface tests.
4. **Seam discipline.** What actually needs to vary, and who needs to replace it? Introduce a port only when at least two adapters are needed now. A test substitute counts when it serves a concrete testing need. With one implementation, encapsulate its details directly and extract the shared interface when the second need arises.
5. **State ownership.** Distinguish who can read state, write it, and end the operation. For cancellable or replaceable work, verify that only authorized completions update state. Test late successes and failures, including retries on the same item.

## References

Load only the references whose triggers match the work at hand. Match the changed behaviour, not the file extension or the stack alone.

| Trigger | Read |
| --- | --- |
| React work changes an Effect (including inside a custom Hook), derived state, state synchronization tied to a user event, or an external subscription or request lifecycle. | [React Effects](react-effects.md) |
| You are deepening a cluster and need to decide how its dependencies will be substituted or tested. | [Deepening](../DEEPENING.md) |
| The user wants alternative interfaces for a chosen deepening candidate. | [Design It Twice](../DESIGN-IT-TWICE.md) |
