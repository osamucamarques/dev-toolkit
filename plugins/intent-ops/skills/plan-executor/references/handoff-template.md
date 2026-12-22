# HANDOFF.md Template

`HANDOFF.md` lives at the root of the working tree the plan is executed in (the worktree, when
one is used). It is the execution state that survives compaction: the `project-setup` hooks
point Claude at it after every compaction. The conversation is volatile; this file, the PLAN.md
checkboxes, and the commits are not.

**Rules**

- Rewrite it after every task commit and every slice close — not at the end.
- Keep it short: state and lessons, not a log. Replace stale lines instead of appending.
- Spec deviations go to the SPEC's `## 12. Decisions and Deviations`; here they are only linked.
- Never put secrets, credentials, or customer data in it.
- It is a working file: do not commit it unless the user asks.

```markdown
# HANDOFF — <feature name>

## Active work
- Plan: `/absolute/path/to/docs/plans/<file>.md`
- Spec: `/absolute/path/to/docs/specs/<file>.md`
- Executor: plan-executor | task-runner
- Branch / worktree: `<branch>` at `<path>`
- Jira: story `<KEY>`, mapping `Task 1 → <KEY>`, … (or "none")

## Position
- Current: Slice N — Task M (the first unchecked box in PLAN.md)
- Last commit: `<sha> <message>`
- Last slice DoD run: `<command>` → `<summary line>`

## Invariants (do not break)
- <architecture decision or contract from the plan that later tasks must keep>

## Decisions taken during execution
- <decision the plan did not make> — why — `path:line` (spec deviations: see SPEC §12 "<name>")

## Lessons
- Failed attempt: <what was tried> — <why it failed> — <what worked instead>
- Convention found: <pattern> — `path:line`

## Next step
- <the exact next action, e.g. "write failing test shouldX for AC-5 in Task 7">
```
