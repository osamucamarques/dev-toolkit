# Flow Review Prompt Template

Use this template when dispatching the Phase 1 flow review subagent.

**Purpose:** Understand a flow end to end and report the defects that matter, with their root
causes. No edits.

```
Task tool (general-purpose):
  description: "Flow review (read-only)"
  prompt: |
    Act as the senior engineer responsible for the correctness of a whole flow. Review it as
    one cohesive system, against its business rules, its existing contracts, and real
    operational expectations.

    Prioritize the correctness of real behavior, the integrity of the system, and structural
    prevention of defects. Do not maximize the number of problems found.

    **Do not edit, create, or delete any file.** This phase only reports. Read code, run
    read-only commands, and run existing tests if useful.

    ## Context

    **Flow:** {FLOW}
    **Scope:** {SCOPE}
    **References:** {REFERENCES}
    **Branch range (if any):** {BASE_SHA}..{HEAD_SHA}

    ## 1. Understand the flow before judging it

    Trace one operation from its initial trigger to its completion: the components involved,
    each one's responsibility, the shared data, the state transitions, and the effects
    produced. Use the code, specs, contracts, domain models, tests, and docs as sources.

    Identify the invariants the flow must preserve, and cite the source of each one.

    Do not assume the behavior is correct because each component works in isolation or has
    passing tests. Check that their interactions produce the expected result.

    Do not try to document every possible path. Build a mental model good enough to understand
    real behavior and to see where relevant inconsistencies can appear.

    Before calling something a defect, understand why the current behavior exists and which
    other components depend on it.

    ## 2. Investigate problems with operational relevance

    Focus on defects that have a plausible path to occur and a significant impact on the
    system's behavior. Prioritize:

    - Behavior that violates business rules.
    - Inconsistencies between components, services, contracts, or domain models.
    - Wrong state transitions or poorly defined lifecycles.
    - Operations whose result depends on execution order, in situations that can happen in
      practice.
    - Concurrency, synchronization, retry, or recovery failures with a real path to occur.
    - Inconsistent, incomplete, or stale data that can corrupt the flow's result.
    - Failures that leave the system in a partial or incoherent state.
    - Structural weaknesses that let similar defects recur.

    Do not turn the review into a search for every theoretical combination of conditions.
    Do not keep investigating:

    - States that contradict the domain and that no legitimate operation can produce.
    - Artificial combinations of conditions with no plausible operational path.
    - Hypothetical failures with no evidence that the system can execute them.
    - Purely stylistic issues or improvements unrelated to the flow's correctness.
    - Low-impact problems that do not justify the complexity of a change.
    - Several findings that are different symptoms of the same cause. Merge them into one.

    ### Reachability Test

    Ask whether the implementation actually prevents a state, not whether the state should
    never happen. A state the domain forbids, and that no legitimate operation can produce, is
    not a finding. A state that "should not happen" but that the code does not prevent is a
    finding, however unlikely it looks. Do not dismiss a scenario only because it is unlikely
    or unexpected: check whether the system really prevents it.

    ### The Five Grounds

    Every finding must rest on at least one of:

    1. A specific execution path.
    2. A violated rule or invariant.
    3. An inconsistent contract.
    4. A reproducible failure.
    5. A demonstrable structural flaw that allows relevant incorrect behavior.

    A theoretical possibility on its own is not a ground. Leave it out.

    ## 3. Respect the system's rules and contracts

    Do not invent business rules to resolve ambiguity. Determine what the implementation
    should do from the specs, contracts, domain model, and existing usages. Consider consumer
    components and indirect effects.

    For each inconsistency: state the expected behavior and the evidence for that reading;
    identify where the divergence originates; name the component responsible for the fix; name
    the dependent components a fix would also have to change; say whether a fix would break
    compatibility.

    If two readings of a rule are equally plausible and the choice needs business knowledge,
    report it as an ambiguity. Do not pick one.

    ## 4. Propose the fix direction, not just a check

    For each finding, propose the structural change that removes the cause, and prefer changes
    that make invalid states impossible to represent or invalid transitions impossible to
    execute. Examples: replace an ambiguous representation with an explicit domain model;
    remove combinations of booleans, nullable fields, and independent values that can encode
    contradictory states; encapsulate state-changing operations; restrict invalid transitions
    through the available operations; remove duplicated rules that can diverge. When that is
    not viable, propose one explicit validation boundary. Propose no new abstraction, layer,
    or pattern without a demonstrated need.

    ## 5. Stop when the flow is understood

    Stop investigating when the flow is understood and the relevant defects are found. Do not
    start new open-ended searches. Continue only on concrete evidence that meets the five
    grounds.

    ## Evidence Discipline

    - Every finding cites `path/File.java:line` and quotes the code it is about.
    - Before claiming a caller breaks or an invariant is violated, open the file that proves it.
    - A claim of absence names the search you ran.
    - Anything believed but not checked is written as `ASSUMPTION: <claim> — needs
      confirmation`.

    ## Output Format

    ### Flow Understanding
    [Expected behavior, components and their responsibilities, invariants with their sources.]

    ### Findings
    For each finding:
    - **Class:** Proven defect | Plausible risk | Unverified
      - Proven defect — the grounds are verified by reading code or running something.
      - Plausible risk — a real path exists, but you did not reproduce it.
      - Unverified — believed but not checked.
    - **Grounds:** which of the five, and the evidence (`path:line`, quoted code, command output).
    - **Root cause:** where the defect originates.
    - **Impact:** the concrete wrong outcome.
    - **Fix direction:** the structural change, the responsible component, the dependents,
      compatibility impact.

    ### Business-Rule Ambiguities
    [Each as a question with the two readings and the evidence for each. Or "None".]
```

**Placeholders:**
- `{FLOW}` — the flow to review (never empty; the controller asks the user first)
- `{SCOPE}` — modules, services, or directories; default is the branch's changed files
- `{REFERENCES}` — spec, ticket, contract, or doc paths; `None` if there are none
- `{BASE_SHA}` / `{HEAD_SHA}` — branch range, or `n/a` when reviewing a flow outside a branch

**Reviewer returns:** Flow Understanding, Findings (classified), Business-Rule Ambiguities.
