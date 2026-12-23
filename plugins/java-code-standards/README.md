# java-code-standards

A Java coding standard that Claude Code applies on every change: five coordinated skills and one rule covering design, class complexity, coupling, and test coverage.

## Install

```
/plugin marketplace add https://github.com/osamucamarques/dev-toolkit.git
/plugin install java-code-standards@dev-toolkit
```

Install `project-setup` as well and run `/claude-init`: it copies the `code-standard.md` rule into `.claude/rules/` and adds a short `## Java` section to `CLAUDE.md`.

## Skills

| Skill | What it does |
|-------|--------------|
| `coding-guidelines` | Definition of Done checklist for every code change; coordinates the other skills and enforces simplicity-first, surgical changes |
| `pragmatic-design` | Design check on every change: one home per piece of knowledge, deep modules, information hiding, reversibility, and the named refactoring for each smell |
| `cognitive-driven-development` | Measures Intrinsic Complexity Points (ICP) per class: ≤ 7 ideal, 8–9 tolerated only when the Abstraction Gate rejects decomposition, ≥ 10 hard block |
| `coupling-analysis` | Classifies coupling with the strength × distance × volatility model |
| `coverage-driven-test-generation` | Generates JUnit 5 + Mockito tests from JaCoCo reports to close missed branches, with boundary values, real objects, and mocks only for infrastructure |

The four code skills are meant to be used together when writing or changing Java code; `coverage-driven-test-generation` runs after code changes.

## Rule

`rules/code-standard.md` summarizes the Definition of Done, the testing checklist, and the contract requirements (idempotency and backward compatibility). Once `/claude-init` has installed it, it loads for `src/**/*.java` files.

## What this plugin runs and connects to

- **No hooks, no scripts, no MCP servers.** The plugin is skills, one rule, one `CLAUDE.md` section template, and one settings file.
- **Gradle, through Claude.** The skills ask Claude to run your project's own Gradle tasks, such as `./gradlew test` and `./gradlew jacocoTestReport`. Gradle may download your project's dependencies as it normally does.
- **`settings/project-settings.md`.** A permission allowlist for those Gradle tasks plus `grep -rn` and `find src`, merged into your project settings by `/claude-init`.

## License

MIT, with two exceptions: `coding-guidelines` and `coupling-analysis` are adapted from the [Tech Leads Club agent-skills](https://github.com/tech-leads-club/agent-skills) catalog and stay under CC BY 4.0. `pragmatic-design` is adapted from [wondelai/skills](https://github.com/wondelai/skills) (MIT). See [NOTICE](https://github.com/osamucamarques/dev-toolkit/blob/main/NOTICE) for the full notices.
