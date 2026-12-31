# Implementer Dispatch Template

Use this template when dispatching the implementer of a slice.

**Purpose:** give the implementer the full slice text and its context, including the lessons
earlier slices recorded, without exposing session history.

The implementer's instructions live in the plugin agent `intent-ops:slice-implementer`
(`agents/slice-implementer.md`). Dispatch that agent with the sections below; do not paste the
instructions into the message.

```
Agent tool:
  subagent_type: "intent-ops:slice-implementer"
  description: "Implement Slice N: [slice name]"
  prompt: |
    ## Slice Description

    [FULL TEXT of slice from plan — Delivers line, Definition of Done, and every task in it.
    Paste it here, do not give the subagent a file path]

    ## Context

    ### Global Context (architectural invariants)
    [Relevant Bounded Contexts, ubiquitous language, infrastructure constraints that must never be violated — populated from the plan's architectural decisions and spec Section 2]

    ### Domain Context (rules for this slice's domain)
    [Business rules for this context, integration contracts, domain constraints — populated from the spec requirements and acceptance criteria]

    ### Slice Context (this specific delivery)
    [Where this slice fits in the plan, what earlier slices delivered, files to modify, cross-slice dependencies — populated from the plan]

    ### Lessons and Decisions So Far
    [From HANDOFF.md: invariants, decisions taken during execution, failed attempts and why, conventions found with path:line. Write "none yet" for the first slice.]

    ## Jira Context (optional — omit this whole section if there is no Jira story)

    **Story branch:** feature/[JIRA-STORY-KEY] (e.g. `feature/PROJ-1234`), or the kebab-case
    feature branch when no Jira key was used.
    **Subtask keys for this slice's tasks:** [Task N → JIRA-SUBTASK-KEY, …] (e.g. `Task 4 → PROJ-1238`) — omit line if not provided

    ## Fix Instructions (only on a re-dispatch after a failed check or review)

    [The findings to fix, verbatim, each with its `file:line`]

    Work from: [directory / worktree path]
```

If the agent type `intent-ops:slice-implementer` is not available in the session, stop and tell
the user; do not replace it with a general-purpose subagent working from memory.
