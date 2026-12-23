# Generic UI evidence tools

Read for batch captures, resource readiness, scrolling, or geometry checks. The mechanism is generic; tasks supply business contracts. It embeds no domain, route, design width, component selector, equal-height requirement, or acceptance threshold.

## Entry point

Start the browser with `playwright-cli` from the same working directory as the capture command. With `contextOptions`, the runner creates a fresh browser context for each selected scene using the device, viewport, and initial storage declared by the plan. Initialize authentication or fixtures in the scene's hooks. Consecutive `steps` share one page and its state until the scene ends and the context closes.

A full run from an existing page remains available for plain JSON plans without `contextOptions`. Verify the existing session's device conditions before running this mode. The tool changes viewport and navigates or reloads. Confirm availability with `command -v playwright-cli` and `--version`. Follow project dependency-installation authorization without automatically downloading tools.

Prefer one plan for known capture points in a device session. Use `steps` for consecutive states sharing setup. Collect readiness, resource checks, measurements, and screenshots together at each point. Keep actions that depend on visual findings for the next decision.

Run from the tested repository with Node 18+:

```bash
node <skill-dir>/scripts/ui-evidence.mjs <plan.json> <session-name> <output-dir>
```

Use a fresh output directory outside the repository or in an ignored location per batch. If the requested directory already contains capture evidence, the CLI creates a `batch-*` subdirectory and reports its manifest path. Keep each retained screenshot with its original manifest and logs. The CLI neither overrides the task budget nor changes business sources. It supports `--help`.

### Trial, full run, and supplement

Use the same plan and optional hooks for all three. Set `contextOptions` to the Playwright browser context options for the target device, for example `{"viewport":{"width":375,"height":768}}`. For mobile emulation, include the verified device options such as `isMobile`, `hasTouch`, `deviceScaleFactor`, and `userAgent`. Use an explicit `url` for the first point of each scene, either directly or through `defaults`. A relative URL requires `contextOptions.baseURL`.

Pass `--scene <id>` once per selected `targets[].id`. The CLI checks the entire plan and the selection before connecting to the browser. It executes selected scenes in plan order with every step, including preceding steps that establish page state. Scene selection and CLI hooks require `contextOptions`.

The [runnable example](../examples/capture/) opens a synthetic fixture and captures an initial page, a dialog in the same page, and a separate short-screen dark scene. Copy `plan.json` and `hooks.js` to a temporary directory and run from that directory with an existing dedicated session:

```bash
node <skill-dir>/scripts/ui-evidence.mjs --inspect plan.json --scene light
node <skill-dir>/scripts/ui-evidence.mjs plan.json <session-name> ./trial --scene light --hooks hooks.js
node <skill-dir>/scripts/ui-evidence.mjs plan.json <session-name> ./full --hooks hooks.js
node <skill-dir>/scripts/ui-evidence.mjs plan.json <session-name> ./supplement --scene short-dark --hooks hooks.js
```

If the trial is already valid, capture only the remaining scenes and reference both manifests in the same checkpoint. Apply the main skill's evidence-validity rules before reusing results. A successful subset accounts for its completed points only. Check full contract coverage across the retained batches before delivery.

By default, source identity includes Git HEAD, tracked diffs, and untracked content. For established rendering scope, top-level `sourceFiles` lists individual verified files: page dependencies, relevant configuration, lockfiles, and rendering-relevant ignored inputs. Resolve paths from the tested repository and expand known directories to their actual files when constructing this list; the tool neither expands directory/glob entries nor discovers dependencies. The containing project may have no Git repository or commits. Keep default Git identity when scope is uncertain. Selected file changes during capture cause failure.

**Local file identity does not prove the running service uses those sources.** Reuse available service startup directory, build/deployment revision, and actually loaded resource provenance. Associate manifests with that evidence once in the shared checkpoint; inspect real responses or source maps when necessary instead of reproving unchanged inputs. A working directory or screenshot hash alone is insufficient. Keep `servedRevision: unverified` unchanged and reference the separately verified service evidence.

## Task configuration

This synthetic example is not a default acceptance requirement. Include only relationships established by the current contract:

