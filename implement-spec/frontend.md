# Frontend Mode

Extension to [`SKILL.md`](SKILL.md) for frontend specs with UI and Logic tickets (including when invoked by `/ship-frontend`). Use it whenever invoked in **frontend mode** or when the ticket set contains `Type: UI` tickets.

## Two-phase execution & visual approval rules

- **Phase dispatch**: Dispatch the frontier within the current phase — `UI` tickets to `ui-implementer`, `Logic` tickets to `implementer`.
- **Completion bar**: Development completion also requires recorded user approval of the UI screenshot presentation (when UI tickets exist).
- **Post-development boundary**: Real-backend integration testing and physical-device validation follow development delivery. Fixtures establish frontend behavior, not real-backend or device verification; missing API contracts or unclear business semantics remain development blockers.
- **Re-approval boundary**: After initial UI approval, specified business states and accepted differences do not require repeated approval. Seek renewed visual approval only for out-of-spec design changes or at the user's request. Actual regressions and missing required validation still need resolution.

## Step overrides (apply on top of `SKILL.md`)

- **Step 1 (Read & validate graph):** Also identify `UI`/`Logic` types, design targets, and preview contracts. Resolve ambiguous classification, cycles, or UI tickets blocked by unfinished logic before implementation.
- **Step 2 (Setup):** Confirm both `ui-implementer` and `implementer` agent types are available.
- **Replace Steps 3–4 with two-phase delivery:**
  1. **UI phase dispatch:** Dispatch ready UI tickets to **`ui-implementer` subagents**, each on its own branch and worktree based on the current integration branch. Provide the ticket, spec, design pointers, scope, acceptance criteria, and evidence location. Isolate preview ports, browser sessions, and screenshots. Each agent preserves user changes, commits its work, merges the integration tip before reporting completion, and returns its evidence. After saving final screenshots, source commits, and reproduction steps, close the ticket's browser session and stop its preview service. Report their status with the evidence. If the user requests interactive review, keep only the resources needed for those pages and close them when that review ends.
  2. **UI phase merge:** Use the merger subagent to integrate completed UI branches one at a time. Check the integrated result and dispatch newly unblocked UI tickets until all UI work is merged.
  3. **Screenshot presentation:** Once all UI work is merged, present the implementers' final screenshots, checkpoints, and reports by ticket/page/variant, with source commits, reproducible states, check results, remaining differences, and the integration branch/commit. Check each ticket's reported preview status before presenting the screenshots. Close any verified ticket-owned resources still running beyond the user's interactive review needs. Reuse these artifacts directly rather than recapturing or launching another visual-check pass for presentation. Preserve intentional preview fixtures until logic replacement; remove validation-only injections and mocks.
  4. **Human approval gate:** **Wait for explicit user approval of the screenshot presentation before starting logic.** Keep UI tickets pending and the PR in draft. If changes are requested, return affected targets to `ui-implementer` and present updated evidence for approval. Skip this gate when there are no UI tickets.
  5. **Logic phase dispatch & merge:** Record the approved commit and evidence links; resolve UI tickets or record acceptance if closure waits for the PR. Dispatch ready Logic tickets to **`implementer` subagents** using the same branch/worktree isolation and completion requirements, returning validation evidence. Integrate serially through the merger subagent and advance the frontier without reimplementing completed UI.
- **Step 5 (Full `code-review`):** Focus on logic and integration correctness alongside `codebase-design` in the Standards review packet. Dispatch logic fixes to `implementer` and UI fixes to `ui-implementer`, with exclusive ownership and serialized integration. Recheck affected pages/variants on the updated code after logic or shared-code changes. Start previews on demand and close the task-owned browser sessions after saving the results. Report visual conclusions separately from project checks.
- **Steps 6–8 (Acceptance, merge-back, cleanup):** Follow `SKILL.md` directly.
