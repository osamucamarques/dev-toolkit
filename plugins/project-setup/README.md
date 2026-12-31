# project-setup

Language-agnostic workspace tools for Claude Code: map a codebase into a knowledge base, initialize and keep `CLAUDE.md` in sync, write documentation, generate conventional commits, and keep working state across context compactions.

## Install

```
/plugin marketplace add https://github.com/osamucamarques/dev-toolkit.git
/plugin install project-setup@dev-toolkit
```

## What you get

| Component | Type | What it does |
|-----------|------|--------------|
| `codebase-mapping` | skill | Writes 7 Markdown files in `docs/codebase/` (stack, architecture, conventions, structure, testing, integrations, concerns) and a Document Map in `CLAUDE.md` |
| `docs-writer` | skill | Writes and edits Markdown documentation following the project style guide, with an editing pass that cuts sentences carrying no fact |
| `/claude-init` | command | Creates `CLAUDE.md` from a template or syncs an existing one, merges each installed plugin's settings (its own turn off the agent credit line in commits and pull requests), and copies plugin rules into `.claude/rules/` |
| `/commit` | command | Generates a conventional commit message, optionally prefixed with a Jira issue ID, and creates the commit |

The `CLAUDE.md` that `/claude-init` writes includes Compaction Survival, Change Discipline, and Evidence Discipline sections, synced idempotently on later runs.

## What this plugin runs and connects to

- **Two hook scripts, both local.**
  - `PreCompact` runs `hooks/precompact-snapshot.sh`. It runs `git status --short`, `git diff --stat HEAD`, and `git log --oneline -5`, and writes the result to `.claude/handoff-snapshot.md` in your project. It never blocks compaction.
  - `SessionStart` (after a compaction) runs `hooks/post-compact-reminder.sh`. It prints a reminder telling Claude to read `HANDOFF.md` and `.claude/handoff-snapshot.md`.
  - Neither script makes a network request.
- **`/commit` creates a git commit** in your repository. It does not push.
- **`/claude-init` writes to your project**: `CLAUDE.md`, `.claude/settings.json`, and `.claude/rules/`.
- **`settings/project-settings.md`**, merged by `/claude-init` into the project's `.claude/settings.json` together with the settings of the other plugins from this marketplace installed in the project. Lists are merged without dropping your entries, and a value your project already sets is kept, except `autoMemoryEnabled`, which is set to `true`. The file contains:
  - this marketplace registered with auto-update, and the `skill-creator` plugin from `claude-plugins-official` enabled;
  - the sandbox enabled with `autoAllowBashIfSandboxed: true` (sandboxed Bash commands run without a prompt), `./gradlew` excluded from the sandbox, and credential directories such as `~/.ssh` and `~/.aws` denied for reading;
  - `autoMemoryEnabled: true` and `alwaysThinkingEnabled: false`;
  - an allowlist for `git pull`, `git status`, `git diff`, and `git log`;
  - a confirmation prompt for commands such as `git push`, `git reset --hard`, `docker run`, `kubectl`, package publishes, and deploys;
  - a deny list covering credential and shell-profile files, `sudo`, `ssh`, `curl`, `wget`, `cat`, and recursive deletes.

  Read the file before running `/claude-init` if your project needs different permissions.

## License

MIT, except the `docs-writer` skill, which is adapted from the [Tech Leads Club agent-skills](https://github.com/tech-leads-club/agent-skills) catalog and stays under CC BY 4.0. See [NOTICE](https://github.com/osamucamarques/dev-toolkit/blob/main/NOTICE) for the full notices.
