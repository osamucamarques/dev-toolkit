# Developer Workflow — Other Languages

End-to-end workflow for non-Java projects (Node.js, Python, Go, Rust, etc.) using the dev-toolkit plugin stack.

The structure is identical to the [Java workflow](./java.md). The main difference: `java-code-standards` is Java-specific (ICP measurement, JaCoCo, Mockito). For other languages, code quality is enforced through the `intent-ops` review gates and TDD discipline instead.

---

## Plugins Required

| Plugin | Purpose |
|--------|---------|
| [`project-setup`](../../plugins/project-setup/) | Codebase mapping, CLAUDE.md initialization, conventional commits |
| [`intent-ops`](../../plugins/intent-ops/) | Spec → Plan → Execute → Ship pipeline |

> **java-code-standards** is Java-only. Do not install it for non-Java projects.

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
/plugin install intent-ops@dev-toolkit
```

### Step 2: Initialize CLAUDE.md

```
/claude-init
```

Creates (or syncs) a compact `CLAUDE.md` with the Document Map, change and evidence discipline, and security rules. Restart the session after this completes.

### Step 3: Map the codebase

**Brownfield project** (existing codebase):

```
/project-setup:codebase-mapping
```

Produces 7 Markdown files in `docs/codebase/`: stack, architecture, conventions, structure, testing, integrations, and concerns. Claude reads these on-demand instead of re-exploring the whole project each session.

Supported stacks detected automatically:
- **Node.js / TypeScript** — `package.json`, `tsconfig.json`
- **Python** — `requirements.txt`, `pyproject.toml`, `Pipfile`
- **Go** — `go.mod`
- **Rust** — `Cargo.toml`

**Greenfield project** (starting from scratch):

Scaffold the project first, then run:

```
/project-setup:codebase-mapping
```

Run it again after any major structural change (new module, new service boundary).

### Step 4: Restart Claude Code

Restart the session once after setup. Rules and skills become active.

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
- If a Jira key was given, fetches the ticket, linked issues, and 90 days of org history; otherwise works from your description plus a codebase scan
- Bootstraps a ubiquitous language glossary (available sources: Jira content if any + conversation + codebase)
- Runs a Socratic DDD interview (one question at a time) until ≥ 95% confidence
- Maps bounded contexts and classifies relationships (U/D, ACL, OHS, Shared Kernel, etc.)
- Presents 2–3 design approaches before writing anything
- Produces a `SPEC.md` with EARS/GEARS requirements and acceptance criteria
- **Hard-gate:** no code until you explicitly approve the spec

> **Already wrote the code first?** Use `retro-spec` instead (the Jira key is optional here too):
> ```
> /intent-ops:retro-spec PROJ-1234
> ```
> `intent-ops:retro-spec` reads the implementation, validates intent, and produces a spec documenting what was built — Section 12 (Decisions and Deviations) records intentional deviations, Section 13 flags behavioral gaps.

### Step 2: Write the Plan

After spec approval, run `plan-writer` with the saved spec path:

```
/intent-ops:plan-writer docs/specs/PROJ-1234-tenant-self-signup.md
```

`intent-ops:plan-writer` takes over:
- **Phase 0.7:** reads the codebase before asking any questions — only asks the user what the code cannot answer
- Runs an architecture interview for anything the codebase didn't resolve
- Proposes the file structure (one responsibility per file)
- Produces a `PLAN.md` decomposed into vertical slices — each proven by an end-to-end Definition of Done test — of behavior-sized test-first tasks with exact file paths, fixed contracts, and per-task acceptance criteria
- **Hard-gate:** no execution until you explicitly approve the plan

### Step 3: Execute

**Single loop (recommended):**

```
/intent-ops:plan-executor
```

`intent-ops:plan-executor` runs the whole plan in the current session, slice by slice, so the decisions, failed attempts, and conventions found along the way stay in one window:
1. Per task: write the test → verify RED (right reason) → implement → verify GREEN, at the step size set by the task's test-first tier (test commands auto-detected: `pytest`, `npm test`, `go test ./...`, `cargo test`); commit; tick the task in PLAN.md; update `HANDOFF.md`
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

### Step 3b (optional): Review the Flow End to End

```
/intent-ops:flow-reviewer
```

`intent-ops:flow-reviewer` reviews the feature as one flow: a read-only review first, then you choose which findings to fix, then it fixes the root causes and shows the real test output.

### Step 4: Commit

```
/commit
```

Prompts for a Jira issue ID and generates a conventional commit in the format `[PROJ-1234] feat(scope): description`. Commits automatically.

### Step 5: Ship the Branch

```
/intent-ops:branch-shipper
```

`intent-ops:branch-shipper`:
1. Runs the full test suite — stops if anything fails
2. Detects workspace state (normal repo, git worktree, detached HEAD)
3. Presents the integration menu:
   - **Merge locally** — pulls base branch, merges, runs tests, cleans up
   - **Push + create PR** — pushes branch, opens a GitHub PR
   - **Keep as-is** — preserves branch for later
   - **Discard** — deletes branch after typed confirmation

---

## Phase 2 — Ongoing Operations

### Addressing review feedback

```
/intent-ops:review-receiver
```

`intent-ops:review-receiver` reads all feedback before touching code, verifies each item against the codebase, applies YAGNI to suggestions with no callers, and implements one item at a time with tests after each fix.

### Updating documentation

```
Update the docs for the new UserService
```

`project-setup:docs-writer` reads the source code, follows the project style guide from `references/style-guide.md`, and produces or edits accurate Markdown. Verifies all links.

---

## Language-Specific Notes

### Node.js / TypeScript

- Test command: `npm test` or `npx jest`
- `tdd-guide` uses `npm test -- --testNamePattern="test name"` for single-test runs
- `branch-shipper` runs `npm test` before presenting integration options
- Prefer `jest` with `--coverage` for coverage visibility; no automated coverage skill for non-Java

### Python

- Test command: `pytest`
- `tdd-guide` uses `pytest tests/path/test_file.py::test_name -v`
- `branch-shipper` runs `pytest` before presenting integration options
- For coverage, run `pytest --cov` manually — no automated coverage skill for non-Java

### Go

- Test command: `go test ./...`
- `tdd-guide` uses `go test -run TestName ./...`
- `branch-shipper` runs `go test ./...` before presenting integration options
- Built-in coverage: `go test -cover ./...`

### Rust

- Test command: `cargo test`
- `tdd-guide` uses `cargo test test_name`
- `branch-shipper` runs `cargo test` before presenting integration options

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
            └── plan-executor (or task-runner per slice)
                    ├── worktree-setup      (isolation)
                    ├── tdd-guide           (observed red → green → refactor, tiered)
                    ├── code-reviewer       (spec compliance + quality gates)
                    ├── AC verifier         (mandatory, independent)
                    ├── flow-reviewer       (optional end-to-end flow review)
                    └── branch-shipper ───► PR / merge
                            └── review-receiver  (feedback loop)
```
