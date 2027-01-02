# Java Developer Workflow

End-to-end workflow for Java/Spring Boot projects using the dev-toolkit plugin stack.

---

## Plugins Required

| Plugin | Purpose |
|--------|---------|
| [`project-setup`](../../plugins/project-setup/) | Codebase mapping, CLAUDE.md initialization, conventional commits |
| [`java-code-standards`](../../plugins/java-code-standards/) | Per-change design check, ICP enforcement, coupling analysis, JaCoCo coverage generation |
| [`intent-ops`](../../plugins/intent-ops/) | Spec → Plan → Execute → Ship pipeline |

---

## Phase 0 — Project Setup *(one-time per project)*

### Step 1: Add the marketplace and install plugins

Add the marketplace once (skip if already done):

```
/plugin marketplace add https://github.com/osamucamarques/dev-toolkit.git
```

If already added, update to get the latest plugins:

```
/plugin marketplace update dev-toolkit
```

Then install the plugins into the current project:

```
/plugin install project-setup@dev-toolkit
/plugin install java-code-standards@dev-toolkit
/plugin install intent-ops@dev-toolkit
```

### Step 2: Initialize CLAUDE.md

```
/claude-init
```

Creates (or syncs) a compact `CLAUDE.md` (under 6000 characters) with the Document Map, change and evidence discipline, and security rules, and installs the `java-code-standards` rule into `.claude/rules/code-standard.md`, which loads only when Claude works with Java files.

### Step 3: Map the codebase

**Brownfield project** (existing codebase):

```
/project-setup:codebase-mapping
```

This produces 7 Markdown files in `docs/codebase/` — stack, architecture, conventions, structure, testing, integrations, and concerns. Claude reads these on-demand instead of re-exploring the whole project each session.

**Greenfield project** (starting from scratch):

Scaffold the project first (Spring Initializr, `./gradlew init`, etc.), then run:

```
/project-setup:codebase-mapping
```

Run it again after any major structural change (new module, architecture shift).

### Step 4: Restart Claude Code

After `/claude-init` completes, restart the session. The new `CLAUDE.md`, rules, and skills become active. You only need to do this once per setup or after adding new plugins.

---

## Phase 1 — Implementing a User Story *(repeat per story)*

> **Invoke `intent-ops` skills by slash command or in plain words.** The skills are model-invocable: "spec this out", "write the plan", "execute the plan" trigger them, and each skill chains to the next with the Skill tool once you approve the handoff. Every approval gate stays — spec, plan, workspace isolation, executor choice, and integration option are always yours. Pass the Jira key or a plain description as arguments when using the command.

### Step 1: Write the Spec

Run `spec-writer`, passing a Jira ticket key or URL — or just a plain description. Jira is optional:

```
/intent-ops:spec-writer PROJ-1234
```
```
/intent-ops:spec-writer the new tenant self-signup flow, before we code
```

`intent-ops:spec-writer` takes over:
- Checks for an existing spec — if one is found, offers to **revise**, **rewrite**, or **view** it
- If a Jira key was given, fetches the ticket, linked issues, and 90 days of org history from Atlassian; otherwise works from your description plus a codebase scan
- Bootstraps a ubiquitous language glossary from the available sources (ticket if any, conversation, and codebase)
- Runs a Socratic DDD interview (one question at a time) until ≥ 95% confidence
- Maps bounded contexts and classifies relationships (U/D, ACL, OHS, Shared Kernel)
- Presents 2–3 design approaches before writing anything
- Produces a `SPEC.md` with EARS/GEARS requirements and acceptance criteria
- **Hard-gate:** no code until you explicitly approve the spec

Approve, request changes, or ask for further decomposition. Once approved, the spec is saved to `docs/specs/` and optionally synced to Confluence.

> **Already wrote the code first?** Use `retro-spec` instead (the Jira key is optional here too):
> ```
> /intent-ops:retro-spec PROJ-1234
> ```
> `intent-ops:retro-spec` reads the implementation, validates intent through a focused interview, and produces a spec that documents what was built — Section 12 (Decisions and Deviations) records intentional deviations, Section 13 flags idempotency gaps and backward compat risks.

### Step 2: Write the Plan

