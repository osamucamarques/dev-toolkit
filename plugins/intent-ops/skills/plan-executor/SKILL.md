---
name: plan-executor
description: 'Use this skill when the user has an approved PLAN.md and wants it executed or resumed — "execute the plan", "implement this plan", "run the plan", "resume the plan", "pick up from Slice 2", or continuing after a compaction. The default executor: runs the plan in a single main loop in the current session, slice by slice, persisting progress in PLAN.md checkboxes, commits, and HANDOFF.md so it survives compaction, and ending with a mandatory independent AC verifier. Not for subagent-per-slice execution (intent-ops:task-runner), spec writing, or plan writing.'
license: MIT
metadata:
  author: Samuel Marques
  version: 3.1.0
---

# Plan Executor Skill

Execute an approved PLAN.md slice by slice in one main loop — the session that keeps the
decisions taken, the attempts that failed, and the conventions discovered along the way —
persisting every step outside the conversation, and finishing with an independent verifier
that checks every acceptance criterion with proof.

**Why a single loop.** Dispatching a subagent per task reloads the context from zero each time
and loses what the previous task learned. One focused window per feature keeps that knowledge;
compaction is safe because the state that matters lives on disk: PLAN.md checkboxes, commits,
and `HANDOFF.md`. When this session's window degrades or becomes costly, or a weaker model is
executing, the user can switch the remaining slices to `intent-ops:task-runner` (one subagent
per slice).

---

## HARD-GATE

```
⛔ BRANCH PROTECTION
Never start implementation on main or master without explicit user consent.
Always confirm workspace isolation (see Phase 1) before writing any code.

⛔ STATE ON DISK
A task is not complete until it is committed, ticked in PLAN.md, and HANDOFF.md is updated.
A slice is not complete until its Definition of Done command ran and its output was read.
Execution is not complete until the independent AC verifier (Phase 3) has run.
```

---

## Activation

**Use this skill** when the user has an approved PLAN.md and wants it executed:

| Signal phrase | Example |
|---------------|---------|
| Execution intent | "execute the plan", "run the plan", "implement this plan" |
| Continuation | "pick up from Slice 2", "resume the plan", resuming after a compaction |
| Handoff | `intent-ops:plan-writer` Phase 8, when the user picks the single loop |

**Do not activate** when: there is no approved plan, the user wants a spec or plan written, or
the user asked for subagent-per-slice execution (use `intent-ops:task-runner`).

---

## Phases

### Phase 0 — Plan Harvest and Resume

1. Locate the PLAN.md referenced by the user. If no path is given, read `HANDOFF.md` at the
   working-tree root for the active plan; otherwise search `docs/plans/` for the most recently
   modified plan and confirm it with the user.
2. **Resume check.** If `HANDOFF.md` exists and names this plan, read it in full: invariants,
   decisions, lessons, and next step are binding context. If PLAN.md has ticked boxes
   (`- [x] **Task N done**` / `- [x] **Slice N done**`), confirm against `git log` that each
   ticked task has its commit, then resume from the first unticked task. Report what you are
   resuming from in one line. A ticked box with no matching commit is a discrepancy — ask.
3. Note the Jira context passed by `plan-writer` (if present):
   - **Story key** — e.g. `PROJ-1234` (used as the feature branch name: `feature/PROJ-1234`)
   - **Task ID mapping** — e.g. `Task 1 → PROJ-1235`, `Task 2 → PROJ-1236`
   If no Jira context was passed, commits use conventional format without a subtask prefix.
4. Read the full plan: goal, architecture, tech stack, the Impact Analysis and Architecture
   Decisions tables, and every slice with its Delivers line, Definition of Done, and tasks.
5. Review critically — before starting, surface any concerns:
   - Missing dependencies or unclear steps?
   - References to types or methods not defined elsewhere in the plan?
   - Scope that seems misaligned with the linked spec?
   - A plan without `## Slice` sections (written before slices existed)? Ask the user whether
     to group its tasks into slices with a Definition of Done first, or run it task by task
     with the full suite as the only per-task check.
   - Has the codebase changed since the plan's Impact Analysis section was written? If a
     contract, bounded context, or architectural rule listed there is no longer accurate, stop
     and re-confirm before executing — the impact analysis is a constraint to respect, not
     something the executor re-derives on its own.
6. Read the plan's `## Assumptions` table, if present. Resolve every assumption whose
   **Affects** column names a task you are about to execute — by reading the code yourself
   (cite the `path:line`) or by asking the user — before that task starts. An assumption
   carried into a task silently becomes a decision nobody made.
7. If concerns or unresolved assumptions exist, raise them and wait for resolution.
8. Create a session task list mirroring the remaining slices and tasks, and confirm the count
   with the user.

---

### Phase 1 — Workspace Isolation

