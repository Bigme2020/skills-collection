---
name: code-review
description: Review changes since a fixed point (commit, branch, tag, or merge-base) against repository standards and the originating spec. Use when the user wants to review a branch, a PR, work-in-progress changes, or asks to "review since X".
---

# Code review

Review changes from the baseline to the current working tree on two axes:

- **Standards**: does the change follow repo rules, and does it introduce design problems?
- **Spec**: does the code faithfully implement the originating issue / spec?

The primary agent prepares the evidence, asks the user for missing information, dispatches independent reviewers, and aggregates their reports. A change can pass either axis and fail the other, so report them separately.

## Process

### 1. Pin the fixed point

Use the user's fixed point (commit, branch, tag, etc.). For a request to review uncommitted changes alone, use `HEAD`. Otherwise ask if the fixed point is unspecified.

Resolve the baseline with `git merge-base <fixed-point> HEAD`. From the repository root, use `git diff <baseline>` for tracked changes and `git ls-files --others --exclude-standard` for new files. Review each listed file as an addition. The review is empty only when both outputs are empty.

Give each reviewer this same working tree, the diff command, the new-file list, and the commit list from `git log <baseline>..HEAD --oneline`.

### 2. Identify the spec source

Look for the originating spec, in this order:

1. Issue references in the commit messages (`#123`, `Closes #45`, GitLab `!67`, etc.). Fetch them using the issue tracker instructions provided for this repo. If no tracker instructions are available, tell the user to run `/setup-matt-pocock-skills` and continue looking for a local spec.
2. A path the user passed as an argument.
3. A spec file under `docs/`, `specs/`, or `.scratch/` matching the branch name or feature.
4. If nothing is found, ask the user for the spec source. If the user confirms there is no spec, omit the Spec review packet and record "no spec available" for aggregation.

### 3. Identify the standards sources

Find the repo's coding standards, including `CODING_STANDARDS.md` and `CONTRIBUTING.md` when present. Resolve the absolute path to [codebase-design](../codebase-design/SKILL.md) relative to this skill, not the repo under review.

### 4. Dispatch independent reviewers

Use the current harness's dispatch capabilities to start Standards and Spec together in parallel whenever possible. Use foreground dispatch when supported. Start each reviewer in a fresh context and give it a working directory and a self-contained review packet for its assigned axis.

Prefer the predefined `reviewer`. If none is available, select a model and reasoning effort appropriate for this review.

Each packet tells the reviewer to cover only its assigned axis, inspect the workspace evidence independently, and return a report directly. Reviewers must not invoke `code-review`, dispatch further agents, or aggregate findings.

Determine tool availability from the declarations and actual call results. If dispatch is unavailable or fails, report the specific missing capability or original error and the incomplete stage. An inline review by the primary agent does not count as independent. If concurrency capacity is insufficient, let an existing reviewer finish before dispatching the remaining reviewer in a fresh context.

#### Standards review packet

- Include the diff command, commit list, repo standards files, and absolute path to `codebase-design/SKILL.md`.
- **Read `codebase-design/SKILL.md` on every Standards review.** Apply its core checks to the diff and follow its triggers for any references needed. If the required file cannot be read, report design coverage as incomplete.
- Also check unclear names or domain types, duplicated logic, and abstractions for hypothetical needs. Repo rules take precedence; skip checks already enforced by tooling.
- Report only problems introduced or worsened by the diff. For each, cite the file or hunk and explain the concrete consequence. Label it a **standards violation** only if you can cite the repo rule; otherwise label it a **design suggestion**. Report each issue once. Under 400 words.

#### Spec review packet

- The diff command and commit list.
- The path or fetched contents of the spec.
- Report missing or partial requirements, changes outside the spec, and requirements that appear implemented incorrectly. Quote the spec line for each finding. Under 400 words.

If the user confirmed there is no spec in step 2, dispatch only Standards.

### 5. Aggregate

Wait for every required reviewer to finish or explicitly fail. Present each report verbatim or lightly edited under `## Standards` and `## Spec`. Mark missing or failed axes or checks as incomplete and give the reason. Mark Spec as skipped when the user confirmed there is no spec.

Keep findings in their original axes. End with the finding count and worst issue, if any, for each completed axis.
