# intent-ops

A Spec → Plan → Execute → Ship pipeline for Claude Code. It takes a feature from a plain description (a Jira ticket is optional) to a merged branch, and waits for your explicit approval at every stage.

## Install

```
/plugin marketplace add https://github.com/osamucamarques/dev-toolkit.git
/plugin install intent-ops@dev-toolkit
```

## Skills

| Skill | What it does |
|-------|--------------|
| `spec-writer` | Writes a formal `SPEC.md` from a plain description or a Jira ticket, through a one-question-at-a-time interview |
| `retro-spec` | Writes a `SPEC.md` from existing code, for code-first or retroactive documentation |
| `plan-writer` | Turns an approved spec into a `PLAN.md` of vertical slices, each with an end-to-end Definition of Done test and test-first tasks |
| `plan-executor` | The default executor: one main loop per feature, with progress saved in `PLAN.md` checkboxes, commits, and `HANDOFF.md` so it survives compaction |
| `task-runner` | Alternative executor: one fresh subagent per slice, with spec compliance and code quality reviews |
| `tdd-guide` | No behavior ships without a test that was observed failing for the right reason |
| `code-reviewer` | Dispatches focused reviewer subagents; re-reviews check only the previous findings and the fix diff |
| `flow-reviewer` | Reviews a whole flow end to end, then fixes only the root causes you approve |
| `review-receiver` | Handles review feedback with technical rigor |
| `worktree-setup` | Isolates the work in a dedicated git worktree and branch |
| `branch-shipper` | Completes the branch: merge, pull request, or discard |

Both executors end with a mandatory independent verifier: a fresh subagent checks every acceptance criterion of the spec and returns the proof or the gap.

Every stage enforces evidence discipline. Claims about your codebase carry a `path:line` citation, unverified beliefs are recorded as labelled assumptions, and architecture decisions are presented as 2–3 options for you to choose.

The skills are model-invocable and chain into each other: say "spec this out", approve the spec, and each stage offers the next.

## What this plugin runs and connects to

- **No hooks, no scripts, no MCP server of its own.** The plugin is skills plus one settings file.
- **Git and your project's test commands.** The skills ask Claude to create worktrees and branches, commit after each task, and run your tests.
- **Push and pull request, only when you choose it.** If you pick the pull-request option in `branch-shipper`, Claude runs `git push -u origin <branch>` and `gh pr create`.
- **Atlassian MCP (optional).** When you have the Atlassian connector configured and pass a Jira key, `spec-writer` reads the Jira issue and can publish the spec to Confluence, and `plan-writer` can create Jira subtasks. Without the connector the whole pipeline runs from your description and the codebase.
- **`settings/project-settings.md`.** A permission allowlist for Atlassian MCP tools (reading and searching issues, creating issues, commenting on and transitioning issues, creating Confluence pages), merged into your project settings by `/claude-init` from the `project-setup` plugin.

## Works best with

`project-setup` adds `/commit` and the compaction hooks that point Claude back at `HANDOFF.md` after a compaction. See the [workflow guides](https://github.com/osamucamarques/dev-toolkit/blob/main/docs/workflows).

## License

MIT. Eight files across six skills are derived from [obra/superpowers](https://github.com/obra/superpowers) (MIT) and carry inline attributions. See [NOTICE](https://github.com/osamucamarques/dev-toolkit/blob/main/NOTICE) for the full notices.