If the session is not already in an isolated worktree, invoke `intent-ops:worktree-setup` with
the Skill tool, passing the feature name from the plan header. It asks the user for consent
before creating anything. Do not write code until isolation is confirmed or the user chose to
work in place (never on main/master without explicit consent).

**Plan and spec must be reachable from the working tree.** A new worktree only contains what
is committed: if PLAN.md or SPEC.md is missing there (for example, still untracked in the main
checkout), stop and ask the user whether to commit them to the feature branch or copy them in.
Record their absolute paths in `HANDOFF.md` either way.

Then create or refresh `HANDOFF.md` at the root of the working tree you will execute in, using
`references/handoff-template.md`: active plan and spec paths, executor, branch/worktree, Jira
context, the invariants from the plan's Architecture Decisions, and the next step.

---

### Phase 2 — Slice Loop

Execute slices sequentially in plan order; inside a slice, tasks in plan order.

#### For each task

1. Mark the task **in progress** in the session task list.
2. Observed red, no exceptions (the `intent-ops:tdd-guide` hard-gate, restated here so it holds
   even when that skill is not loaded): for each behavior, write the test, run it and confirm it
   fails **for the right reason** — behavior missing, not a typo or broken setup — then
   implement it correctly, then re-run. Nothing gets committed on a test that has only ever
   been green.
   - **Step size follows the task's test-first tier.** Tier 1 (domain rules, validation,
     calculations, state transitions, bug fixes): one behavior per cycle. Tier 2 (task
     introduces a new component or boundary): settle the contract first — interfaces and
     signatures, no method bodies — then Tier 1 per behavior. Tier 3 (wiring, pure delegation):
     one test that was seen to fail may cover several elements. If the task declares no tier,
     treat it as Tier 1.
   - **Implement correctly, not crudely.** "Minimal" means no parameters, options,
     abstractions, or error handling that no acceptance criterion asked for. It does not mean
     writing code you already know you will rewrite on the next cycle.
   - **A green bar is not authority to decide architecture.** If a cycle reveals that an
     invariant's owner, a dependency direction, or a contract shape is wrong, stop and ask — do
     not reshape it inside a refactor step.
3. Follow every step in the task exactly — do not skip steps, verifications, or commits.
4. Run each verification command listed and confirm the expected output matches.
5. Commit at the checkpoint specified by the plan:
   - **With Jira task mapping:** `JIRA-SUBTASK-KEY: <conventional message>` (e.g. `PROJ-1235: feat: add tenant validation`)
   - **Without Jira task mapping:** `<conventional message>` (e.g. `feat: add tenant validation`)
   - If a commit command or skill is available in the session, invoke it — pass the subtask key as prefix context.
6. **Persist the state** (the STATE ON DISK gate):
   - Tick `- [x] **Task N done**` in PLAN.md. If PLAN.md is tracked by git, stage the tick in
     the task's commit (`git add` it with the task files) so checkboxes and commits never
     disagree; if it is untracked, the tick stays a local edit.
   - Rewrite `HANDOFF.md`: position, last commit, decisions taken, lessons (failed attempts and
     why, conventions found with `path:line`), and the exact next step.
7. Mark the task **completed** in the session task list.

If you made a reasonable call the plan/spec didn't decide (an intentional deviation, not a
defect), record it in the linked SPEC.md's `## 12. Decisions and Deviations` section before
marking the task complete, and link it from `HANDOFF.md`:

```markdown
### [Deviation name]

**Decision:** what was done differently from what the spec described.
**Reason:** why this decision was made.
**Status:** COMPLETE
**Risk:** the exposure while this deviation exists.
```

#### Closing a slice

After the slice's last task:

1. Run the slice's **Definition of Done** command and read its output. The slice's end-to-end
   test and the full suite must pass. Paste the command and its summary line in your checkpoint
   message.
2. If it fails, the slice is not done: fix it inside this slice (observed red still applies to
   any new behavior), commit, and re-run.
3. Tick `- [x] **Slice N done**` in PLAN.md (commit it if PLAN.md is tracked) and record the
   DoD run in `HANDOFF.md`.
4. Report the slice checkpoint to the user in a few lines: ACs delivered, DoD result, decisions
   and lessons recorded.

**Stop and ask immediately when:**
- A dependency is missing or a test fails unexpectedly
- An instruction is unclear or contradicts a prior task
- A verification fails repeatedly despite a correct-looking implementation
- The plan has a gap requiring an architectural decision its Architecture Decisions table
  does not cover

Never guess, adapt, or force through blockers. Pause and ask.

#### After a compaction

Read `HANDOFF.md` and, when it exists, `.claude/handoff-snapshot.md`,
then re-read the active PLAN.md and SPEC.md they name and resume from the first unticked
task — from those files, not from the compaction summary. If a snapshot shows uncommitted
changes, they belong to the task in progress: inspect them before continuing.

