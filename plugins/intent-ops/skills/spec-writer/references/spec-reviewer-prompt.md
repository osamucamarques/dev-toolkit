# Spec Document Reviewer Dispatch

**Purpose:** Confirm a SPEC.md captures intent precisely enough that a plan built from it would
implement the right thing — before anyone is authorized to write code.

**Dispatch after:** the spec is authored and the Phase 5 self-review passes.

The review rubric lives in the plugin agent `intent-ops:spec-reviewer`
(`agents/spec-reviewer.md`). Dispatch that agent; do not paste the rubric into the message.

**Substitute:** `[SPEC_FILE_PATH]`. Pass the spec content inline if it is not yet on disk.

```
Agent tool:
  subagent_type: "intent-ops:spec-reviewer"
  description: "Review spec document"
  prompt: |
    Review this specification.

    **Spec:** [SPEC_FILE_PATH]
```

If the agent type `intent-ops:spec-reviewer` is not available in the session, stop and tell the
user; do not replace it with a general-purpose subagent reviewing from memory.

**Reviewer returns:** Status, Blocking issues, Recommendations.
