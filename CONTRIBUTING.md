# Contributing

New plugins, new skills, and improvements to existing ones are welcome. Open an issue or a pull request at [osamucamarques/dev-toolkit](https://github.com/osamucamarques/dev-toolkit).

---

## Plugin Structure

```
.claude-plugin/
└── marketplace.json             # marketplace index (required)
LICENSE                          # MIT
NOTICE                           # third-party attributions (see License in README.md)
plugins/
└── <plugin-name>/
    ├── .claude-plugin/
    │   └── plugin.json          # manifest (required)
    ├── README.md                # what the plugin does and what it runs
    ├── skills/
    │   └── <skill-name>/
    │       ├── SKILL.md         # skill instructions + frontmatter
    │       └── references/      # files the skill loads on demand
    │           └── <name>.md    # prompt templates, checklists, output templates
    ├── agents/
    │   └── <agent-name>.md      # subagent a skill dispatches as <plugin-name>:<agent-name>
    ├── workflows/
    │   └── <workflow-name>.js   # Claude Code workflow, started as /<plugin-name>:<meta.name>
    ├── commands/
    │   └── <command>.md         # slash command; filename is the command name
    ├── rules/
    │   └── <rule-name>.md       # auto-loaded rule (path-scoped)
    ├── settings/
    │   └── project-settings.md  # optional, project-setup only: one json code block merged by /claude-init
    └── templates/
        ├── CLAUDE.md            # project-setup only: the CLAUDE.md template /claude-init writes
        └── CLAUDE.section.md    # optional: one "## " section /claude-init adds to CLAUDE.md and keeps in sync
```

Skills, agents, workflows, commands, and rules are auto-discovered from directory structure — do not list them in the manifest. A `references/` file is never auto-loaded; the `SKILL.md` names it and the agent reads it only when the workflow reaches that point.

### .claude-plugin/plugin.json fields

| Field | Required | Description |
|-------|----------|-------------|
| `name` | yes | Unique plugin identifier (kebab-case) |
| `version` | yes | SemVer string |
| `description` | yes | What the plugin does and when to use it |
| `author` | yes | Object with a `name` field (`email` optional) |

### SKILL.md frontmatter fields

| Field | Required | Description |
|-------|----------|-------------|
| `name` | yes | Must match the skill's directory name |
| `description` | yes | When to use and when *not* to use — this is what triggers the skill |
| `license` | yes | `MIT`, or the upstream license when the skill is derived |
| `disable-model-invocation` | no | `true` makes the skill user-invoked only, via `/<plugin>:<skill>` |
| `metadata.derived_from`, `metadata.source_url` | when derived | Upstream identifier and a permanent link to the exact file |
| `metadata.author`, `metadata.version` | yes | Author name and the skill's own SemVer |

---

## Adding a plugin

1. Create a new directory under `plugins/<plugin-name>/`
2. Add `.claude-plugin/plugin.json` with `name`, `version`, `description`, and `author` (object)
3. Add a `README.md` describing what the plugin does and everything it runs (hooks, commands, settings)
4. Add skills under `plugins/<plugin-name>/skills/<skill-name>/SKILL.md`
5. Add rules under `plugins/<plugin-name>/rules/` if needed, agents under `plugins/<plugin-name>/agents/` for work a skill dispatches to a subagent, and workflows under `plugins/<plugin-name>/workflows/`
6. Do not ship permission allowlists or other settings that approve prompts for the user — the Claude plugin directory rejects them
7. Register the plugin in `.claude-plugin/marketplace.json`
8. Update the plugin table in [README.md](README.md)

### If a skill is adapted from someone else's work

Adapting an existing skill is welcome — reinventing a good prompt is waste. Attribution is not optional, though, and it is easy to lose track of once a file has been edited a few times. When any part of a skill comes from another project:

1. Add `derived_from` and `source_url` under `metadata` in the `SKILL.md` frontmatter — `source_url` must link the exact upstream file, pinned to a tag or commit if the path is unstable.
2. Add an attribution blockquote directly under the file's H1, naming the upstream author, its license, and **what you changed**. Several licenses require the "indicate changes" part, so write it even when it feels obvious.
3. Set `license` to the upstream license if it is more restrictive than MIT. A CC BY 4.0 upstream stays CC BY 4.0 — it does not become MIT because it now lives here.
4. Add the file to [NOTICE](NOTICE), under the existing entry for that upstream or a new one.

The same applies to `references/` files, which is where derivation is easiest to miss — a prompt template copied into `references/` needs the same treatment as a `SKILL.md`.
