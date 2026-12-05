---
name: to-spec
description: "Write and publish a spec from confirmed decisions when grilling finishes or the user asks to turn an agreed plan into a spec."
---

Synthesize the decisions already agreed in the conversation and grounded in the codebase. If resuming from a draft spec, update it in place and carry forward the decisions that still apply.

The issue tracker and triage label vocabulary should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`.

## Process

1. Explore the repo to understand the current state of the codebase, if you haven't already. Use the project's domain glossary vocabulary throughout the spec, and respect any ADRs in the area you're touching.

2. Call the Skill tool with "codebase-design" when shaping modules, interfaces, and testing seams. Carry over agreed testing seams. For any seam still to be chosen, propose the fewest seams at the highest practical boundary, preferring existing ones, and confirm the proposal with the user.

3. Write the spec using the template below. If work needs to continue in another session before alignment is complete, save the agreed decisions and open questions in the spec as a draft and return its reference. When all decisions needed for implementation are agreed, publish the spec to the project issue tracker with the `ready-for-agent` triage label and return its path or issue reference.

<spec-template>

## Problem Statement

The problem that the user is facing, from the user's perspective.

## Solution

The solution to the problem, from the user's perspective.

## User Stories

A LONG, numbered list of user stories. Each user story should be in the format of:

1. As an <actor>, I want a <feature>, so that <benefit>

<user-story-example>
1. As a mobile bank customer, I want to see balance on my accounts, so that I can make better informed decisions about my spending
</user-story-example>

This list of user stories should be extremely extensive and cover all aspects of the feature.

## Implementation Decisions

A list of implementation decisions that were made. This can include:

- The modules that will be built/modified
- The interfaces of those modules that will be modified
- Technical clarifications from the developer
- Architectural decisions
- Schema changes
- API contracts
- Specific interactions

Do NOT include specific file paths or code snippets. They may end up being outdated very quickly.

Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it within the relevant decision and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important bits.

## Testing Decisions

A list of testing decisions that were made. Include:

- A description of what makes a good test (only test external behavior, not implementation details)
- Which modules will be tested
- Prior art for the tests (i.e. similar types of tests in the codebase)

## Out of Scope

A description of the things that are out of scope for this spec.

## Further Notes

Any further notes about the feature.

</spec-template>
