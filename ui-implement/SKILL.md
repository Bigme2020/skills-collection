---
name: ui-implement
description: Implement browser pages, components and variants from Lanhu, Figma, screenshots, wireframes or written requirements alone. Includes whole-page and regional visual acceptance. Exclude PRD analysis, generic browser checks and native UI without a browser preview.
---

# UI Implement

`page contract -> current design evidence -> implement -> visual self-review and repair -> independent UI review -> deliver`

One invocation covers one page, route, or component and its selected variants. Throughout this workflow, an artboard means one target view or state, including targets without a design image. Keep direct design evidence, implementation, and visual self-review in the implementing agent's context. The operator authorizes one independent `ui-review` covering implementation and visual acceptance, including necessary fix reviews, for this workflow. Each artboard has its own capture contract and verdict; all follow the repair and acceptance rules in [visual-diff.md](references/visual-diff.md).

## Operating rules

- Use current source materials, checkout, live page, and task evidence, not historical implementations/images, acceptance claims, memory, Git history, or other branches. Resume only a user-identified checkpoint under the visual reference's rules.
- Read required instructions/references completely; inspect relevant source units and documented tool interfaces. Current project rules/configuration define constraints without an adapter or command cache. Inspect internals only for failure, ambiguity, or necessary adaptation.
- Preserve complete original evidence or its accessible source and call association. Read truncations from the same call, loading needed portions rather than repeating requests. Missing complete evidence is a blocker; a model summary cannot replace it.
- Combine related reads and independent read-only checks on stable inputs. Batch predictable browser actions in execution order, keeping shared browser operations serial. Check each result inside the batch and stop dependent work on failure. Return to the model for decisions that depend on observations, diagnosis, or visual judgment. Concurrency does not authorize subagents.
- Stop after two consecutive unchanged-condition tool failures. Retry only with a concrete correction or verified condition change; otherwise preserve/report the blocker.

## 1. Draft the page contract

Before inspecting or editing implementation, read every applicable repository instruction, including root and target-scoped `AGENTS.md` or `CLAUDE.md`. Stop if a required file is unavailable.

Read [page-contract.md](references/page-contract.md) and draft its region-level contracts. Record project requirements as editing prerequisites, capture conditions, or delivery gates, satisfying each at its required boundary. Use existing state/device mechanisms, not new routes per artboard.

**Complete when:** entry, selected variants/devices, project dependencies, known conditions, and pending design fields are recorded.

## 2. Resolve current design evidence

Read only the guides for the sources that apply to each target. If required material is missing or inaccessible, request it and block affected work. Switch sources only with authorization.

- [Lanhu](references/design-sources/lanhu.md) for Lanhu artboards.
- [Figma](references/design-sources/figma.md) for Figma frames or nodes.
- [Screenshot](references/design-sources/screenshot.md) for supplied images, prototypes or wireframes.
- [No visual reference](references/design-sources/no-reference.md) for written requirements alone, including a delegated design choice.

### Check MCP access before reading designs

For Lanhu and Figma only, check each required provider once per live connection. Discover its tools in the current session and verify the server responds with the required tools listed in its guide. A saved configuration or cached tool list alone cannot confirm connectivity. Skip this check for screenshots and written requirements.

If unavailable, immediately report the affected provider, observed failure and connection steps to the user. When delegated, send the guidance through the parent only. For an unconfigured server, prompt installation or setup. For a configured server, identify connection, missing tool or authentication issues from the evidence. Request file access separately if the server works but denies the target. Pause affected reads and implementation until the check passes again. Keep the selected source unless the user approves a change.

### Resolve evidence

Record each source, target state, supported visual claims, assets, assumptions and unresolved inputs in the page contract. For mixed sources, identify which governs each region or property. User and project constraints set scope. Use the original visual reference for composition where available and translate generated examples into project conventions.

Resolve conflicts against artboard, units, crop, viewport, fonts/assets, data/scroll, device, and chrome. Apply the page reference's relationship, exclusion, and safe-area rules. Adopt supported judgments directly: a mobile design needs mobile verification, not unrequested desktop scope. Only unresolved material ambiguity warrants one consolidated question with recommendation and basis; user silence alone does not. Record the evidence or decision.

**Complete when:** every artboard's quality contract and implementation-driving design choices are resolved and sourced, including typography, reusable visual values, and asset composition; needed assets are available, authorized as excluded, or reported blocked.

## 3. Implement and verify

Meet editing prerequisites first. Follow user/project asset storage, upload, and image-component conventions; use accessible, deliverable resources that remain available after temporary design links expire. Make the smallest project-native implementation covering required elements, behavior, and selected variants.

Treat the **visible composite** as the contract, decomposition as a choice. Use the simplest combination of artwork, crop, opacity, and drawing order reproducing it against neighbors; keep shared coordinates, clipping/occlusion, and scrolling coherent, splitting only for differing behavior. Preserve matching appearance across sizes/states and each repeated item's distinct artwork, badges, and overlays. As you implement each component, verify defaults, prop/style precedence, and crop/container behavior. Address risks where they arise, including dynamic text embedded in artwork, overlay hit areas and event propagation, fixed controls on short or narrow screens, state transitions, and fallbacks for supported browsers. Fold these into existing implementation and checks. Derive heights/aspect ratios from design and project semantics, not page height, bottom-operation spacing, or a universal equal-height policy.

