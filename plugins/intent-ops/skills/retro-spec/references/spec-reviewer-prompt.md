# Retro Spec Document Reviewer Prompt Template

**Purpose:** Confirm a retroactively written SPEC.md states *intent* rather than paraphrasing the
code it was derived from, and that every divergence from the implementation is disclosed.

**Dispatch after:** the spec is authored and the Phase 5 self-review gate passes.

**Substitute:** `[SPEC_FILE_PATH]`. Pass the spec content inline if it is not yet on disk.

The reviewer's instructions live in the plugin agent `intent-ops:retro-spec-reviewer`
(`agents/retro-spec-reviewer.md`). Dispatch that agent with the values below; do not paste the instructions
into the message.

```
Agent tool:
  subagent_type: "intent-ops:retro-spec-reviewer"
  description: "Review retro spec document"
  prompt: |
    Review this retroactive specification.

    **Spec:** [SPEC_FILE_PATH]
```

If the agent type `intent-ops:retro-spec-reviewer` is not available in the session, stop and tell the user;
do not replace it with a general-purpose subagent working from memory.

**Reviewer returns:** Status, Blocking issues, Undisclosed divergence, Recommendations.