```json
{
  "timeoutMs": 10000,
  "expected": { "touch": true, "dpr": 2, "zoom": 1 },
  "targets": [
    {
      "id": "mixed-layout",
      "url": "https://example.test/preview?state=mixed",
      "viewport": { "width": 360, "height": 760 },
      "ready": "[data-page-ready]",
      "resourceRoot": "main, footer",
      "measurements": { "items": "[data-card]", "footer": "footer" },
      "checks": [
        {
          "type": "equal",
          "selector": "[data-card]",
          "metric": "height",
          "tolerance": 0.5
        },
        {
          "type": "equal",
          "selector": "[data-card]",
          "metric": "y",
          "tolerance": 0.5
        }
      ],
      "screenshot": { "fullPage": false }
    }
  ]
}
```

- Put shared `ready/resourceRoot/measurements/checks/screenshot` in `defaults`; targets specify differences. Scalars and `checks` arrays replace whole values. Merge `measurements/screenshot` by field without implicit assertion concatenation. `expected/timeoutMs` remain at plan level.
- Execute `targets` in order. Put diagnostic mixed states first where useful while covering every contract target. Each `id` is unique and contains only letters, digits, `_`, and `-`.
- Each target requires a visible `ready` locator and a CSS `resourceRoot`. Plans using the existing page can omit `url` to reload the current page. Use a hook for clicks, input, or extra readiness conditions.
- `expected` checks DPR, zoom, and touch capability. Touch points, user agent, and screen width are measured signals, **not independent proof of mobile mode**. Record context creation parameters in the capture contract. If selected artboards require different device contexts, use the corresponding `playwright-cli` sessions/plans while referencing one shared page checkpoint and budget. A viewport change alone does not switch device mode.
- `resourceRoot` limits image checks to matching roots, descendants, and pseudo-element CSS backgrounds. Wait for fonts, `img`, and background image decoding; record failed resources with a bounded timeout, not whole-page network idle. Decoding checks current resources only; page adaptation must verify that intended assets survive the actual rendering path, treating unintended fallbacks as failures. Adapt SVG `<image>`, canvas, video, JS animations, and special component states at page level without claiming full coverage.
- For system appearance comparisons use separate scenes with `colorScheme` set to `light` or `dark` on each target. In a dedicated session the runner applies it before navigation, verifies `actual.colorScheme` per point and restores the initial effective appearance after the batch. Each point must match the scene's effective `colorScheme` and `viewport` or, if omitted, the corresponding explicit `contextOptions` values. Leave both levels unset for hook-controlled settings. A native viewport (`null`) and `no-preference` do not impose fixed dimensions or appearance. Use separate sessions for different device modes.
- `viewport` applies before navigation and is checked at each capture point. Viewport overrides require a fixed baseline viewport. The runner uses that baseline for scenes without an override and restores it after the batch.
- `measurements` returns all element bounds for each selector. Preserve diagnostic screenshots when assertions fail; unready resources/devices produce no comparable screenshot. `ok` means configured mechanical checks passed, not visual acceptance.
- `checks`: `equal` requires at least two matching elements with equal boundary values; `size` checks every matching value against `value`; `inside` checks every match against a unique `container`. `metric` is `x/y/right/bottom/width/height`. Zero matches cannot pass. `tolerance` is CSS px, default 0.5, for layout rounding only, not visual similarity.
- `screenshot.fullPage` covers the document, not expanded nested scrollers. `screenshot.selector` captures an element only after it fully enters the viewport; otherwise the tool fails to avoid automatic scrolling invalidating recorded geometry. Prefer viewport captures and explicit scroll positions for relationship/scroll checks. The CLI fills screenshot paths automatically; function calls require an absolute `path`.

### Configuration preflight

Verify unfamiliar device names and options against installed tooling before launch. When adapting shared fields, overrides, or `steps`, inspect the effective configuration first:

```bash
node <skill-dir>/scripts/ui-evidence.mjs --inspect <plan.json>
```

Preflight does not connect to a browser, navigate, load hooks, create output directories, or require an unassigned `screenshot.path`. Use `--scene` to check a selection. The function entry is `await inspectPlan(plan, scenes?)` from `capture-ui.mjs`. Output expands all final capture points, marks `reuse`, and reports planned and selected scope. Compare with original configuration to establish provenance. This does not validate DOM matches, resources, or visual appearance.

