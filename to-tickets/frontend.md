# Frontend Mode

Extension to [`SKILL.md`](SKILL.md) for frontend work with UI changes. Use it when called in **frontend mode** (including from `/ship-frontend`) or when the spec includes UI pages, routes, or components that require visual review before logic implementation. Work without UI changes needs only logic tickets and follows the base workflow directly.

## UI and Logic split

Split the work into **UI tickets** and **Logic tickets** so UI completes and receives user approval before logic begins:

- **UI** covers one page, route, or component and its related variants. Specify visible requirements, reproducible preview states, and observable acceptance criteria. Preserve existing behavior and leave new business behavior to logic tickets.
  - Pass through supplied references and agreed constraints for each target. Flag missing inputs explicitly required by the spec. Leave implementation choices open.
- **Logic**: slice exactly like the base workflow in `SKILL.md` — tracer-bullet vertical slices of end-to-end observable behavior on top of the completed UI (wiring data, state, interactions, APIs, and tests together per user flow), prefactoring first, and expand–contract for wide refactors (such as shared hooks, contexts, or SDKs). State the observable behavior and agreed **testing seams** in each logic ticket.
- **Shared UI ownership**: identify shared UI components first and give each shared implementation one owner. Other UI tickets depend on that owner instead of concurrently changing the same component.

## Cross-phase blocking edges

- Logic tickets depend on their corresponding UI tickets plus any genuine logic prerequisites.
- UI tickets may depend on other UI tickets, but must be runnable without unfinished logic tickets.
- Resolve cross-phase dependencies by agreeing on a minimal preview contract or adjusting the breakdown with the user; never silently ignore a blocker.
- Check for dependency cycles.
- The user screenshot approval between UI and Logic is a workflow gate in `/implement-spec`, not a fictitious ticket dependency.

## Review and publishing additions

- When quizzing the user (Step 4 of `SKILL.md`), also show each ticket's `Type` (`UI` | `Logic`) and confirm UI/logic boundaries. Ask about open decisions only when they affect scope, dependencies, preview states or acceptance criteria.
- When publishing to an issue tracker (Step 5 of `SKILL.md`), apply existing type labels alongside `ready-for-agent` when available.
- Keep each ticket independently demoable or verifiable within its own phase.
- Keep the parent issue's title, body, and status untouched.

## Frontend ticket template

Use this body in place of the base templates. Keep `Parent` for a spec file or when the parent issue cannot be linked natively. Include `Blocked by` for local files and when the tracker cannot represent the ticket's blockers natively (list all blockers or write `None`). Add local `Status` as appropriate:

```markdown
# <Title>

**Type:** UI | Logic
**Parent:** <spec reference>
**What to build:** <deliverable and scope boundary>
**Blocked by:** <ticket references, or None>

## Acceptance criteria

- [ ] <verifiable criterion>

## UI requirements and preview (UI tickets only)

- Page or component and variants: <targets and visible states>
- References and constraints, if any: <original links or attachments, applicable targets and agreed requirements>
- Fixed data or reproducible preview state: <contract>

## Testing seams (logic tickets only)

- <observable behavior and agreed seam>
```
