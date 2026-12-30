# Code Reviewer Prompt Template

> **Attribution.** Derived from [`requesting-code-review/code-reviewer.md`](https://github.com/obra/superpowers/blob/main/skills/requesting-code-review/code-reviewer.md) in [obra/superpowers](https://github.com/obra/superpowers) by **Jesse Vincent**, licensed under [MIT](https://github.com/obra/superpowers/blob/main/LICENSE).
> **Changes made:** Substantially expanded: adds the CLAUDE.md progressive-disclosure audit, a git-history pass, and Java standards checks.

Use this template when dispatching a code reviewer subagent.

**Purpose:** Review completed work against requirements and code quality standards before issues cascade.

The reviewer's instructions live in the plugin agent `intent-ops:change-reviewer`
(`agents/change-reviewer.md`). Dispatch that agent with the values below; do not paste the instructions
into the message.

```
Agent tool:
  subagent_type: "intent-ops:change-reviewer"
  description: "Review code changes"
  prompt: |
    DESCRIPTION: {DESCRIPTION}
    PLAN_OR_REQUIREMENTS: {PLAN_OR_REQUIREMENTS}
    BASE_SHA: {BASE_SHA}
    HEAD_SHA: {HEAD_SHA}
```

If the agent type `intent-ops:change-reviewer` is not available in the session, stop and tell the user;
do not replace it with a general-purpose subagent working from memory.

**Placeholders:**
- `{DESCRIPTION}` — brief summary of what was built
- `{PLAN_OR_REQUIREMENTS}` — task text, plan file path, or spec section
- `{BASE_SHA}` — starting commit
- `{HEAD_SHA}` — ending commit

**Reviewer returns:** Change Summary, Strengths, Issues (Critical / Important / Minor), Assessment

**The reviewer additionally:** reads the `CLAUDE.md` Document Map and progressively loads only
the referenced guideline files relevant to the diff, summarizes the change, audits it for
CLAUDE.md compliance, scans changed lines for introduced bugs, and uses git blame/history to
catch context-based regressions.
