---
name: task-runner
description: 'Use this skill when the user asks to execute an approved PLAN.md with subagents — "run with subagents", "one subagent per slice", "use task-runner" — or switches the remaining slices here because the main window is degrading or a weaker model is executing. Runs one fresh subagent per slice (not per task), with a two-stage review after each slice, state persisted in PLAN.md checkboxes and HANDOFF.md, and a mandatory independent AC verifier at the end. Not for the default single-loop execution (intent-ops:plan-executor), spec writing, or plan writing.'
license: MIT
metadata:
  author: Samuel Marques
  version: 2.2.0
---

# Task Runner Skill

Execute an approved PLAN.md by dispatching one fresh implementer subagent per **slice**, review
each slice in two stages (spec compliance, then code quality), persist progress on disk, and
finish with the same mandatory independent AC verifier as `intent-ops:plan-executor`.

**When this beats the single loop.** `intent-ops:plan-executor` is the default: one window keeps
the decisions and lessons of the whole feature. This skill trades that for a bounded context
per slice — worth it when the main window is already degrading or costly, or when a weaker
model needs a narrower scope. The unit is the slice, never the task: a subagent per task
re-reads everything and loses what the previous task learned. What one slice learns reaches
the next through `HANDOFF.md`, which the controller keeps and passes on.

---

## HARD-GATE

```
⛔ BRANCH PROTECTION
Never start implementation on main or master without explicit user consent.
Always confirm workspace isolation (see Phase 1) before any implementer is dispatched.
Never skip a review stage. Spec compliance must pass before code quality review begins.
Never dispatch multiple implementer subagents in parallel — git conflicts will corrupt the branch.

⛔ STATE ON DISK
A slice is not complete until its DoD output was checked, its boxes are ticked in PLAN.md,
and HANDOFF.md is updated. Execution is not complete until the AC verifier (Phase 3) has run.
```

---

## Activation

| Signal phrase | Example |
|---------------|---------|
| Subagent preference | "run with subagents", "one subagent per slice", "use task-runner" |
| Handoff from plan-writer | the user picks "subagent per slice" in `plan-writer` Phase 8 |
| Switch from plan-executor | the user approves handing the remaining slices over mid-execution |

**Do not activate** when: there is no approved plan, the user wants the default single-loop
execution (`intent-ops:plan-executor`), or subagents are unavailable.

---

## Phases

### Phase 0 — Plan Harvest and Resume

1. Read the PLAN.md file **once**. Extract every slice with its full text: Delivers line,
   Definition of Done, and every task in it. **Never make a subagent read the plan file** — the
   controller provides the full slice text.
2. If `HANDOFF.md` exists at the working-tree root and names this plan, read it in full: its
   invariants, decisions, and lessons go into every dispatch. If PLAN.md has ticked boxes,
   confirm each ticked task has its commit in `git log`, then resume from the first slice with
   an unticked task. A ticked box with no matching commit is a discrepancy — ask.
3. Note the Jira context passed by `plan-writer` (if present): story key and task ID mapping
   (`Task N → KEY`). If none, commits use conventional format without a subtask prefix.
4. Note the architectural context: goal, tech stack, file structure, Architecture Decisions.
5. Read the plan's `## Assumptions` table, if present. Before dispatching a slice containing a
   task listed in an assumption's **Affects** column, resolve that assumption — by reading the
   code yourself or asking the user — and pass the resolved fact in the dispatch. Never dispatch
   a slice whose load-bearing assumption is still open.
6. A plan without `## Slice` sections: ask the user whether to group its tasks into slices with a
   Definition of Done first, or treat each task as its own slice (with the full suite as DoD).
7. Create a session task list with the remaining slices and confirm the count with the user.

---

### Phase 1 — Workspace Isolation

If the session is not already in an isolated worktree, invoke `intent-ops:worktree-setup` with
the Skill tool, passing the feature name from the plan header. It asks the user for consent
before creating anything. Dispatch nothing until isolation is confirmed or the user chose to
work in place (never on main/master without explicit consent).

**Plan and spec must be reachable from the working tree.** A new worktree only contains what
is committed: if PLAN.md or SPEC.md is missing there (for example, still untracked in the main
checkout), stop and ask the user whether to commit them to the feature branch or copy them in.
Record their absolute paths in `HANDOFF.md` either way.

