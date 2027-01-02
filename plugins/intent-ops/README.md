# intent-ops

A Spec → Plan → Execute → Ship pipeline for Claude Code. It takes a feature from a plain description (a Jira ticket is optional) to a merged branch, and waits for your explicit approval at every stage.

## Skills

| Skill | What it does |
|-------|--------------|
| `spec-writer` | Writes a formal `SPEC.md` from a plain description or a Jira ticket, through a one-question-at-a-time interview |
| `retro-spec` | Writes a `SPEC.md` from existing code, for code-first or retroactive documentation |
| `plan-writer` | Turns an approved spec into a `PLAN.md` of vertical slices, each with an end-to-end Definition of Done test and test-first tasks |
| `plan-executor` | The default executor: one main loop per feature, with progress saved in `PLAN.md` checkboxes, commits, and `HANDOFF.md`, so work can resume from disk after a compaction |
| `task-runner` | Alternative executor: one fresh subagent per slice, with spec compliance and code quality reviews |
| `tdd-guide` | No behavior ships without a test that was observed failing for the right reason |
| `code-reviewer` | Dispatches focused reviewer subagents; re-reviews check only the previous findings and the fix diff |
| `flow-reviewer` | Reviews a whole flow end to end, then fixes only the root causes you approve |
| `review-receiver` | Handles review feedback with technical rigor |
| `worktree-setup` | Isolates the work in a dedicated git worktree and branch |
| `branch-shipper` | Completes the branch: merge, pull request, or discard |

Both executors end with a mandatory independent verifier: a fresh subagent checks every acceptance criterion of the spec and returns the proof or the gap.

## Agents

The reviewers, the verifier, the two readers of `plan-writer` and the release checker are plugin agents, dispatched by the skills above. They cannot edit files with `Edit` or `Write`. `slice-implementer` writes the code of one slice and keeps every tool. `step-runner` has six tools and a short prompt, so each mechanical step of the workflow starts with about a third of the context of a general-purpose agent. All of them inherit the session model.

| Agent | Dispatched by |
|-------|---------------|
| `spec-reviewer` | `spec-writer`, before the spec reaches you |
| `retro-spec-reviewer` | `retro-spec`, before the spec reaches you |
| `change-reviewer` | `code-reviewer`, and `task-runner` after each slice |
| `spec-compliance-reviewer` | `task-runner` after each slice |
| `ac-verifier` | `plan-executor` and `task-runner`, at the end |
| `flow-auditor` | `flow-reviewer`, for the read-only review |
| `codebase-researcher` | `plan-writer`, for the codebase pre-read: answers with `path:line` or says what it could not verify |
| `impact-analyst` | `plan-writer`, for the impact analysis; it also searches the sibling repositories of the workspace for consumers of what the change touches |
| `release-checker` | `branch-shipper`, after the tests pass: data migrations, contracts consumed in this and other repositories, configuration, the deploy risks the plan listed, unfinished work and rollback |
| `slice-implementer` | `task-runner` and the `run-slices` workflow, once per slice and again for each fix |
| `step-runner` | the `run-slices` workflow, for the steps that only run commands and edit the plan and `HANDOFF.md` |
| `trace-analyst` | the `analyze-traces` workflow, to find the failures that repeat across runs |

## Workflows

`/intent-ops:run-slices docs/plans/<file>.md` runs the same slice loop as `task-runner` as a Claude Code workflow, with the order of the stages, the scoped re-reviews and the 3-round cap in a script (`workflows/run-slices.js`).

- Per slice: implementer, a check that runs the Definition of Done and the full suite, spec compliance review, code quality review, a red check, then the boxes in PLAN.md and `HANDOFF.md`. At the end, the verifier checks every acceptance criterion.
- It asks nothing while it runs. When a decision is yours (implementer blocked, 3 failed rounds, an acceptance criterion that cannot be verified, an open plan assumption, the default branch, a dirty tree) it stops and returns the reason. A new run resumes from the PLAN.md checkboxes.
- The red check runs the tests each commit added against the production code from before that commit, and reports a test that passes there as a warning. It does not fail the slice.
- After the verification, `release-checker` reads the whole branch. Its risks come back in the result and do not block: you decide what to fix.
- Every run that reaches the slices, complete or stopped, writes a trace to `~/.claude/intent-ops/deliveries/<repository>/<UTC time>.json`: what the run measured (slices closed, failed rounds per stage, verifications, acceptance criteria proven, the reason of a stop) and what its agents said (the findings of each failed round, verification gaps, test-first warnings, the implementer's assumptions and concerns, release risks). `{"plan": "<path>", "records_dir": "<directory>"}` puts it elsewhere.
- Slices run one at a time. It does not create the branch, push, or merge.
- Every agent inherits the session model. `/intent-ops:run-slices {"plan": "<path>", "mechanical_model": "haiku"}` moves the steps that only run commands and copy text (preflight, checks, slice close) to another model; the implementer, the reviewers and the verifier stay on the session model. It is off by default.
- Add the edit, test and `git` commands the agents need to your allow rules before starting, or the run pauses on each permission prompt.

`/intent-ops:analyze-traces` learns from the traces of a repository (`workflows/analyze-traces.js`).

- It stops unless the repository has at least 10 traces from at least 2 plans (`{"min_traces": <n>}` changes the first number). The count is code, not an instruction.
- Five `trace-analyst` agents read the traces in parallel, one per kind of failure: spec compliance, code quality, check and verification, tests and release, stops and assumptions.
- A failure counts as a pattern only when it shows in at least 3 traces of at least 2 plans. The script counts this from the trace files, not from what the reader claims.
- One agent turns the patterns into proposals: the text to add to your project rules, a change in how specs and plans are written, or a suggestion for an agent or skill of this plugin.
- It edits nothing. You approve each proposal before anything changes.

Every stage enforces evidence discipline. Claims about your codebase carry a `path:line` citation, unverified beliefs are recorded as labelled assumptions, and architecture decisions are presented as 2–3 options for you to choose.

The skills are model-invocable and chain into each other: say "spec this out", approve the spec, and each stage offers the next.

## What this plugin runs and connects to

- **No hooks, no scripts, no settings, no MCP server of its own.** The plugin is skills, agents and two workflow scripts. It grants no permissions: Claude asks before each action that needs one, and you decide what to allow.
- **One file per workflow run, on your machine.** `run-slices` writes a trace of each run under `~/.claude/intent-ops/deliveries/`, outside your repository. It holds what the reviewers, the verifier and the implementer said about your code, with file paths. Nothing sends it anywhere; delete the directory to remove the traces.
- **Git and your project's test commands.** The skills ask Claude to create worktrees and branches, commit after each task, and run your tests.
- **Push and pull request, only when you choose it.** If you pick the pull-request option in `branch-shipper`, Claude runs `git push -u origin <branch>` and `gh pr create`.
- **Atlassian MCP (optional).** When you have the Atlassian connector configured and pass a Jira key, `spec-writer` reads the Jira issue and can publish the spec to Confluence, and `plan-writer` can create Jira subtasks. Without the connector the whole pipeline runs from your description and the codebase.

## Usage

The plugin works on its own. Step-by-step guides are in the [workflow guides](https://github.com/osamucamarques/dev-toolkit/blob/main/docs/workflows).

## License

MIT. Eight files across six skills are derived from [obra/superpowers](https://github.com/obra/superpowers) (MIT) and carry inline attributions. See [NOTICE](https://github.com/osamucamarques/dev-toolkit/blob/main/NOTICE) for the full notices.
