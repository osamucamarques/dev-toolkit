# java-code-standards

A Java coding standard that Claude Code applies on every change: four coordinated skills and one rule covering design, class complexity, coupling, and test coverage.

## Skills

| Skill | What it does |
|-------|--------------|
| `coding-guidelines` | Runs on every code change: simplicity-first and surgical-change rules, the design check (one home per piece of knowledge, deep modules, information hiding, reversibility, and the named refactoring for each smell), and the Definition of Done checklist; coordinates the other skills |
| `cognitive-driven-development` | Measures Intrinsic Complexity Points (ICP) per class: ≤ 7 ideal, 8–9 tolerated only when the Abstraction Gate rejects decomposition, ≥ 10 hard block |
| `coupling-analysis` | Classifies coupling with the strength × distance × volatility model |
| `coverage-driven-test-generation` | Generates JUnit 5 + Mockito tests from JaCoCo reports to close missed branches, with boundary values, real objects, and mocks only for infrastructure |

The three code skills are meant to be used together when writing or changing Java code; `coverage-driven-test-generation` runs after code changes.

## Rule

`rules/code-standard.md` summarizes the Definition of Done, the rules for code comments, six concrete performance checks, the testing checklist, and the contract requirements (idempotency and backward compatibility). The rule and the `CLAUDE.md` section template are optional extras, and the skills work without them. Claude Code does not load them from the plugin; if you want them in a project, copy them into `.claude/rules/` and `CLAUDE.md` yourself, where the rule then loads for `src/**/*.java` files.

## What this plugin runs and connects to

- **No hooks, no scripts, no settings, no MCP servers.** The plugin is skills, one rule, and one `CLAUDE.md` section template. It grants no permissions: Claude asks before running Gradle, and you decide what to allow.
- **Gradle, through Claude.** The skills ask Claude to run your project's own Gradle tasks, such as `./gradlew test` and `./gradlew jacocoTestReport`. Gradle may download your project's dependencies as it normally does.

## License

MIT, with two exceptions: `coding-guidelines` and `coupling-analysis` are adapted from the [Tech Leads Club agent-skills](https://github.com/tech-leads-club/agent-skills) catalog and stay under CC BY 4.0. The design check of `coding-guidelines` is adapted from [wondelai/skills](https://github.com/wondelai/skills) (MIT). See [NOTICE](https://github.com/osamucamarques/dev-toolkit/blob/main/NOTICE) for the full notices.