Then create or refresh `HANDOFF.md` at the working-tree root using
`../plan-executor/references/handoff-template.md`, with Executor: task-runner.
The controller owns `HANDOFF.md` and the PLAN.md checkboxes; implementers never edit them.

---

### Phase 2 — Slice Loop

Execute slices **sequentially**, one at a time, in plan order.

#### Step 2.1 — Dispatch the Implementer

```bash
BASE_SHA=$(git rev-parse HEAD)
```

Load `references/implementer-prompt.md`. Substitute:
- `[FULL TEXT of slice]` — the slice's Delivers line, Definition of Done, and the full text of
  every task in it (never a file path)
- `[Context]` — architectural context, what earlier slices delivered, and the current
  `HANDOFF.md` invariants, decisions, and lessons
- `[Jira mapping for this slice's tasks]` — or omit if none

Dispatch the `intent-ops:slice-implementer` agent. Mark the slice **in progress**.

#### Step 2.2 — Handle Implementer Status

| Status | Action |
|--------|--------|
| `DONE` | Proceed to verification below |
| `DONE_WITH_CONCERNS` | Read the concerns. Correctness or scope risk: address before review. Observational: note in `HANDOFF.md` and proceed. |
| `NEEDS_CONTEXT` | Provide the missing context and re-dispatch the same slice. |
| `BLOCKED` | Context problem → provide it and re-dispatch. Slice too large → ask the user to split it. Plan wrong → escalate to the user. |

Never ignore BLOCKED or NEEDS_CONTEXT. Never retry without change.

**Verify the report before trusting it.** A subagent's report is a claim, not a result:

- Run the slice's **Definition of Done** command yourself and read the output. The end-to-end
  test and the full suite must pass. "The implementer said it passed" is not verification.
- Check `git log $BASE_SHA..HEAD` has one commit per task in the slice.
- Resolve every assumption the report lists before spec compliance review — an assumption
  that reaches the reviewer as part of the implementation reads as a decision.
- Copy the report's decisions and lessons into `HANDOFF.md`; record spec deviations you accept
  in SPEC §12 (Step 2.3.1).

#### Convergence

A review loop ends when its findings are fixed, accepted as deviations, or escalated, not when
no further issue can be imagined.

- **The five grounds.** A finding blocks only if it rests on at least one of: a specific
  execution path; a violated rule or invariant; an inconsistent contract; a reproducible
  failure; a demonstrable structural flaw that allows relevant incorrect behavior. A
  theoretical possibility on its own does not block.
- **Reachability test.** Ask whether the implementation actually prevents a state, not whether
  the state should never happen. A state no legitimate operation can produce is not a finding;
  a state the code does not prevent is one, however unlikely it looks.
- **Scoped re-review.** A re-review is a stage dispatched again after that same stage failed.
  Append a `## Previous Findings (re-review)` section to the dispatch with that stage's own
  previous findings verbatim, followed by: "This is a re-review. Check that each finding above
  is resolved and that the lines the fix changed did not regress. Do not start a fresh full
  review." For code quality, set `BASE_SHA` to the commit before the fix.
- **Full review otherwise.** Every other dispatch is a full review with no previous findings:
  a stage's first dispatch on a slice, and spec compliance after a code quality fix. A full
  code quality review uses the `BASE_SHA` from Step 2.1.
- **Round cap.** Count failed review rounds per slice across both stages. At the 3rd failed
  round, stop and ask the user: fix further, accept the remaining findings as recorded
  deviations (Step 2.3.1), or revise the plan.

#### Step 2.3 — Spec Compliance Review

Load `references/spec-compliance-reviewer-prompt.md`. Substitute the full slice text and the
implementer's report. Dispatch the `intent-ops:spec-compliance-reviewer` agent.

