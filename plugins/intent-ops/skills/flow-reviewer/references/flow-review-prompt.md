# Flow Review Prompt Template

Use this template when dispatching the Phase 1 flow review subagent.

**Purpose:** Understand a flow end to end and report the defects that matter, with their root
causes. No edits.

The reviewer's instructions live in the plugin agent `intent-ops:flow-auditor`
(`agents/flow-auditor.md`). Dispatch that agent with the values below; do not paste the instructions
into the message.

```
Agent tool:
  subagent_type: "intent-ops:flow-auditor"
  description: "Flow review (read-only)"
  prompt: |
    FLOW: {FLOW}
    SCOPE: {SCOPE}
    REFERENCES: {REFERENCES}
    BASE_SHA: {BASE_SHA}
    HEAD_SHA: {HEAD_SHA}
```

If the agent type `intent-ops:flow-auditor` is not available in the session, stop and tell the user;
do not replace it with a general-purpose subagent working from memory.

**Placeholders:**
- `{FLOW}` — the flow to review (never empty; the controller asks the user first)
- `{SCOPE}` — modules, services, or directories; default is the branch's changed files
- `{REFERENCES}` — spec, ticket, contract, or doc paths; `None` if there are none
- `{BASE_SHA}` / `{HEAD_SHA}` — branch range, or `n/a` when reviewing a flow outside a branch

**Reviewer returns:** Flow Understanding, Findings (classified), Business-Rule Ambiguities.