Within each implementation/repair batch, read complete changed units and relevant shared rules/callers; edit with unique context, finish formatting/autofixes, then audit resulting units and actual diffs, including untracked files. Cover selector matches, flow/positioning, dimensions/relationships, decorative ownership, unintended deletion/duplication, project constraints, scope, isolation, and behavior. Expand uncertain impact; carry valid unchanged-unit audits forward. This does not replace visual review or grant repairs.

### Check selection and reuse

Before implementation, record the source baseline for implementation review and choose checks for required delivery claims and real change risk; index commands, scope, triggers, sufficient evidence, inputs, results, and raw outputs/exits in the existing checkpoint. Verify entry points, arguments, extensions, configuration, and global declarations from project scripts/public help. Resolve blockers as found; run independent checks on stable inputs. Follow project dependency/tool authorization; unsupported optional metrics are limits, not extra gates.

**Validity:** evidence is reusable only while its relevant sources, configuration, dependencies, environment, fixtures, and runtime state remain established and unchanged. Recheck affected/uncertain claims; retain unaffected results with original provenance. Decide per dependency, not per task: CSS edits do not invalidate unrelated TS/business checks; TS/TSX edits require affected static checks and related tests. Delivery text alone does not invalidate rendering. Close sufficiently evidenced claims instead of repeating them at handoff.

- Retain all mandatory checks; otherwise test the narrowest actual impact. Unchanged imports are not changed test entries; verify declarative routing and investigate uncertain effects.
- Static fidelity uses screenshots/model review/pressure checks, not new snapshots, pixel/style/DOM assertions, or invented data variants for fixed mocks. Changed logic still requires business-behavior, compatibility, and regression tests; explicit test requirements prevail.
- Preserve raw commands/outputs/exits and inputs, loading conclusions/relevant failures only. Targeted success is not a full-repository pass. Report a baseline failure as unrelated only with current-checkout proof it predates the change and cannot affect the target. Introduced, target-affecting, or unresolved failures block; neither relabel failing commands nor modify unrelated code.

**Complete when:** all variants implement required content/state and preserved behavior with stable assets, and applicable checks pass except separately evidenced unrelated baseline failures.

## 4. Self-review and repair visuals

Use a real target-device context through `playwright-cli`. Read [visual-diff.md](references/visual-diff.md) before the first capture and follow its baseline (including applicable pressure conditions), repair, final-coverage, and blocked/completion rules. It owns batch counting, checkpointing, restoration, and sealing.

For batch capture, readiness, scrolling, geometry, or source binding, read and reuse [capture-tool.md](references/capture-tool.md). Use shared defaults and same-scene steps where appropriate. Tasks supply business selectors/state; the tools do not decide visual acceptance. If unsuitable, record the specific gap and add only missing adaptation, not another generic runner/comparator.

Complete whole-page and regional comparison, diagnose and repair differences, and prepare version-matched evidence for independent review. Keep final sealing for Step 5.

**Complete when:** every target has the visual reference's required coverage and valid evidence, and self-review meets its acceptance criteria.

## 5. Obtain independent UI acceptance

Start `ui-review` with one fresh independent reviewer for both implementation and visual acceptance. Supply the scope and pointers to the baseline and current source, originals and assets where applicable, agreed design direction, resolved contracts/exclusions, project requirements, matching whole-page/regional captures, and check evidence. Keep prior verdicts and repair rankings out of the initial review.

The reviewer returns separate implementation and visual conclusions. Validate findings against design and project evidence, fix confirmed issues in the implementing agent, and rerun affected checks and captures under the same repair rules and any configured limit.

Start each fix review with a fresh independent `ui-review` session. In the prompt, summarize prior findings and fixes from the existing checkpoint (open, awaiting verification, or independently verified). Include the diff since the last reviewed snapshot, including uncommitted changes, and point to affected relationships, updated evidence, requirements, and any applicable originals. Keep the full baseline and evidence accessible. Ask the reviewer to verify fixes and check for regressions independently, expanding scope wherever impact is uncertain. Reuse valid unaffected evidence.

Record reviewed source, scope, both conclusions, and limitations in the existing checkpoint. Confirm the delivered version matches the reviewed evidence, then seal through the visual reference's finalization steps.

**Complete when:** independent implementation and visual review cover the delivered source and actionable findings are resolved or explicitly accepted. Unavailable independent review remains incomplete.

## Handoff

Reference the agreed criteria, any applicable version-matched originals, manifests, and checkpoint indexes; add missing facts to their owning record, not parallel reports.

Write one short delivery with a compact per-target entry/state/verdict/screenshot/differences table; working-tree or commit identity/scope; check/review evidence; repair progress, any configured limits, pending decisions, and cleanup/retention. Retain commit delivery under user/project requirements, including only task changes.

After sealing and this conclusion, immediately submit the complete protocol-required terminal result, including failures/evidence/limits. Reuse content when both saving and submission are required; submit directly when runtime persists it. A saved file is not terminal submission. Execution completion, visual correctness, and user approval are separate.