- ✅ **Spec compliant** → proceed to Step 2.4
- ❌ **Issues found** → for each issue, decide whether it is a defect (fix it) or an intentional
  deviation (a reasonable call the spec didn't decide, which should stand). Defects:
  re-dispatch the implementer with specific fix instructions, then re-dispatch the spec
  reviewer as a scoped re-review. Deviations you accept: record them (Step 2.3.1) and proceed.

**Do not advance to code quality review while spec compliance has open (unrecorded) issues.**

#### Step 2.3.1 — Record Accepted Deviations

Append an entry to the SPEC.md's `## 12. Decisions and Deviations` section (a normal file edit)
and link it from `HANDOFF.md`:

```markdown
### [Deviation name]

**Decision:** what was done differently from what the spec described.
**Reason:** why this decision was made.
**Status:** COMPLETE
**Risk:** the exposure while this deviation exists.
```

#### Step 2.4 — Code Quality Review

```bash
HEAD_SHA=$(git rev-parse HEAD)
```

Load `references/code-quality-reviewer-prompt.md`. Substitute the SHAs (`BASE_SHA` from Step
2.1 on a full review, the commit before the fix on a re-review) and the slice summary.
Dispatch the `intent-ops:change-reviewer` agent.

- ✅ **Approved** → close the slice (Step 2.5)
- ❌ **Issues found** → re-dispatch the implementer with fix instructions, re-run spec
  compliance as a full review, then code quality as a scoped re-review.

#### Step 2.5 — Close the Slice

1. Tick every `- [x] **Task N done**` of the slice and `- [x] **Slice N done**` in PLAN.md.
   If PLAN.md is tracked by git, commit the ticks (`docs: mark Slice N done`) so checkboxes
   and commits never disagree.
2. Rewrite `HANDOFF.md`: position, last commit, DoD run, decisions, lessons, next slice.
3. Report the slice checkpoint to the user in a few lines.

---

### Phase 3 — Independent AC Verification (mandatory)

After the last slice, dispatch the verifier using
`../plan-executor/references/ac-verifier-prompt.md` and follow its controller rules. Gaps are fixed by
re-dispatching an implementer with only the gap list and the slice it belongs to, then
re-verifying as a re-verification. Record the final verdict in `HANDOFF.md`.

---

### Phase 4 — Branch Completion

Report the verifier's verdict, then ask the user whether to run `intent-ops:flow-reviewer`
first (optional end-to-end defect review) or go straight to `intent-ops:branch-shipper`.
Invoke the skill the user picks with the Skill tool. Do not push or merge yourself.

---

## Prompt Templates

In `references/`:
- `implementer-prompt.md` — dispatch template of the `intent-ops:slice-implementer` agent
- `spec-compliance-reviewer-prompt.md` — verify the slice matches the spec
- `code-quality-reviewer-prompt.md` — verify the slice is well-built

Shared with `intent-ops:plan-executor` (in `../plan-executor/references/`):
- `handoff-template.md` — the `HANDOFF.md` structure
- `ac-verifier-prompt.md` — the mandatory final verifier

---

## Key Principles

- **Subagent per slice, never per task.** The slice is the smallest unit worth a fresh context.
- **Controller reads and persists; subagents implement.** Read the plan once; the controller
  alone edits PLAN.md checkboxes and `HANDOFF.md`.
- **Lessons travel forward.** Every dispatch carries the current invariants, decisions, and
  lessons from `HANDOFF.md`.
- **Two-stage review per slice.** Spec compliance first, code quality second. No skipping.
- **Independent verification is mandatory.** No execution ends without the AC verifier.
- **Sequential slices.** Never dispatch implementers in parallel.
- **Stop when blocked.** Never force through BLOCKED status without change.
- **Isolation first.** Worktree before any code.
- **Observed red always.** The implementer prompt carries the hard-gate inline — every behavior
  gets a test that was run and seen to fail before the code satisfying it existed.

---

## Examples

### Example 1: Standard execution

User picks "subagent per slice" in `plan-writer`.
Actions: Phase 0 (extract slices) → Phase 1 (invoke `worktree-setup`, user consents; create `HANDOFF.md`) → Phase 2 (per slice: implementer → controller runs DoD → spec compliance → code quality → tick and update HANDOFF) → Phase 3 (AC verifier, ALL PROVEN) → Phase 4 (user picks `branch-shipper`, which is invoked).

### Example 2: Switch from plan-executor

Slices 1–2 were executed in the main loop; the user says the window is getting slow.
Action: `plan-executor` invokes this skill with the plan path. Phase 0 reads `HANDOFF.md`, sees Slices 1–2 ticked with their commits, and dispatches Slice 3 with the recorded lessons.

### Example 3: Slice DoD fails after DONE

Implementer reports DONE, but the controller's DoD run fails.
Action: treat it as unverified. Re-dispatch the implementer with the failing output; do not start spec compliance until the DoD passes.
