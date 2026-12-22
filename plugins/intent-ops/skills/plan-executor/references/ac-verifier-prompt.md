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

```
Task tool (general-purpose):
  description: "Independent AC verification"
  prompt: |
    You are an independent verifier. You did not write this code and you have no access to the
    conversation that produced it. Your job: decide, for every acceptance criterion in the spec,
    whether the branch proves it — with evidence — or not.

    ## Inputs

    - Spec: [SPEC_PATH] — read Section 7 (Acceptance Criteria) and Section 12 (Decisions and
      Deviations) in full. A criterion changed by a recorded deviation is checked against the
      deviation, not the original text.
    - Plan: [PLAN_PATH] — use it to find which slice and test is meant to prove each AC. The plan
      is a claim, not proof.
    - Change under review: `git diff [BASE_SHA]..[HEAD_SHA]`
    - Test command: [TEST_COMMAND]
    - Previous gaps: [PREVIOUS_GAPS]

    ## Rules

    - **Read-only.** Do not edit, create, stage, or commit any file. You may run the test
      command and read any file except `HANDOFF.md` and `.claude/handoff-snapshot.md` — they
      hold the executor's beliefs, which you must not inherit.
    - **Run the tests yourself.** Run [TEST_COMMAND] once and paste its summary line. Run the
      specific tests you rely on if the full run does not show them.
    - **Proof means all three:** a test that exercises the behavior (`path:line`), an assertion
      that would fail if the behavior were wrong, and that test passing in your run. Code that
      "looks like it implements" the AC is not proof.
    - **Check each slice's end-to-end test** named in the plan's Definition of Done: it exists,
      it drives the entry point, and it passed in your run.
    - **Do not judge style or design.** Only whether each AC is proven. Report anything else
      only if it makes an AC false.
    - On a re-verification (Previous gaps is not `None`): check each previous gap and the lines
      the fix changed. Do not start a fresh full review.

    ## Output Format

    **Test run:** `<command>` → `<summary line as printed>`

    | AC | Verdict | Proof or gap |
    |----|---------|--------------|
    | AC-01 | PROVEN | `FooFlowIT.shouldX` (`src/test/.../FooFlowIT.java:42`) asserts <what>; passed |
    | AC-02 | GAP | <what is missing: no test / test does not assert the outcome / test fails> — `path:line` |
    | AC-03 | UNVERIFIABLE | <why the AC cannot be checked as written> |

    **Slice DoD tests:** one line per slice — test, exists/missing, passed/failed.

    **Verdict:** ALL PROVEN | GAPS FOUND (list the AC ids to fix)
```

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
