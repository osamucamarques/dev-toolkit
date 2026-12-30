# AC Verifier Prompt Template

Use this template to dispatch the **mandatory independent verifier** at the end of plan
execution (`intent-ops:plan-executor` Phase 3 and `intent-ops:task-runner` Phase 3).

**Purpose:** a reviewer with no prior context checks every acceptance criterion of the spec
against the branch and returns, for each one, the proof or what is missing. It never sees the
session history, the implementer's reports, or `HANDOFF.md` — only the spec, the plan, and the
code — so it cannot inherit the executor's beliefs.

**Inputs to substitute**

- `[SPEC_PATH]`, `[PLAN_PATH]`
- `[BASE_SHA]` — `git merge-base HEAD main 2>/dev/null || git merge-base HEAD master`
- `[HEAD_SHA]` — `git rev-parse HEAD`
- `[TEST_COMMAND]` — the project's full test command from the plan (e.g. `./gradlew test`)
- `[PREVIOUS_GAPS]` — only on a re-verification: the previous verdict's gaps, verbatim; otherwise `None`

The reviewer's instructions live in the plugin agent `intent-ops:ac-verifier`
(`agents/ac-verifier.md`). Dispatch that agent with the values below; do not paste the instructions
into the message.

```
Agent tool:
  subagent_type: "intent-ops:ac-verifier"
  description: "Independent AC verification"
  prompt: |
    SPEC_PATH: [SPEC_PATH]
    PLAN_PATH: [PLAN_PATH]
    BASE_SHA: [BASE_SHA]
    HEAD_SHA: [HEAD_SHA]
    TEST_COMMAND: [TEST_COMMAND]
    PREVIOUS_GAPS: [PREVIOUS_GAPS]
```

If the agent type `intent-ops:ac-verifier` is not available in the session, stop and tell the user;
do not replace it with a general-purpose subagent working from memory.

**Controller rules**

- Before dispatch, record the working tree; after it returns, compare. Any difference means the
  verifier edited files: do not discard anything yourself — show the diff to the user and ask.

  ```bash
  { git rev-parse HEAD; git diff HEAD | git hash-object --stdin; } > "$(git rev-parse --git-dir)/ac-verify-before.txt"
  # … dispatch and wait …
  { git rev-parse HEAD; git diff HEAD | git hash-object --stdin; } | diff "$(git rev-parse --git-dir)/ac-verify-before.txt" -
  ```

  LIMITATION: this compares HEAD and tracked changes only — untracked files the verifier creates
  are not detected, so build output from the test run does not trip it. Revisit when a verifier
  is caught creating untracked source files.

- A report without the real test summary line is not a verdict: re-dispatch asking for it.
- **GAP** → fix it in the executor's own loop (observed red first, commit, update HANDOFF.md),
  then re-dispatch as a re-verification with the gaps verbatim.
- **UNVERIFIABLE** → an AC problem, not a code problem: take it to the user.
- **Round cap:** at the 3rd verification that still reports gaps, stop and ask the user: fix
  further, accept the remaining gaps as recorded deviations in SPEC §12, or revise the plan.
- Execution is complete only when the verdict is ALL PROVEN or every remaining gap was accepted
  by the user and recorded.
