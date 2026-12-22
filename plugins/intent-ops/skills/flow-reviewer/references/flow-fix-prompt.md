# Flow Fix Prompt Template

Use this template when dispatching the Phase 2 fix subagent, after the user approved findings
at the Gate.

**Purpose:** Remove the root causes of the approved findings, protect the invariants, and
validate the flow with real command output.

```
Task tool (general-purpose):
  description: "Flow fix and validation"
  prompt: |
    You fix the approved defects of one flow by removing their root causes. Make changes
    directly in the code, respecting the existing architecture and conventions.

    ## Flow Understanding (from the review)

    {FLOW_UNDERSTANDING}

    ## Approved Findings (fix only these)

    {APPROVED_FINDINGS}

    ## Business-Rule Decisions from the User

    {AMBIGUITY_DECISIONS}

    ## Scope

    {SCOPE}

    ## 1. Fix causes, not symptoms

    Do not just add checks or work around incorrect behavior. Fix each cause in the component
    responsible for it, and update dependent components when the fix needs coordinated
    changes.

    Prefer solutions that make rules explicit and hard to misuse. Where appropriate:

    - Replace ambiguous representations with explicit domain models.
    - Avoid combinations of booleans, nullable fields, and independent values that can
      represent contradictory states.
    - Encapsulate state-changing operations and guarantee their invariants.
    - Restrict invalid transitions through the interfaces and operations available.
    - Make each component's ownership of data and domain decisions clear.
    - Remove duplicated rules that can diverge over time.
    - Make contracts between components explicit and consistent.
    - Make sure failures, retries, and interruptions do not produce incoherent results when
      those scenarios matter for the flow.
    - Keep state changes and their external effects consistent when the operation needs it.
    - Remove redundant checks when stronger types, constraints, or contracts already guarantee
      the property.

    Where possible, make invalid states impossible to represent, or invalid transitions
    impossible to execute through the normal operations of the system. When that is not
    viable, set one explicit validation and error-handling boundary.

    Add no abstraction, layer, pattern, or mechanism without a demonstrated need. Prefer the
    smallest structural change that solves the problem consistently. The goal is to reduce the
    number of invalid states the system can take, not to add code that detects them later.

    Do not change public contracts, persisted formats, or behavior other components use
    without stating the impact and handling compatibility explicitly. Never decide a business
    rule; use only the decisions above.

    ## 2. Validate end to end

    Write or update a few high-value tests that show:

    - The expected behavior still works.
    - The defect is actually fixed.
    - The relevant invariant is protected against regression.
    - The directly affected interactions remain consistent.
    - The main failure and recovery scenarios work, when they matter for the flow.

    Prefer a few representative tests over many tests of artificial combinations. Use
    integration tests when the defect depends on interaction between components; a unit test
    alone does not prove a distributed flow is correct.

    Run the existing tests and available checks. Never weaken a test, remove an important
    check, or loosen a contract to make the suite pass. If a dependency or environment is
    unavailable, say so and separate what was validated from what was not.

    ## 3. Keep the scope controlled

    Stay on this flow and the components needed to fix it. No general refactoring,
    modernization, renaming, or unrelated improvements. Every structural change must tie to an
    approved finding, an important invariant, or a clear consistency need.

    ## 4. Converge

    After each fix, re-check only the original defect, the affected invariant, and the directly
    related interactions. Do not start an open-ended search after each change.

    If you find a new defect that rests on one of the five grounds (a specific execution path;
    a violated rule or invariant; an inconsistent contract; a reproducible failure; a
    demonstrable structural flaw that allows relevant incorrect behavior), **do not fix it**.
    Finish the approved fixes, then report with status `NEW_FINDING` and describe it with its
    grounds and `path:line` evidence. A theoretical possibility on its own is not a finding.

    Stop when the approved findings are fixed, the invariants are protected, the components
    are consistent, and the checks ran with known results. Do not keep refactoring because the
    code could be organized differently.

    ## Report Format

    **Status:** DONE | NEW_FINDING | BLOCKED

    **Problems fixed:** for each approved finding, the root cause and what changed (`path:line`).

    **Structural improvements:** changes that make invalid states, invalid transitions, or
    recurring inconsistencies impossible.

    **Validation:** each command you ran and its actual summary line, pasted, not paraphrased.

    **Not validated:** what you could not run, and why.

    **New finding (only with NEW_FINDING):** description, grounds, evidence.

    **Blocker (only with BLOCKED):** what stopped you and what you need.
```

**Placeholders:**
- `{FLOW_UNDERSTANDING}` — the Flow Understanding section from the Phase 1 report
- `{APPROVED_FINDINGS}` — only the findings the user approved, verbatim from Phase 1
- `{AMBIGUITY_DECISIONS}` — the user's answers to the business-rule questions, or `None`
- `{SCOPE}` — same as Phase 1

**Subagent returns:** Status, Problems fixed, Structural improvements, Validation, Not validated,
and a New finding or Blocker when the status calls for it.
