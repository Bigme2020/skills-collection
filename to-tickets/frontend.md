# Frontend Mode

Extension to [`SKILL.md`](SKILL.md) for frontend work with UI changes. Use it when called in **frontend mode** (including from `/ship-frontend`) or when the spec includes UI pages, routes, or components that require visual review before logic implementation. Work without UI changes needs only logic tickets and follows the base workflow directly.

## UI and Logic split

Split the work into **UI tickets** and **Logic tickets** so UI completes and receives user approval before logic begins:

- **UI**: one page, route, or component and its related variants. Record the confirmed design basis:
  - Record the source for each target (Lanhu artboard, Figma node, screenshot/wireframe or written requirements alone), its state, applicable links or images and existing UI constraints. Flag any missing required reference. For text alone, record the chosen direction or leave the decision open for `ui-implement`.
  - For every source, include reproducible fixed data or preview states, visible requirements, and verifiable UI acceptance criteria. Preserve existing behavior; leave new business behavior to logic tickets.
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
  - All browser UI tickets follow `ui-implement` for source selection, visual checks, independent review and delivery. Require fidelity comparisons only where supported by the reference.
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

- 设计依据：<蓝湖 | Figma | 截图或原型图 | 无视觉参考>
- 目标与状态：<画板、节点、图片及对应链接，或文字要求和已选或待确认的设计方向>
- Page or component and variants: <targets>
- Fixed data or reproducible preview state: <contract>

## Testing seams (logic tickets only)

- <observable behavior and agreed seam>
```