After spec approval, run `plan-writer` with the saved spec path:

```
/intent-ops:plan-writer docs/specs/PROJ-1234-tenant-self-signup.md
```

`intent-ops:plan-writer` takes over:
- **Phase 0.7:** reads the codebase before asking any questions — identifies relevant files, answers architecture questions from code, only asks the user what the code cannot answer
- Runs an architecture interview (one question at a time) for anything the codebase didn't resolve
- Proposes the file structure (every file mapped to a single responsibility)
- Settles the architecture decisions (invariant ownership, dependency direction, contract shapes, failure boundaries) before decomposing into tasks
- Produces a `PLAN.md` decomposed into vertical slices — each proven by an end-to-end Definition of Done test — of behavior-sized test-first tasks, each with an intent, a test-first tier, exact file paths, fixed contracts, the acceptance criteria it covers, and expected test output
- **Hard-gate:** no execution until you explicitly approve the plan

Optionally, Claude will offer to create the plan tasks as Jira subtasks.

### Step 3: Execute

After plan approval, choose your execution mode:

**Single loop (recommended):**

```
/intent-ops:plan-executor
```

`intent-ops:plan-executor` runs the whole plan in the current session, slice by slice, so the decisions, failed attempts, and conventions found along the way stay in one window:
1. Per task: write the test → verify RED (right reason) → implement → verify GREEN, at the step size set by the task's test-first tier; commit; tick the task in PLAN.md; update `HANDOFF.md`
2. Per slice: run the slice's **Definition of Done** end-to-end test and read the output before ticking the slice
3. After a compaction, resumes from `HANDOFF.md`, the PLAN.md checkboxes, and the commits — not from the summary
4. At the end, a **mandatory independent AC verifier** (fresh subagent, no session history) checks every spec acceptance criterion and returns the proof or the gap; gaps are fixed and re-verified (3-round cap)

**Subagent per slice:**

```
/intent-ops:task-runner
```

`intent-ops:task-runner` dispatches one fresh implementer subagent per slice (never per task), carrying the lessons recorded in `HANDOFF.md`, then runs spec compliance and code quality reviews on the slice before advancing. It ends with the same mandatory verifier. Use it when the main window is degrading or costly, or with a weaker model that needs a narrower scope — `plan-executor` can hand the remaining slices to it mid-execution.

The reviews and the final verification run in plugin agents (`spec-reviewer`, `retro-spec-reviewer`, `change-reviewer`, `spec-compliance-reviewer`, `ac-verifier`, `flow-auditor`), and so do the reading `plan-writer` needs (`codebase-researcher`, `impact-analyst`) and the release checks `branch-shipper` runs before it offers to merge or open a PR (`release-checker`). They have no `Edit` or `Write` tool. The implementer of a slice is the agent `slice-implementer`. All of them inherit the session model.

```
/intent-ops:run-slices docs/plans/<plan-file>.md
```

The `run-slices` workflow runs the same slice loop with the control flow in a script: implementer, a check that runs the Definition of Done, spec compliance review, code quality review, and at the end the verifier. It asks nothing while it runs. When a decision is yours (implementer blocked, 3 failed rounds on a slice, an acceptance criterion that cannot be verified) it stops and returns the reason, and a new run resumes from the PLAN.md checkboxes. After the verification a release check reports what can go wrong at release, without blocking, and the run writes a trace (rounds, criteria proven, and what the reviewers, the verifier and the implementer said) to `~/.claude/intent-ops/deliveries/`, outside the repository. After ten runs or more in a repository, `/intent-ops:analyze-traces` reads those traces and proposes changes to the project rules or the plugin for the failures that repeat; it edits nothing. Start it on the feature branch with a clean tree, and add the edit, test and `git` commands the agents need to your allow rules, or the run pauses on each permission prompt.

Java code quality is enforced on every slice via the `java-code-standards` code skills:
- `coding-guidelines` — simplicity, surgical changes, no speculation; design check: one home per rule, deep modules, reversibility, named refactorings; untouched smells are reported, not fixed
- `cognitive-driven-development` — ICP ≤ 7 per class; Abstraction Gate before any extraction
- `coupling-analysis` — strength × distance × volatility classification