A task may provide independently established top-level `coverage`, indexed by **final capture-point ID**:

```json
{
  "coverage": {
    "single-start": {
      "boundaryProbe": false,
      "measurements": { "footer": "footer" }
    },
    "single-end": { "boundaryProbe": false }
  }
}
```

When enabled, IDs must match exactly. Each declared field is compared as a complete value, ignoring nested object key order but preserving array order. Undeclared fields imply no business rules; an extra key inside a declared `measurements` value still fails. Derive expectations independently from the task contract or trusted prior inputs, not from the plan being tested. `boundaryProbe` is only a task-adaptation example with no built-in business meaning. Existing plans need no migration.

The ordinary CLI and `captureUI` also check coverage before the first browser access; invalid configuration fails without waiting for batch captures. For a new or uncertain multi-scene setup, use the first representative scene as part of the baseline. Include enough points to exercise differing overrides. Verify the actual route, device, selectors, assets, and output before repeating that setup across remaining scenes. Reuse valid captures with their original manifests and run only uncovered scenes. For a single scene or established setup, capture directly. Diagnose definite setup failures promptly while preserving readiness waits for resources still loading.

### Consecutive evidence in one scene

Use `steps` to reuse navigation for the first viewport, horizontal-scroll end, or post-action state sharing one URL, device, and data preparation. Every capture point independently checks resources, measurements, assertions, and screenshots. Result IDs are `scene-id-step-id`. Ordinary targets retain per-target navigation, with no migration required.

```json
{
  "defaults": { "ready": "main", "resourceRoot": "main, footer" },
  "targets": [
    {
      "id": "mixed-small",
      "url": "https://example.test/preview?state=mixed",
      "viewport": { "width": 360, "height": 760 },
      "steps": [
        { "id": "start" },
        {
          "id": "end",
          "scroll": {
            "selector": ".scroller",
            "axis": "x",
            "to": "end",
            "requireOverflow": true
          }
        }
      ]
    }
  ]
}
```

The CLI creates each step's screenshot path; function callers fill each `screenshot.path`. Later steps cannot reset URL/viewport; use another scene for those changes. Later capture points inherit actual preceding page state, including scroll, and **do not automatically reset scroll or selection**. Use the existing `prepare` callback for restoration/clicks without adding an action DSL. A failed point blocks following reuse points; independent scenes may continue. Shared configuration is not shared acceptance: resources and device signals are checked per point, not cached across navigation.

### Scrolling

Declare on the target:

```json
{
  "scroll": {
    "selector": ".scroller",
    "axis": "x",
    "to": "end",
    "requireOverflow": true
  },
  "checks": [
    {
      "type": "inside",
      "selector": ".item:last-child",
      "container": ".scroller"
    }
  ]
}
```

Scrolling happens before resource checks. Each target tests one explicit position; use separate scenes for start/end or different axes. No overflow returns `not_applicable`, failing only with `requireOverflow: true`. Short-viewport pressure scenarios come from the contract; the tool does not shrink the viewport to make tests pass.

**Programmatic scroll positioning proves reachability, not real touch/wheel gestures or absence of horizontal/vertical interference.** Verify applicability for RTL, scroll-snap, virtual lists, infinite loading, and other special scrolling, adapting at page level when needed. The tool neither simulates safe areas, clicks retry, nor infers default business selection.

## Business hooks and function entry

Supply `--hooks <file.js>` when a plan needs business setup or interactions. The file contains a JavaScript factory expression such as `() => ({ setup, beforeNavigate, prepare })`. Put hook definitions, helpers, and mutable fixture state inside the factory, which runs once per scene in Playwright's `run-code` environment. The CLI records the hook file hash in the manifest.

| Hook | When it runs |
| --- | --- |
| `setup(page, batch)` | Once per scene, before navigation. Use `batch.route(pattern, handler)` for request mocks used by its steps. |
| `beforeNavigate(page, point, batch)` | Once per selected scene, after environment settings and before navigation or reload. Set fixture state here to control the first request. |
| `prepare(page, point, batch)` | At every capture point, after navigation or reuse and before the readiness checks. Use `point.sceneId`, `point.id`, and `point.reuse` to distinguish scene and step. |

