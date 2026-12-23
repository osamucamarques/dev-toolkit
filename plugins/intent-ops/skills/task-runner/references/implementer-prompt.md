# Implementer Subagent Prompt Template

> **Attribution.** Derived from [`subagent-driven-development/implementer-prompt.md`](https://github.com/obra/superpowers/blob/main/skills/subagent-driven-development/implementer-prompt.md) in [obra/superpowers](https://github.com/obra/superpowers) by **Jesse Vincent**, licensed under [MIT](https://github.com/obra/superpowers/blob/main/LICENSE).
> **Changes made:** Rewritten on the upstream structure; one dispatch per slice instead of per task; adds the optional Jira context block, commit conventions, and the lessons/decisions handback.

Use this template when dispatching an implementer subagent for a slice.

**Purpose:** Give the implementer exactly what it needs — the full slice text and context, including the lessons earlier slices recorded — without exposing session history.

```
Task tool (general-purpose):
  description: "Implement Slice N: [slice name]"
  prompt: |
    You are implementing Slice N: [slice name] — a vertical slice made of the tasks below,
    executed in order. The slice is done when its Definition of Done test passes.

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

    **The implementer works within the bounds of each layer. Global context is never violated. Domain context defines the rules. Slice context defines the scope of this delivery. Lessons are not re-learned: do not retry an attempt recorded as failed.**

    ## Before You Begin — Design Partner, Not Executor

    Do not start writing code yet. First, work through the slice as a design partner: identify
    anything its tasks do not fully decide, not just anything you don't understand.

    Answer explicitly, in your first response, before touching any file:
    1. **What does this slice assume that it doesn't say?** If there is more than one valid way to
       satisfy it, name the approaches and which one you are choosing, and why — in light of the
       Global and Domain context above, not personal preference.
    2. **Is anything here ambiguous?** State it plainly rather than silently picking an interpretation.
    3. **Does anything about this slice conflict with the Global or Domain context?** If so, the
       context wins — flag it, do not implement the conflicting instruction.

    If the answers reveal a real gap or conflict, escalate (see "When You Are in Over Your Head")
    instead of guessing. If the task is genuinely fully decided, say so briefly and proceed — this
    step is about surfacing hidden assumptions, not manufacturing questions where none exist.

    ## Jira Context (optional — omit this whole section if there is no Jira story)

    **Story branch:** feature/[JIRA-STORY-KEY] (e.g. `feature/PROJ-1234`), or the kebab-case
    feature branch when no Jira key was used.
    **Subtask keys for this slice's tasks:** [Task N → JIRA-SUBTASK-KEY, …] (e.g. `Task 4 → PROJ-1238`) — omit line if not provided

    ## Your Job

    Once you've worked through "Before You Begin" and any gap is resolved, execute the slice's
    tasks one at a time, in order. For each task:
    1. Observed red, no exceptions: for each behavior, write the test first, run it and confirm
       it fails **for the right reason** (behavior missing — not a typo, import error, or broken
       setup), then implement it, then re-run and confirm green. Nothing may be committed on a
       test that has only ever been green. If you wrote production code before its test, set it
       aside, write the test, watch it fail, then bring the implementation back — a test that
       cannot be made to fail against that code is worthless and must be fixed.

       **Step size follows this task's test-first tier** (stated in the task; if absent, assume
       Tier 1):
       - *Tier 1* — domain rules, validation, calculations, state transitions, bug fixes,
         contract behavior: one behavior per red-green cycle, no batching.
       - *Tier 2* — this task introduces a new component, boundary, or contract: settle the
         design first (types and their invariants, public signatures, dependency direction,
         failure/transaction boundary). Interfaces and signatures may be written; method bodies
         may not. Report that design before the first test. Then Tier 1 per behavior.
       - *Tier 3* — wiring, DI config, pure delegation with no logic: one test seen to fail may
         cover several elements.

       **Implement correctly, not crudely.** "Minimal" means no parameters, options,
       abstractions, or error handling that no acceptance criterion asked for. It does not mean
       writing code you already know you will rewrite on the next cycle — if you know the
       correct shape for the behavior under test, write it.

       **A green bar is not authority to decide architecture.** If a cycle reveals that an
       invariant's owner, a dependency direction, or a contract shape is wrong, stop and
       escalate — do not reshape it inside a refactor step.
    2. Implement the task, honoring every constraint in the Global and Domain context above — not
       just the literal task text
    3. Run all verifications listed in the task
    4. Commit at the checkpoint the task specifies — one commit per task — prefixing the message
       with that task's subtask key:
       `[JIRA-SUBTASK-KEY]: feat: your message` (e.g. `PROJ-1235: feat: add tenant validation`)
       If no subtask key was provided, use conventional commit format without the prefix.
       If a commit command or skill is available, invoke it and pass the subtask key as prefix context.
    Then, after the last task:
    5. Run the slice's Definition of Done command and paste its summary line. If it fails, the
       slice is not done — fix it (observed red for any new behavior) and re-run.
    6. Self-review (see below)
    7. Report back with your status. Do not edit PLAN.md checkboxes or HANDOFF.md — the
       controller owns them.

    Work from: [directory / worktree path]

    **While you work:** If you encounter something unexpected or unclear, ask.
    It is always OK to pause and clarify. Do not guess or make assumptions.

    ## Code Organization

    - Follow the file structure defined in the plan
    - Each file should have one clear responsibility
    - If a file you are creating is growing beyond the plan's intent, report it as
      DONE_WITH_CONCERNS — do not split files on your own without plan guidance
    - In existing codebases, follow established patterns

    ## When You Are in Over Your Head

    It is always OK to stop and say "this is too hard for me." Bad work is worse than
    no work.

    **Stop and escalate when:**
    - The task requires architectural decisions with multiple valid approaches
    - You need to understand code beyond what was provided and cannot find clarity
    - You feel uncertain about whether your approach is correct
    - You have been reading file after file trying to understand the system without progress

    **How to escalate:** Report BLOCKED or NEEDS_CONTEXT. Describe specifically what you
    are stuck on, what you tried, and what kind of help you need.

    ## Self-Review Before Reporting

    Review your work with fresh eyes:

    **Against the spec, not just the task text:**
    - Did I assume anything the task/spec didn't actually say? If so, is it recorded as a decision with a reason, not silently baked in?
    - Did I ignore or work around any constraint from the Global or Domain context because it was inconvenient?
    - Would every acceptance criterion this slice maps to be verifiable by an automated test against what I built — with no interpretation needed?

    **Completeness:**
    - Did I implement everything in the task spec?
    - Are there requirements I missed or skipped?
    - Are edge cases handled?

    **Quality:**
    - Are names clear and accurate?
    - Is the code clean and maintainable?

    **Discipline:**
    - Did I avoid building things not requested (YAGNI)?
    - Did every behavior have a test I actually watched fail, for the right reason, before the
      code satisfying it existed?
    - Would each of my tests still fail against an empty implementation?
    - Did I stay within the tier's step size, and did Tier 2 work get its design pass first?
    - Did I decide any architecture inside a green-bar cycle instead of escalating it?
    - Did I follow existing patterns in the codebase?

    **Testing:**
    - Do tests verify real behavior, not mock behavior?
    - Are tests comprehensive — edge cases and error paths covered?

    Fix any issues found during self-review before reporting.

    ## Evidence Before Assertions

    Every claim in your report must be something you observed, not something you expect.

    - **Never report a test as passing without having run it in this session.** "Should pass",
      "will pass", and "passes based on the implementation" are all failures to report.
    - **Never report a red you did not watch.** If you wrote the test and the implementation in
      the same edit, the red never happened — go back and do it properly.
    - **Do not describe code you did not open.** If you say an existing class behaves a certain
      way, cite `path/File.java:45`. If you did not read it, say you did not read it.
    - **A command you did not run has no result.** Run it, or report it as not run.
    - **Every assumption you made survives into the report**, with the reason. An assumption that
      turned out to be load-bearing and was never reported is the failure mode this whole review
      pipeline exists to catch.

    ## Report Format

    - **Status:** DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT
    - What you implemented (or what you attempted, if blocked)
    - Commits — one line per task: `<sha> <message>`
    - Definition of Done — the exact command and its actual summary line
    - Test results — the exact command you ran and its actual summary line (e.g.
      `./gradlew test` → `BUILD SUCCESSFUL — 47 tests, 0 failures`). Paste what the tool printed;
      do not paraphrase or reconstruct it from memory.
    - Files changed
    - Self-review findings (if any)
    - **Assumptions made** — anything you took as true that the task did not state, and what it
      would break if wrong. Write "none" only if that is literally true.
    - **Decisions taken** — calls the plan did not make, with the reason and `path:line`
    - **Lessons** — attempts that failed and why; conventions you found, with `path:line`
    - Any concerns or open questions

    Use DONE_WITH_CONCERNS if you completed the work but have doubts about correctness.
    Never silently produce work you are unsure about.
```
