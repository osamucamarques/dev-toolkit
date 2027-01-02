# dev-toolkit

[![Claude Code Marketplace](https://img.shields.io/badge/Claude%20Code-Marketplace-6C3EF5?logo=anthropic&logoColor=white)](https://github.com/osamucamarques/dev-toolkit)
[![skills.sh](https://skills.sh/b/osamucamarques/dev-toolkit)](https://skills.sh/osamucamarques/dev-toolkit)

Take a feature from intent to merged branch in Claude Code without losing the thread: a formal spec, a plan of vertical slices, test-first execution, and an independent check of every acceptance criterion — with your approval required at every stage.

Three plugins, installable together or on their own:

- **[`intent-ops`](plugins/intent-ops/)** — the Spec → Plan → Execute → Ship pipeline. Works from a plain description; a Jira ticket is optional. Progress lives in `HANDOFF.md`, so a context compaction resumes from disk, not from the summary. Claims about your codebase carry a `path:line` citation, and unverified beliefs are written down as labelled assumptions.
- **[`project-setup`](plugins/project-setup/)** — workspace tools for any language: a 7-file codebase knowledge base, `CLAUDE.md` initialization and sync, conventional commits, and compaction hooks.
- **[`java-code-standards`](plugins/java-code-standards/)** — a Java coding standard Claude applies on every change: design check, class complexity limits, coupling analysis, and JaCoCo-driven test generation.

Some skills are derived from other open-source projects; attributions are in [License](#license) and [NOTICE](NOTICE).

---

## Installing Plugins

### Step 1 — add or update the marketplace

First time (one-time per machine):

```
/plugin marketplace add https://github.com/osamucamarques/dev-toolkit.git
```

Already added — pull the latest:

```
/plugin marketplace update dev-toolkit
```

### Step 2 — install plugins into your project

```
/plugin install project-setup@dev-toolkit
/plugin install java-code-standards@dev-toolkit
/plugin install intent-ops@dev-toolkit
```

Run these commands inside the target project's Claude Code session. For non-Java projects, skip `java-code-standards`.

### Alternative — skills only, via the skills CLI

```
npx skills add osamucamarques/dev-toolkit
```

This installs the skills only. The `/claude-init` and `/commit` commands, the compaction hooks, the `code-standard.md` rule, and the plugin settings ship only with the plugins, so use the marketplace install above for the full workflow.

### Skill activation

Skills activate automatically when Claude detects a matching user prompt. See each skill's `description` frontmatter for trigger conditions.

Claude Code does not load a plugin's `rules/` directory itself. `/claude-init` copies each installed plugin's `rules/*.md` into the project's `.claude/rules/`, where they load whenever Claude works with files matching the rule's `paths` glob.

---

## Developer Workflows

Step-by-step guides for using the plugin stack from first setup through shipping:

| Language / Stack | Workflow |
|-----------------|---------|
| Java / Spring Boot | [docs/workflows/java.md](docs/workflows/java.md) |
| Node.js, Python, Go, Rust | [docs/workflows/other-languages.md](docs/workflows/other-languages.md) |

**At a glance — Java:**
1. Add marketplace (one-time): `/plugin marketplace add https://github.com/osamucamarques/dev-toolkit.git`
2. Install plugins: `/plugin install project-setup@dev-toolkit` + `java-code-standards` + `intent-ops`
3. `/claude-init` — create or sync `CLAUDE.md`
4. `/project-setup:codebase-mapping` — map the codebase into `docs/codebase/`, restart session
5. `Spec out PROJ-1234` → approve → `Write the implementation plan` → approve → `Execute the plan`
6. `/commit` → `Ship this`

**At a glance — Other languages:**
1. Add marketplace (one-time): `/plugin marketplace add https://github.com/osamucamarques/dev-toolkit.git`
2. Install plugins: `/plugin install project-setup@dev-toolkit` + `intent-ops`
3. `/claude-init` → `/project-setup:codebase-mapping` → restart
4. Same spec → plan → execute → ship cycle, without java-code-standards

---

## Available Plugins

| Plugin | Category | Skills | Description |
|--------|----------|--------|-------------|
| [`intent-ops`](plugins/intent-ops/) | product-engineering | `spec-writer` `retro-spec` `plan-writer` `plan-executor` `task-runner` `tdd-guide` `code-reviewer` `flow-reviewer` `worktree-setup` `branch-shipper` `review-receiver` | Full Spec → Plan → Execute → Ship pipeline. Produces SPEC.md from a plain description or a Jira ticket (or from existing code via `retro-spec`), PLAN.md from specs, and executes it in a single main loop by vertical slices, with state persisted in `HANDOFF.md` so it survives compaction and a mandatory independent AC verifier at the end (or one subagent per slice with two-stage review). Evidence discipline throughout: cited claims, labelled assumptions, and architecture decisions offered as options rather than announced. Atlassian MCP is optional (enables Jira/Confluence sync). |
| [`project-setup`](plugins/project-setup/) | workspace | `codebase-mapping` `docs-writer` | Language-agnostic workspace tools: codebase documentation, documentation writing with an editing pass that cuts sentences carrying no fact, project initialization, and conventional commit generation. The settings it installs turn off the agent credit line in commits and pull requests (`attribution`). The `CLAUDE.md` it writes includes Compaction Survival, Change Discipline, and Evidence Discipline sections, synced idempotently on later runs. Ships compaction hooks: PreCompact saves a working-tree snapshot to `.claude/handoff-snapshot.md`, and SessionStart (`compact`) tells Claude to read it and `HANDOFF.md`. |
| [`java-code-standards`](plugins/java-code-standards/) | code-quality | `coding-guidelines` `cognitive-driven-development` `coupling-analysis` `coverage-driven-test-generation` | Coordinated set of four skills + one rule enforcing a consistent Java coding standard: per-change design check, ICP ≤ 7, balanced coupling, MC/DC JaCoCo coverage. |

---

## Plugin Catalogue

### intent-ops

Full Spec → Plan → Execute → Ship pipeline. Works from a plain feature description; a Jira story is optional and enriches the flow when present.

**Evidence discipline runs through every stage.** No skill asserts something about your codebase it has not read. A claim carries a `path:line` or the search that came back empty; anything believed but unverified is written as a labelled `ASSUMPTION:` and travels in the plan's own `## Assumptions` table until someone closes it; and no step is reported done without the command output that proves it. Architecture decisions are put to you as 2–3 options with trade-offs, one decision per message — never announced as already settled.

**`spec-writer`** — produces a formal `SPEC.md` from a plain description or a Jira ticket:
- Phase 0.1 — checks for an existing spec (`revise` / `rewrite` / `view`); detects code-first scenarios and redirects to `retro-spec`
- Phase 0–0.6 — context harvest (optional Jira harvest when a key is given, otherwise from the description + codebase), spec language selection, ubiquitous language glossary
- Phase 1–2.5 — scope assessment, Socratic DDD interview (one question at a time, ≥ 95% confidence), bounded context map
- Phase 3 — 2–3 design approaches with effort and risk estimates, presented only after context, outcomes, constraints, and out-of-scope are fully understood; an option that exists only to make another look good is a strawman and gets dropped rather than listed
- Requirements come from you or the ticket, never from the model's sense of what is obvious — an inferred acceptance criterion is presented as an inference and confirmed, and a ticket that is silent about error handling is an interview question rather than permission to design it
- Phase 4–5.5 — EARS/GEARS SPEC.md authoring (includes explicit Out of Scope section and optional Decisions and Deviations); self-review gate checks AC verifiability; sub-agent spec review
- Phase 6 — HARD-GATE: no implementation until explicit approval
- Phase 7 — saves to `docs/specs/` (key-prefixed filename when a Jira key is present, plain slug otherwise), optional Confluence sync when a ticket is linked

**`retro-spec`** — produces a `SPEC.md` from *existing code* (code-first or retroactive documentation):
- Discovers changed files from the feature branch diff
- Validates intent through a focused interview ("is this right?" not "what should it do?")
- Flags idempotency gaps and backward compat risks in Section 13
- Section 12 (Decisions and Deviations) documents intentional deviations separately from gaps
- Offers to generate a gap-fix plan if deviations are found

**`plan-writer`** — produces a `PLAN.md` from an approved `SPEC.md`:
- Phase 0.1 — checks for an existing plan before starting
- Phase 0.7 — codebase pre-read before the architecture interview: answers questions from code, only asks the user what the code cannot answer, and keeps an explicit list of what it could *not* close rather than guessing
- Phase 1.5 — impact analysis where every row carries its evidence; "no contract at risk" counts only when the search for consumers is named
- Architecture interview → file structure proposal → architecture gate → vertical slices, each with an end-to-end Definition of Done test, made of behavior-sized test-first tasks with fixed contracts
- The architecture gate presents 2–3 options per decision (invariant ownership, dependency direction, contract shape, failure boundaries) with pros, cons, effort and risk, recommends one, and waits — one decision per message, so a batched approval cannot hide the one you would have pushed back on
- Ships an `## Assumptions` table: what the plan could not verify, what it affects, and how to close it. Both executors resolve those rows before running the tasks that depend on them
- HARD-GATE: no execution until explicit approval; optional Jira subtask creation

**`plan-executor`** — the default executor: one main loop per feature:
- Executes slice by slice in the current session, keeping the decisions, failed attempts, and conventions found along the way
- After every task: commit, tick it in PLAN.md, update `HANDOFF.md` (position, decisions, lessons, next step) — so a compaction resumes from disk, not from the summary
- A slice closes only after its Definition of Done end-to-end test ran and its output was read
- Ends with a **mandatory independent AC verifier**: a fresh subagent with no session history checks every spec acceptance criterion and returns the proof (test, `path:line`, its own test run) or the gap

**`task-runner`** — one fresh subagent per slice (never per task):
- For when the main window is degrading or costly, or a weaker model needs a narrower scope; `plan-executor` can hand the remaining slices to it
- Per slice: implementer (carrying the `HANDOFF.md` lessons) → controller runs the DoD → spec compliance review → code quality review, loop until both pass or the 3-round cap is reached
- Treats an implementer's report as a claim, not a result; ends with the same mandatory verifier

**`run-slices` workflow** — the same slice loop as `task-runner`, with the control flow in a script (`/intent-ops:run-slices docs/plans/<file>.md`):
- A Claude Code workflow (`plugins/intent-ops/workflows/run-slices.js`) dispatches the agents; the order of the stages, the scoped re-reviews and the 3-round cap are code, not instructions a model follows
- Per slice: `slice-implementer` → a check that runs the Definition of Done and the full suite and reads the commits → `spec-compliance-reviewer` → `change-reviewer` → an agent that ticks the boxes in PLAN.md and rewrites `HANDOFF.md`; then `ac-verifier` over every acceptance criterion
- Asks nothing while it runs. When a decision is yours (implementer blocked, round cap reached, unverifiable acceptance criterion, open plan assumption, default branch, dirty tree) it stops and returns the reason; a new run resumes from the PLAN.md checkboxes, and a slice that already has commits but no ticks goes straight to its check and reviews
- A plan with open assumptions runs only when you pass the facts that close them: `/intent-ops:run-slices {"plan": "<path>", "assumptions": "A1: <fact>"}`
- Slices run one at a time. It does not create the branch, push, or merge
- Every agent inherits the session model. `{"plan": "<path>", "mechanical_model": "haiku"}` moves the steps that only run commands and copy text (preflight, checks, slice close) to another model; the implementer, the reviewers and the verifier stay on the session model. It is off by default: in two pairs of runs on a two-slice plan it cut the cost, and in one of them the cheaper model reported a problem that was none
- After the verification, `release-checker` reads the whole branch. Its risks come back in the result and do not block: you decide what to fix
- Every run that reaches the slices, complete or stopped, writes a trace to `~/.claude/intent-ops/deliveries/<repository>/<UTC time>.json`: what the run measured (slices closed, failed rounds per stage, verifications, acceptance criteria proven, the reason of a stop) and what its agents said (the findings of each failed round, verification gaps, test-first warnings, the implementer's assumptions and concerns, release risks). The file is outside the repository and is never committed; `{"plan": "<path>", "records_dir": "<directory>"}` puts it elsewhere. It holds no token or cost figure and not the full transcripts

**`analyze-traces` workflow** — learns from the traces of a repository (`/intent-ops:analyze-traces`):
- Stops unless the repository has at least 10 traces from at least 2 plans (`{"min_traces": <n>}` changes the first number). The count is code, not an instruction
- Five `trace-analyst` agents read the traces in parallel, one per kind of failure: spec compliance, code quality, check and verification, tests and release, stops and assumptions
- A failure counts as a pattern only when it shows in at least 3 traces of at least 2 plans; the script counts this from the trace files, not from what the reader claims
- One agent turns the patterns into proposals: the text to add to the project rules, a change in how specs and plans are written, or a suggestion for an agent or skill of the plugin, each with the number in the traces that should move
- It edits nothing. You approve each proposal before anything changes
- Before a slice closes, a red check runs the tests each commit added against the production code from before that commit. A test that passes there is reported as a warning in `HANDOFF.md` and in the result; it does not fail the slice
- LIMITATION: the red check shows that a test can fail, not that it was written first, and in a compiled language a test of a method that did not exist yet is reported as not runnable. Use `plan-executor` when you want to watch the red-green cycles

**`flow-reviewer`** — reviews a whole flow, trigger to completion, as one system:
- Phase 1 is read-only: traces the flow, lists its invariants with sources, and reports only findings that rest on one of five grounds (execution path, violated invariant, inconsistent contract, reproducible failure, demonstrable structural flaw), each classed as proven, plausible, or unverified
- Gate: you choose which findings to fix and settle any business-rule ambiguity; the skill never decides one
- Phase 2 fixes the approved root causes, preferring changes that make invalid states impossible over added checks, then validates with real test output
- Offered by `plan-executor` and `task-runner` after the AC verifier, before `branch-shipper`; also runs on any existing flow

The review loops converge: a re-review checks only the previous findings and the fix diff, and after 3 failed rounds on one slice (or one verification) the executor stops and asks you. The spec review in `spec-writer` and `retro-spec` has the same 3-round cap.

**`tdd-guide`**, **`code-reviewer`**, **`worktree-setup`**, **`branch-shipper`**, **`review-receiver`** — supporting skills. All `intent-ops` skills are model-invocable, so the pipeline chains itself: each stage invokes the next with the Skill tool once you approve the handoff (spec → plan → executor → worktree → verifier → flow review or ship). Every approval gate stays: specs, plans, workspace creation, executor choice, and the integration option are always your call.

Each authoring skill has a multi-pass reviewer. The spec and retro-spec reviewers are the plugin agents `spec-reviewer` and `retro-spec-reviewer`, dispatched before the spec reaches you; the plan reviewer is a prompt in `plan-writer`'s `references/`, used as a self-check or dispatched to a subagent for an independent read. The plan reviewer works in three passes (task and slice mechanics, cross-task coherence, coverage against the spec); the spec reviewer in four (EARS/GEARS structure, ubiquitous language, internal consistency, scope); the retro-spec reviewer targets circularity — *if the implementation were deleted, would this requirement still say what to build and why?* All three require a quoted line for every blocking finding: an objection you cannot quote is a preference, and preferences do not block.

**Agents.** The reviewers and the verifier are plugin agents in `plugins/intent-ops/agents/`, dispatched by the skills: `spec-reviewer` (`spec-writer`), `retro-spec-reviewer` (`retro-spec`), `change-reviewer` (`code-reviewer`, and `task-runner` after each slice), `spec-compliance-reviewer` (`task-runner`), `ac-verifier` (both executors, at the end), `flow-auditor` (`flow-reviewer` Phase 1), `codebase-researcher` and `impact-analyst` (`plan-writer`, for the codebase pre-read and the impact analysis, so the files they read stay out of the main window; the analyst also searches the sibling repositories of the workspace for consumers of what the change touches), and `release-checker` (`branch-shipper`, after the tests pass: data migrations, contracts consumed elsewhere, configuration, the deploy risks the plan listed, unfinished work and rollback). They have no `Edit` or `Write` tool. `slice-implementer` (`task-runner` and the `run-slices` workflow) writes the code of one slice and keeps every tool. `trace-analyst` reads the traces for the `analyze-traces` workflow and edits nothing. `step-runner` carries out the steps of the `run-slices` workflow that only run commands and edit the plan and `HANDOFF.md`; its short prompt and few tools make each of those steps start with about a third of the context of a general-purpose agent. All twelve inherit the session model; a skill stops and tells you when its agent is not available.

**Optional:** Atlassian MCP — only needed for Jira harvest, subtask creation, and Confluence sync. The full pipeline runs without it.

---

### java-code-standards

Four coordinated skills + one rule. The three code skills must always be used together when writing or changing Java code:

| Skill | Purpose |
|-------|---------|
| `coding-guidelines` | Behavioral rules (think before coding, simplicity first, surgical changes, goal-driven execution), the design check on every change (one home per piece of knowledge, deep modules, information hiding, reversibility, and the named refactoring for each smell; untouched smells are reported as Design notes), and the Definition of Done |
| `cognitive-driven-development` | Measures ICP per class: ≤ 7 ideal, 8–9 tolerated only when the Abstraction Gate rejects decomposition, ≥ 10 hard block; guides refactoring strategies |
| `coupling-analysis` | Three-dimensional coupling model (strength × distance × volatility); classifies Intrusive / Functional / Model / Contract coupling |
| `coverage-driven-test-generation` | JaCoCo XML analysis → MC/DC JUnit 5 + Mockito test generation with boundary values; real objects, mocks only for infrastructure (DB, HTTP, messaging, disk, external SDKs), no `any()` matchers; reuses a fresh report instead of regenerating it; prioritizes partial branches first |

The `code-standard.md` rule (installed into `.claude/rules/` by `/claude-init`, loaded for `src/**/*.java`) summarizes the Definition of Done, the rules for code comments, six concrete performance checks (no query or remote call inside a loop, bounded reads, filtering in the database, the structure matched to the access, closed resources, slow side effects off the request path), the testing enforcement checklist, and **Contracts & Compatibility** requirements: idempotency (state-mutating ops must be retry-safe) and backward compatibility (no breaking API changes without a version bump).

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the plugin structure, the manifest and frontmatter fields, how to add a plugin, and the attribution rules for skills adapted from other projects.

---

## License

[MIT](LICENSE) © Samuel Marques — with the third-party attributions below. See [NOTICE](NOTICE) for the full notices and the complete file-by-file list.

Every derived file carries an inline attribution blockquote plus `metadata.derived_from` / `metadata.source_url` frontmatter naming its upstream and the changes made. The one structural-influence credit below has no such frontmatter — there is no copied text to mark — so [NOTICE](NOTICE) is the whole of that attribution.

### `intent-ops` — derived from obra/superpowers (MIT)

Eight files across six `intent-ops` skills are derived from the [superpowers](https://github.com/obra/superpowers) skills library by **Jesse Vincent**, MIT licensed — `branch-shipper`, `worktree-setup`, `plan-writer`, `task-runner`, `code-reviewer`, and `tdd-guide` retain upstream logic or scaffolding with substantial additions. Jesse Vincent's copyright notice is reproduced in [NOTICE](NOTICE) as the MIT License requires.

The three reviewer-prompt templates in `plan-writer`, `spec-writer`, and `retro-spec` were rewritten from scratch and are no longer derived.

### `intent-ops` — structurally influenced by claudikins-kernel (MIT)

The planning-discipline sections added in v3.1.0 were informed by the [`brain-jam-plan`](https://github.com/elb-pr/claudikins-kernel/blob/main/skills/brain-jam-plan/SKILL.md) skill in [claudikins-kernel](https://github.com/elb-pr/claudikins-kernel) by **elb-pr**, MIT licensed. No text was copied — every sentence in those sections was written for this repository. What was adopted is structural: the "Rationalizations to Resist" / "Red Flags" section pairing and its table format, effort and risk columns on the approach comparison with an explicit *recommend one, the user decides* rule, and *never fabricate research* as a non-negotiable, which seeded the Evidence Discipline sections. Credited in [NOTICE](NOTICE) for transparency rather than because the MIT License compels it for idea-level reuse; note that two of those conventions predate the influence here, by way of obra/superpowers.

### `java-code-standards` — adapted from wondelai/skills (MIT)

The design check of `coding-guidelines` (§5 of its `SKILL.md`, and `references/smell-map.md`) is adapted from five skills in the [wondelai/skills](https://github.com/wondelai/skills) catalog by **Wondel.ai**, MIT licensed: `pragmatic-programmer`, `software-design-philosophy`, `refactoring-patterns`, and (a few principles only) `clean-code` and `domain-driven-design`. The text was rewritten and merged into one per-change flow.

### Three skills under CC BY 4.0, not MIT

| Skill | Upstream |
|-------|----------|
| `java-code-standards/coding-guidelines` | [`(development)/coding-guidelines`](https://github.com/tech-leads-club/agent-skills/blob/main/packages/skills-catalog/skills/%28development%29/coding-guidelines/SKILL.md) by **ale** |
| `java-code-standards/coupling-analysis` | [`(architecture)/coupling-analysis`](https://github.com/tech-leads-club/agent-skills/blob/main/packages/skills-catalog/skills/%28architecture%29/coupling-analysis/SKILL.md) |
| `project-setup/docs-writer` | [`(development)/docs-writer`](https://github.com/tech-leads-club/agent-skills/blob/main/packages/skills-catalog/skills/%28development%29/docs-writer/SKILL.md) |

`java-code-standards` also builds on published methodology: Cognitive-Driven Development (ICP) and the three-dimensional coupling model from *Balancing Coupling in Software Design* by Vlad Khononov, plus *The Pragmatic Programmer* (Hunt, Thomas), *A Philosophy of Software Design* (Ousterhout), *Refactoring* (Fowler), *Clean Code* (Martin), and *Domain-Driven Design* (Evans). Those are cited in the skills that use them.
