---
name: to-spec
description: "Write and publish a spec from confirmed decisions when grilling finishes or the user asks to turn an agreed plan into a spec."
---

Synthesize the decisions already agreed in the conversation and grounded in the codebase. If resuming from a draft spec, update it in place and carry forward the decisions that still apply.

Use the workflow specified by the user or documented in the project's guidance, documentation index, and linked files. If the publishing destination or a required label mapping is missing, keep the draft in the conversation and tell the user to run `/setup-matt-pocock-skills` before publishing.

## Process

1. Explore the repo to understand the current state of the codebase, if you haven't already. Use the project's domain glossary vocabulary throughout the spec, and respect any ADRs in the area you're touching.

2. Apply `modular-design` before drafting. Trace a routine case and a relevant failure or change through the affected modules. Check who owns each decision and handles each outcome. Prefer existing boundaries where they work. Flag unresolved ownership or contract decisions as open questions.

3. Carry over agreed testing seams. For any seam still to be chosen, propose the fewest seams at the highest practical boundary, preferring existing ones, and confirm the proposal with the user.

4. Write the spec using the template below. Scale each section to the complexity of the change. If work needs to continue in another session before alignment is complete, save the agreed decisions and open questions in the spec as a draft and return its reference. When all decisions needed for implementation are agreed, deliver the spec through the chosen workflow and return the resulting reference if available.

<spec-template>

## Problem Statement

The problem that the user is facing, from the user's perspective.

## Solution

The solution to the problem, from the user's perspective.

## User Stories

Write a numbered list covering distinct user goals and meaningful edge cases. Use this format

1. As an <actor>, I want a <feature>, so that <benefit>

<user-story-example>
1. As a mobile bank customer, I want to see balance on my accounts, so that I can make better informed decisions about my spending
</user-story-example>

## Modular Design

### Module Boundaries & Responsibilities

Identify which modules own the affected outcomes, rules, and state. Explain significant splits or merges, including what coordination they save and what dependencies they introduce. If ownership and contracts stay the same, name the existing owner and summarize the change in one sentence.

### Interfaces & Interactions

For changed interactions, describe what callers supply, what results they can rely on, and who handles failures. Show how the modules cooperate in the scenarios that shaped the design. Identify which rules or coordination the interface hides from callers.

## Implementation Decisions

Record confirmed technical choices that constrain implementation, such as schema changes, API formats, or business rule details. Refer back to module contracts where relevant. Leave other implementation details open.

Do NOT include specific file paths or code snippets. They may end up being outdated very quickly.

Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it within the relevant decision and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important bits.

## Testing Decisions

Derive tests from user stories and module contracts. For each key behavior or failure, identify the observable result and the interface used to verify it. Explain which dependencies need substitutes and why. Point to similar tests in the codebase where available.

## Out of Scope

A description of the things that are out of scope for this spec.

## Further Notes

Any further notes about the feature.

</spec-template>
