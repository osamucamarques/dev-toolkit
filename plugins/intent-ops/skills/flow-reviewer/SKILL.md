---
name: flow-reviewer
description: 'Use this skill when a whole flow needs reviewing end to end as one system, from its trigger to its completion across components — a final review of a feature branch before shipping, an existing flow that misbehaves across components, or checking that a refactor kept the flow''s invariants: "review this flow end to end", "flow review", "review the whole flow before merge". Reports the defects, then fixes the root causes the user approves. Not for a single diff (use code-reviewer) or when nothing has been implemented.'
license: MIT
metadata:
  author: Samuel Marques
  version: 1.2.0
---

# Flow Reviewer Skill

Review a flow from its trigger to its completion as one system, report only defects with a
real path to occur, and fix the root causes the user approves — preferring changes that make
invalid states impossible over checks that detect them later.

**Core principle:** Understand the flow. Find the relevant defects. Fix the causes. Make
invalid states impossible where feasible. Validate the result. Stop when the done criteria are
met.

---

## Activation

Run it with `/intent-ops:flow-reviewer`, or let the model invoke it when the signals below
match. `plan-executor` and `task-runner` offer it after their AC verifier and invoke it when
the user picks it; it also works on any existing flow outside the pipeline.

| Use it for | Use something else for |
|---|---|
| Final review of a feature branch as a whole flow | Reviewing one task's diff → `code-reviewer` |
| A flow that misbehaves across components | A single failing test → systematic debugging |
| Checking that a refactor kept the flow's invariants | Responding to review comments → `review-receiver` |

---

## Phases

### Phase 0 — Context

Collect three optional fields from the user's request:

- **Flow** — the operation or process to review.
- **Scope** — the modules, services, or directories in the review.
- **References** — specs, tickets, contracts, or docs that define expected behavior.

Derive whatever is missing:

```bash
BASE_SHA=$(git merge-base HEAD main 2>/dev/null || git merge-base HEAD master)
HEAD_SHA=$(git rev-parse HEAD)
git diff --name-only $BASE_SHA..$HEAD_SHA   # default Scope
ls docs/specs/ 2>/dev/null                  # default References: matching SPEC.md / PLAN.md
```

If neither the user nor a spec names the flow, ask the user which flow to review and wait.
Do not infer a flow from the file list.

Confirm the three fields back to the user in one short message before Phase 1.

---

### Phase 1 — Review (read-only subagent)

Before dispatch, record the working tree state (HEAD, file status, and the content of every
changed or untracked file, so edits to files that were already dirty are caught too):

```bash
{ git rev-parse HEAD; git status --porcelain --untracked-files=all; git diff HEAD | git hash-object --stdin; git ls-files --others --exclude-standard -z | xargs -0 -r git hash-object; } > "$(git rev-parse --git-dir)/flow-review-before.txt"
```

Load `references/flow-review-prompt.md`. Substitute `{FLOW}`, `{SCOPE}`, `{REFERENCES}`,
`{BASE_SHA}`, `{HEAD_SHA}`. Dispatch the `intent-ops:flow-auditor` agent and wait for the full report.

After it returns, compare:

```bash
{ git rev-parse HEAD; git status --porcelain --untracked-files=all; git diff HEAD | git hash-object --stdin; git ls-files --others --exclude-standard -z | xargs -0 -r git hash-object; } | diff "$(git rev-parse --git-dir)/flow-review-before.txt" -
```

If the diff shows any change, the subagent edited files. Discard nothing yourself: tell the
user, show the diff, and ask how to proceed. Phase 1 must not change files.

---

### Gate — the user chooses

Present the Phase 1 report to the user unchanged in substance:

1. Flow understanding and invariants.
2. Findings, each with its class (Proven defect / Plausible risk / Unverified).
3. Business-rule ambiguities, as questions.

Ask which findings to fix and how to settle each ambiguity. **Do not dispatch Phase 2 until
the user answers.** Findings the user declines become pending items in the final report.
Never settle an ambiguity yourself.

---

### Phase 2 — Fix and validate (subagent)

Load `references/flow-fix-prompt.md`. Substitute `{FLOW_UNDERSTANDING}` (the Phase 1 flow
section), `{APPROVED_FINDINGS}` (only the findings the user approved, verbatim),
`{AMBIGUITY_DECISIONS}` (the user's answers, or `None`), `{SCOPE}`. Dispatch a general-purpose
subagent.

Handle its status:

| Status | Action |
|---|---|
| `DONE` | Verify the report (below), then write the final report. |
| `NEW_FINDING` | The subagent found a new defect meeting the five grounds and did not fix it. Take it to the user through the Gate. If approved, re-dispatch Phase 2 with only that finding. |
| `BLOCKED` | Show the blocker to the user and ask. Never retry without a change. |

**Verify the report before trusting it.** It must contain the real test command and its
summary line. If it does not, run the suite yourself. Never report the flow as fixed from a
claim you did not check.

---

### Final Report

Write it to the user with these five sections. Label every item `Proven`, `Plausible`, or
`Unverified`.

- **Flow understanding** — expected behavior, components, invariants.
- **Problems fixed** — each defect, its root cause, its concrete impact.
- **Structural improvements** — changes that make invalid states, invalid transitions, or
  recurring inconsistencies impossible.
- **Validation** — the commands run and their actual summary lines.
- **Pending items and risks** — declined findings, what could not be validated, and open
  business-rule ambiguities.

Do not add a list of hypothetical possibilities or unrelated future improvements.

---

## Done Criteria

The review is done when:

- The flow is understood well enough to explain its behavior and invariants.
- Every relevant defect found is fixed or recorded as pending with a reason.
- The important invariants are protected by the implementation.
- The affected components are consistent with each other.
- Tests and available checks ran, and their results are known.
- No known regression was introduced.

Do not start another round because the code could be organized differently.

---

## Examples

### Example 1: Final review of a feature branch

Plan executed with `task-runner`. User runs `/intent-ops:flow-reviewer` naming the flow
"case closes when the delivery event arrives".
Actions: Phase 0 (Scope from the branch diff, References from `docs/specs/`) → Phase 1 (two
proven defects, one plausible risk, one ambiguity) → Gate (user approves both defects, declines
the risk, answers the ambiguity) → Phase 2 (`DONE`, suite green) → Final Report (risk listed as
pending).

### Example 2: No flow named

User runs `/intent-ops:flow-reviewer` on a branch with no spec.
Action: ask the user which flow to review and wait; do not dispatch Phase 1.
