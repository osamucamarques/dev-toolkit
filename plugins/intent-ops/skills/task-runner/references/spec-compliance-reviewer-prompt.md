# Spec Compliance Reviewer Prompt Template

Use this template when dispatching a spec compliance reviewer subagent.

**Purpose:** Verify the implementer built exactly what was requested — nothing more, nothing less.

**Dispatch after:** The implementer reports DONE or DONE_WITH_CONCERNS.
**Dispatch before:** Code quality review (spec compliance must pass first).

The reviewer's instructions live in the plugin agent `intent-ops:spec-compliance-reviewer`
(`agents/spec-compliance-reviewer.md`). Dispatch that agent with the values below; do not paste the instructions
into the message.

```
Agent tool:
  subagent_type: "intent-ops:spec-compliance-reviewer"
  description: "Spec compliance review for Slice N"
  prompt: |
    ## What Was Requested

    [FULL TEXT of the slice — Delivers line, Definition of Done, and every task in it]

    ## What the Implementer Reports

    [Implementer's status report — what they claim to have built]
```

If the agent type `intent-ops:spec-compliance-reviewer` is not available in the session, stop and tell the user;
do not replace it with a general-purpose subagent working from memory.