If the user reports that this session is degrading or costing too much, offer to hand the
remaining slices to `intent-ops:task-runner`; on approval, invoke it with the plan path —
`HANDOFF.md` and the ticked boxes tell it where to start.

---

### Phase 3 — Independent AC Verification (mandatory)

After the last slice is closed, dispatch the independent verifier using
`references/ac-verifier-prompt.md` — the `intent-ops:ac-verifier` agent, with no session history, that
checks every acceptance criterion in the spec against the branch and returns proof or the gap.

Follow the controller rules in that file: working-tree guard, gaps fixed in this loop (observed
red, commit, HANDOFF update) and re-verified, UNVERIFIABLE taken to the user, 3-round cap.
Record the final verdict in `HANDOFF.md`.

Do not skip this phase because the slices' DoD tests passed. The executor checked its own work;
the verifier checks it without the executor's beliefs.

---

### Phase 4 — Branch Completion

Report the verifier's verdict, then ask the user whether to run `intent-ops:flow-reviewer`
first (an optional end-to-end defect review of the flow) or go straight to
`intent-ops:branch-shipper` (full test suite, then merge / PR / keep / discard). Invoke the
skill the user picks with the Skill tool.

Do not push, merge, or take any git action yourself beyond the per-task commits —
`branch-shipper` asks the user which integration to perform.

---

## Key Principles

- **Plan is the source of truth.** Follow it exactly — do not improvise.
- **One window per feature, state on disk.** The conversation is volatile; PLAN.md checkboxes,
  commits, and `HANDOFF.md` are what make compaction safe. Update them as you go, never at the
  end.
- **Vertical slices.** A slice is done when its end-to-end test proves it, not when its tasks
  are ticked.
- **Independent verification is mandatory.** The executor never certifies its own work.
- **Observed red always.** Every behavior gets a test that was run and seen to fail before the
  code satisfying it existed. The task's tier sets the step size, never whether the red happens.
- **Design decisions escalate.** Contracts and boundaries come from the plan's Architecture
  Decisions section. If one is missing or wrong, stop — do not decide it mid-cycle.
- **One task at a time.** Never skip ahead or execute tasks in parallel.
- **Stop when blocked.** Do not guess, adapt, or force through failures.
- **Isolation first.** Always verify the worktree before writing any code.
- **No main/master without consent.** The HARD-GATE is unconditional.
- **Evidence before assertions.** Never report a test as passing, a suite as green, or a step as
  done without having run the command in this session and read its output.
- **Assumptions are surfaced, not absorbed.** Anything you took as true that the plan did not
  state goes into your checkpoint report and `HANDOFF.md`, with what it would break if wrong.

---

## Common Rationalizations — All Wrong

| Excuse | Why it fails |
|--------|-------------|
| "The change is trivial, the suite will obviously still pass" | Trivial changes break suites. Run it. |
| "I ran the suite two tasks ago, it's fine" | Two tasks of edits since. Run it again. |
| "The plan says the class exists, so I'll code against it" | The plan can be stale. Open the file before depending on it. |
| "The step is ambiguous — I'll pick the sensible reading and note it" | Ambiguity in a plan step is an escalation, not a judgment call. Stop and ask. |
| "I'll update HANDOFF.md at the end of the slice" | A compaction mid-slice loses everything since the last update. Update after every task. |
| "All the slice's tasks are green, so the slice is done" | Task tests prove parts. The DoD test proves the slice. Run it. |
| "The DoD tests passed, the verifier is redundant" | The verifier exists because the executor is the wrong judge of its own work. Run it. |
| "I remember what we decided, the summary has it" | The summary is not yours to control. Re-read HANDOFF.md. |

---

## Examples

### Example 1: Standard execution

User picks the single loop at the end of `plan-writer`.
Actions: Phase 0 (load and review plan, confirm count) → Phase 1 (invoke `worktree-setup`, user consents; create `HANDOFF.md`) → Phase 2 (per task: red-green, commit, tick, update HANDOFF; per slice: run DoD, tick slice) → Phase 3 (verifier: AC-04 GAP → fix, re-verify → ALL PROVEN) → Phase 4 (user picks `branch-shipper`, which is invoked).
Result: every AC proven by a passing test, branch ready for merge or PR.

### Example 2: Resume after compaction

The hook announces a compaction mid-Slice 2.
Action: read `HANDOFF.md` and the snapshot, re-read PLAN.md and SPEC.md, see Task 5 ticked and Task 6 unticked with uncommitted changes in the snapshot. Inspect them, continue Task 6 from the next step recorded in `HANDOFF.md`.

### Example 3: Blocker during execution

A verification command from Task 2 fails with an unexpected error.
Action: Stop. Record the failed attempt in `HANDOFF.md`, report the failure and the step that triggered it, and wait for the user.

### Example 4: Wrong trigger — do not activate

User says: "Write a plan for this spec."
Action: Do not activate. Use `intent-ops:plan-writer` instead.