### Step 4: Generate Coverage

After each slice (or at the end):

```
Complete coverage for the changes
```

`java-code-standards:coverage-driven-test-generation` reuses the JaCoCo XML report when no source changed since it was written (otherwise regenerates it), identifies missed branches and partially-covered lines, and generates JUnit 5 + Mockito tests using MC/DC with boundary values to close the gaps — real objects for application code, mocks only for infrastructure, stubs configured with the real arguments (no `any()`). No production code changes.

### Step 4b (optional): Review the Flow End to End

```
/intent-ops:flow-reviewer
```

`intent-ops:flow-reviewer` reviews the feature as one flow: a read-only review first, then you choose which findings to fix, then it fixes the root causes and shows the real test output.

### Step 5: Commit

```
/commit
```

Prompts for a Jira issue ID and generates a conventional commit message in the format `[PROJ-1234] feat(scope): description`. Commits automatically.

### Step 6: Ship the Branch

When all tasks are complete and tests are green:

```
/intent-ops:branch-shipper
```

`intent-ops:branch-shipper` takes over:
1. Runs the full test suite — stops if anything fails
2. Detects workspace state (normal repo, git worktree, detached HEAD)
3. Presents the integration menu:
   - **Merge locally** — pulls base branch, merges, runs tests, cleans up worktree
   - **Push + create PR** — pushes branch, opens a GitHub PR with summary and test plan
   - **Keep as-is** — preserves branch and worktree for later
   - **Discard** — deletes branch and worktree after typed confirmation

---

## Phase 2 — Ongoing Operations

### Addressing review feedback

When a PR receives comments or a subagent review returns issues:

```
/intent-ops:review-receiver
```

`intent-ops:review-receiver` reads all feedback before touching code, verifies each item against the actual codebase, applies YAGNI to suggestions that have no callers, and implements one item at a time with tests after each fix. No performative agreement — technical reasoning only.

### Updating documentation

```
Update the docs for the new TenantService
```

`project-setup:docs-writer` reads the source code, follows the project style guide, and produces or edits accurate Markdown. Verifies all links before finishing.

---

## Quick Reference

| What you want | What to say |
|---------------|------------|
| Map the codebase | `/project-setup:codebase-mapping` |
| Initialize CLAUDE.md | `/claude-init` |
| Write a spec (Jira key optional) | `/intent-ops:spec-writer PROJ-1234` |
| Write spec from existing code | `/intent-ops:retro-spec PROJ-1234` |
| Write the implementation plan | `/intent-ops:plan-writer <spec-path>` |
| Execute the plan (single loop, recommended) | `/intent-ops:plan-executor` |
| Execute with one subagent per slice | `/intent-ops:task-runner` |
| Review a flow end to end | `/intent-ops:flow-reviewer` |
| Generate test coverage | `Complete coverage for the changes` |
| Commit with Jira prefix | `/commit` |
| Ship / create PR | `/intent-ops:branch-shipper` |
| Address review comments | `/intent-ops:review-receiver` |
| Update documentation | `Update the docs for X` |

---

## Skill Interaction Map

```
Feature intent (plain description — or an optional Jira ticket)
    └── spec-writer ──────────────────────────────► SPEC.md
    │       └── (existing spec detected → revise/rewrite/view)
    │       └── (code already exists → retro-spec)
    │
    existing code
    └── retro-spec ───────────────────────────────► SPEC.md + alignment gaps
    │
    SPEC.md
    └── plan-writer ──────────────────────────────► PLAN.md
            └── (existing plan detected → revise/rewrite/view)
            └── plan-executor (or task-runner per slice)
                    ├── worktree-setup      (isolation)
                    ├── tdd-guide           (observed red → green → refactor, tiered)
                    ├── coding-guidelines   (DoD checklist, design check, Design notes)
                    ├── cognitive-driven-development  (ICP ≤ 7)
                    ├── coupling-analysis   (dependency balance)
                    ├── code-reviewer       (spec + quality gates)
                    ├── AC verifier         (mandatory, independent)
                    ├── flow-reviewer       (optional end-to-end flow review)
                    └── branch-shipper ───► PR / merge
                            └── review-receiver  (feedback loop)
```
