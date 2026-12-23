---
name: modular-design
description: Use when deciding who owns a responsibility, whether to split or merge work, how to define handoffs, or how to reduce overlap and coupling across teams, workflows, agents, skills, or software. Also use for software module interfaces, depth, seams, testability, and architecture vocabulary.
---

# Modular Design

A module owns an outcome. Others should know how to request it, what to expect, and what to do when it fails. Let the owner decide how to deliver it. Use the language of the task, such as a team, role, workflow step, or skill.

For software design, code review, architecture reports, or shared engineering terminology, read [Software design](references/software-design.md) and follow its relevant checks. For other work, use the questions below directly.

## Choosing a boundary

- **Ownership.** Trace one real request to completion. Who can make each decision and who is accountable for the result? Look for gaps, duplicate decisions, and rules maintained in multiple places.
- **Cohesion and coupling.** Keep decisions that change together with their owner. Split work when the parts can change independently and the extra handoff costs less than the coordination it removes.
- **Handoff.** Specify the minimum input, expected result, how to recognise completion, and who handles exceptions. Keep internal steps private unless they affect someone else's decision.
- **Abstraction.** Solve the current case directly. Introduce a shared abstraction when a second real case needs it and you can identify what both cases share.
- **Depth.** What can others accomplish with how much knowledge? If removing a step eliminates work, simplify it. If removal forces everyone else to learn the same rules, keep those rules behind one handoff.

Check the proposed division against a routine case and a failure or change. Explain which coordination it saves and what new dependency it introduces. Keep the existing division when it already works.

For example, a shift coordinator owns finding cover. A colleague supplies the shift and deadline and receives a confirmed replacement or an escalation by an agreed time. The coordinator can change the contact order without retraining everyone.
