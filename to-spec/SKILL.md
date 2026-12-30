---
name: to-spec
description: Turn a discussion, plan, or draft into a standalone implementation spec. Resolve gaps with the user before delivery.
---

A reader without the conversation should be able to implement and verify the design. Keep any detail whose omission would allow an implementation that violates the agreement.

## Align before writing

1. Inventory decisions internally from the full available discussion, plan, handoff, and existing draft. A closing summary may omit earlier decisions. Keep the latest explicit resolution of each issue and all unaffected decisions. Capture conditions, exceptions, thresholds, units, ordering, priorities, dependencies, key rationale, and examples that disambiguate rules. Omit unadopted suggestions unless they require a decision. Record exclusions and rejections only when confirmed.
2. Check relevant code, glossary, and ADRs where available. For module changes, apply `modular-design` to trace a routine case and a failure or change across owners and contracts. Reuse agreed test seams. If a choice remains, propose the fewest seams at the highest practical boundary for confirmation, preferring existing ones.
3. Resolve factual gaps from sources first. For every missing, conflicting, or ambiguous decision, explain how plausible answers change the outcome, recommend one, and ask the user. Group independent questions, wait for answers, update the inventory, and check dependent decisions. Repeat until all questions are settled. Leave discretionary implementation details free. If interrupted, hand off decisions and pending questions separately from the spec.

## Write once aligned

Update an existing draft in place. Use project terminology. Include only relevant sections, sized to distinct decisions and branches. State each rule once, alongside its exceptions.

- **Overview** — current problem, intended outcome, scope and exclusions.
- **Scenarios** — actors, goals, main and alternative flows.
- **Requirements by feature** — triggers, interactions, rules, observable results, edge cases and recovery.
- **State and data** — fields, transitions, invariants and consistency constraints.
- **Technical design** — owners, inputs, guarantees, failure handling, coordination and agreed implementation constraints. Omit file paths and code except minimal attributed prototype excerpts that express a decision more precisely.
- **Rationale** — consequential trade-offs, rejected alternatives and why they lost.
- **Acceptance and testing** — map each key behavior and failure to a verifiable outcome, test boundary and necessary substitutes with reasons.

Use tables for conditions, permissions, fields or comparisons, diagrams for flows, transitions or sequences, and concrete examples or Given/When/Then for boundaries and acceptance.

## Verify and deliver

Check sources against the inventory and every decision against the spec, including qualifiers and obligation strength. Trace each requirement back to agreement or an established constraint. Remove unsupported additions and superseded choices. Read independently for ways to satisfy the text while violating the design. Restore known details. Return to alignment for any remaining question and recheck before delivery. The final spec contains no open questions.

Follow the user's or project's delivery workflow and return the reference. Otherwise deliver in chat. If requested publishing lacks a destination or required label mapping, keep the spec in chat and suggest `/setup-matt-pocock-skills`.