`batch.route` registers a page-level route, removes that handler after the scene, and waits for its in-flight requests to finish. Give asynchronous handlers bounded waits. `batch.onCleanup(fn)` registers restoration for changes outside the isolated context. Cleanup runs in reverse registration order, including after a setup failure. Route and cleanup failures are recorded with the scene ID and fail the batch while independent scenes continue.

Project tests can call the same function directly:

```js
import { captureUI } from "<skill-dir>/scripts/capture-ui.mjs";

const result = await captureUI(page, plan, { scenes: ['light'], setup, beforeNavigate, prepare });
```

Pass `createHooks` instead of separate hook functions when tests need fresh callback state per scene. The third argument also accepts the legacy `prepare(page, point)` function. When a plan uses the caller's existing page, the caller owns its browser state. Direct callers provide `screenshot.path` for each point.

## Evidence and delivery

The CLI generates `manifest.json`, screenshots, and raw stdout/stderr for each batch. The manifest records planned and selected `scope`, the original plan and hook hashes in `inputs`, source identity, and per-point results with scene IDs. CLI stdout summarizes completed points, failures by phase, and timings. Setup and batch cleanup failures appear in `batchFailures`. A failed point blocks only later points that reuse its page state. Local source fields are `source`, `sourceAfter`, and `sourceUnchanged`; service status is separate in `servedRevision`. Associate actual fields with existing service evidence instead of inventing another source structure.

Use the stable summary/comparison entry for existing manifests:

```bash
node <skill-dir>/scripts/evidence-summary.mjs <manifest.json>
node <skill-dir>/scripts/evidence-summary.mjs <before.json> <after.json>
```

Comparison requires matching target IDs and measurement selectors in standard manifests, reporting coverage gaps and geometry differences mechanically. Adapt differing scenario names to a common task identity before comparing. This does not replace image review, business checks, or protocol-specific comparisons. Ordinary tasks need no new generic result summarizer or geometry comparator.

The manifest records actual browser/viewport, fonts/resources, geometry/assertions, scroll method, source identity, PNG dimensions, and SHA-256, and is written atomically. A main-document HTTP 4xx/5xx response fails at `navigation`, before readiness checks. The CLI compares the SHA-256 of the bytes returned by Playwright with the saved PNG before recording its identity. A missing or incomplete PNG, missing digest, or mismatch fails at `artifact`. The manifest retains other valid screenshots and logs. Any failed target or changed source causes a nonzero exit. Configuration errors can prevent the batch from starting.

The tool does not judge design equivalence, crop mapping, or business correctness, and never sets `visualVerdict: passed`. Model review of valid images establishes visual conclusions. The shared checkpoint records contracts, budget, observations, and limitations while referencing manifests instead of duplicating measurements. Delivery format is defined only by the main skill's Handoff.

### Whole and regional sheets

With Python 3 and Pillow already available, use `python3 <skill-dir>/scripts/review_sheets.py <sheets.json> <new-output-dir>` for multiple aligned columns or crops. Paths are relative to the JSON file. Example for a 2× design with 40 CSS px of excluded top chrome and 360×720 renders:

```json
{
  "designWidth": 360, "designBox": [0, 40, 360, 760],
  "regions": [[0, 0, 360, 240], [0, 210, 360, 720]],
  "targets": [{"id":"main", "design":"design.png", "renders":["light.png", "dark.png"]}]
}
```

For targets without a visual reference, omit `design` and supply one or more `renders`. Design scaling and cropping apply only to an original image. Use only verified mappings. Optional `designWidth` scales the design uniformly before `designBox` crops it. Regions use aligned `[left, top, right, bottom]` coordinates. Override any mapping per target. Renders stay at native size. `.0.png` shows the whole view, numbered crops keep all columns in input order. `index.json` binds inputs by hash. Compare against capture evidence and inspect the images. Appearance and coverage remain reviewer judgments.

## Self-tests

Run in a project with `@playwright/test` already installed, without installing extra dependencies:

```bash
node --test <skill-dir>/scripts/*.test.mjs
```

Tests use independent local synthetic pages and isolated browser contexts. They default to the installed Chrome channel. Set `CAPTURE_TEST_CHROMIUM` to an existing Chromium executable path where needed.
