# Frontend Mode

Extension to [`SKILL.md`](SKILL.md) for frontend work with UI changes. Use it when called in **frontend mode** (including from `/ship-frontend`) or when the spec includes UI pages, routes, or components that require visual review before logic implementation. Work without UI changes needs only logic tickets and follows the base workflow directly.

## UI and Logic split

Split the work into **UI tickets** and **Logic tickets** so UI completes and receives user approval before logic begins:

- **UI**: one page, route, or component and its related variants. Record the confirmed design basis:
  - With a Lanhu reference: include the reference and target artboard(s). If Lanhu fidelity is required but the reference is missing, report the missing input instead of silently downgrading to text-based implementation.
  - Without a Lanhu reference: record the written requirements, applicable reference pages or screenshots, and existing UI constraints.
  - In both cases, include reproducible fixed data or preview states, visible requirements, and verifiable UI acceptance criteria. Preserve existing behavior; leave new business behavior to logic tickets.
- **Logic**: slice exactly like the base workflow in `SKILL.md` — tracer-bullet vertical slices of end-to-end observable behavior on top of the completed UI (wiring data, state, interactions, APIs, and tests together per user flow), prefactoring first, and expand–contract for wide refactors (such as shared hooks, contexts, or SDKs). State the observable behavior and agreed **testing seams** in each logic ticket.
- **Shared UI ownership**: identify shared UI components first and give each shared implementation one owner. Other UI tickets depend on that owner instead of concurrently changing the same component.

## Cross-phase blocking edges

- Logic tickets depend on their corresponding UI tickets plus any genuine logic prerequisites.
- UI tickets may depend on other UI tickets, but must be runnable without unfinished logic tickets.
- Resolve cross-phase dependencies by agreeing on a minimal preview contract or adjusting the breakdown with the user; never silently ignore a blocker.
- Check for dependency cycles.
- The user screenshot approval between UI and Logic is a workflow gate in `/implement-spec`, not a fictitious ticket dependency.

## Review and publishing additions

- When quizzing the user (Step 4 of `SKILL.md`), also show each ticket's `Type` (`UI` | `Logic`) and confirm UI/logic boundaries plus any missing design or preview decisions.
- When publishing to an issue tracker (Step 5 of `SKILL.md`), apply existing type labels alongside `ready-for-agent` when available.
- Keep each ticket independently demoable or verifiable within its own phase:
  - Lanhu-referenced UI tickets follow `lanhu-ui-implement` visual checks and budget-exhaustion delivery rules.
  - Non-Lanhu UI tickets validate against written requirements, existing UI, and project standards with local browser verification and screenshots (no Lanhu artboard diff required).
  - Final UI approval belongs to the user in both paths.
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

## UI evidence and preview (UI tickets only)

- 设计依据：<蓝湖还原 | 文字要求与现有 UI；引用已确认的要求及适用的参考页面或截图>
- 蓝湖引用与目标画板（蓝湖还原时必填）：<references>
- Page or component and variants: <targets>
- Fixed data or reproducible preview state: <contract>

## Testing seams (logic tickets only)

- <observable behavior and agreed seam>
```
