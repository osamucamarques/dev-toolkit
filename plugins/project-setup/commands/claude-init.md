---
description: "Initialize or sync the project's CLAUDE.md, .claude/settings.json, and .claude/rules/, then offer to map the codebase."
---

Initialize or sync the project's `CLAUDE.md`, `.claude/settings.json`, and `.claude/rules/`, then offer to map the codebase.

- **First run (no `CLAUDE.md`):** creates the file from `templates/CLAUDE.md` plus the `templates/CLAUDE.section.md` of each installed plugin that ships one, merges installed plugins' settings and rules into `.claude/`, then asks whether to run `codebase-mapping`.
- **Subsequent runs (`CLAUDE.md` exists):** replaces only the plugin-managed sections (`## Compaction Survival`, `## Change Discipline`, `## Evidence Discipline`, `## Security`, and each installed plugin's section, such as `## Java`), removes the obsolete ones (see step 2b), and leaves everything else untouched — including `### Codebase Reference` (written by `codebase-mapping`) and any user content under `### Active Plans & Specs`. Then re-merges settings and rules and asks whether to run `codebase-mapping`.

**Size budget:** every line of `CLAUDE.md` loads into every session. Keep the generated file under 6000 characters (≈ 1500 tokens, the agnix `CC-MEM-009` limit) including the plugin sections and the `codebase-mapping` table. Anything that matters only for some files belongs in a path-scoped rule under `.claude/rules/`; anything procedural belongs in a skill.

---

## Steps

### 1. Find this marketplace's installed plugins and check for `CLAUDE.md`

1. Read `~/.claude/plugins/installed_plugins.json`. Its `plugins` map is keyed `"<plugin-name>@<marketplace>"`; each value is a list of install records with a `projectPath` and `installPath`. Keep only the entries whose `projectPath` matches the current project root (resolve `pwd` and compare) — a plugin installed for a different project must not leak into this one. Steps 2 and 3 use this list.
2. Find `project-setup` in that list; its `installPath` holds the template (`<installPath>/templates/CLAUDE.md`). If it is not there, stop and tell the user: "`project-setup` is not installed for this project — run `/plugin install project-setup@dev-toolkit` here first."
3. Collect the **plugin sections**: for every matched plugin, read `<installPath>/templates/CLAUDE.section.md` if it exists (skip silently if absent). Each file holds exactly one `## ` section. Keep them in plugin name order.
4. Check whether `CLAUDE.md` exists in the project root.

---

### 2a. If `CLAUDE.md` does NOT exist — create it

Write `CLAUDE.md` with the content of `<project-setup installPath>/templates/CLAUDE.md`, exactly as it is, then append each plugin section from step 1.3, separated by one blank line.

Confirm: "`CLAUDE.md` created — plugin sections: <headings or none>."

---

### 2b. If `CLAUDE.md` EXISTS — sync plugin-managed sections only

Read the current `CLAUDE.md` and apply the changes below. **Do not touch any other content.**

1. **Replace managed sections.** For each of `## Compaction Survival`, `## Change Discipline`, `## Evidence Discipline`, and `## Security`: if the heading exists, replace everything from it up to the next `## ` heading (exclusive) with the same section from the template in step 2a. If it is missing, insert it in template order (before the next managed section that exists, or at the end of the file).
   Each plugin section from step 1.3 is managed the same way, keyed by its `## ` heading: replace it if the heading exists, otherwise append it at the end of the file.
   LIMITATION: a section from a plugin that is no longer installed stays in `CLAUDE.md` — revisit when a project uninstalls a plugin that ships a section.
2. **Remove obsolete plugin sections.** They duplicate what Claude Code already loads, and some contradicted the rules:
   - `### Rules (`.claude/rules/`)` and `### Skills (`.claude/skills/`)` inside the Document Map — rules load on their own, and installed skills' descriptions are already in context.
   - `## Guardrails` — merged into `## Security`.
   - `## Code Standards` — now delivered by the path-scoped `.claude/rules/code-standard.md` (step 3). Remove it **only** if its bullets are just the old plugin defaults (invoke the Java skill trio, ICP ≤ 7, `coverage-driven-test-generation`, `testing.md` test case, Google Java Format / `./gradlew go`) **and** step 3 installs `code-standard.md`. Otherwise leave it and tell the user why.
3. **Document Map.** If `## Knowledge Base — Document Map` is missing, insert it from the template before the first other `## ` section. Never touch `### Codebase Reference` or `### Active Plans & Specs` content.

Confirm: "`CLAUDE.md` synced — managed sections updated; plugin sections: <headings or none>; removed: <list or none>." Then report the file's character count; if it is over 6000, name the largest sections (plugin sections included, each with its plugin) so the user can trim them.

---

### 3. Sync `.claude/settings.json` and `.claude/rules/` from installed plugins

Every plugin in this marketplace may ship a `settings/project-settings.md` (a Markdown file whose single `json` code block holds permissions, sandbox, the marketplace registration, the plugins it enables for the team, and scalar settings such as `attribution`) and a `rules/` directory (path-scoped rules). Claude Code does not load either from a plugin directly, so this step copies them into the project. Run it on every `claude-init` run, not just the first.

1. **Use the plugins found in step 1.1** — only those installed for this project.
2. **Collect each matched plugin's files.** For each matched entry, read the `json` code block of `<installPath>/settings/project-settings.md` and every `<installPath>/rules/*.md` that exist (skip silently if absent). If a plugin has no `settings/project-settings.md` but has a `settings/settings.json` (plugin versions released before the Markdown format), read that file instead. If the code block is not valid JSON, stop and report the plugin and the parse error instead of merging a partial result.
3. **Deep-merge every collected settings object into the project's `.claude/settings.json`**, creating `.claude/settings.json` (and the `.claude/` directory) if it doesn't exist yet:
   - Merge objects key by key, recursing into nested objects (e.g. `permissions`, `sandbox`, `sandbox.network`, `sandbox.filesystem`).
   - For array values (e.g. `permissions.allow`, `permissions.ask`, `permissions.deny`, `sandbox.filesystem.denyRead`, `sandbox.excludedCommands`, `sandbox.network.allowedDomains`), take the union and de-duplicate — never drop an existing entry and never add a duplicate.
   - For scalar values (e.g. `effortLevel`, `alwaysThinkingEnabled`, `sandbox.enabled`) that already exist in the project's `.claude/settings.json`, **keep the project's existing value** — plugin defaults only fill in keys the project hasn't set.
   - If multiple installed plugins define the same scalar key and the project doesn't already set it, prefer the value from the plugin that was installed first (earliest `installedAt`), and mention the conflict in your confirmation message so the user can double check it.
4. **Apply the forced values**, which override the keep-the-project's-value rule above so projects initialized by older `claude-init` versions converge:
   - Set `autoMemoryEnabled` to `true`.
   - Remove `effortLevel` when its value is `"medium"` (the old plugin default). Keep any other value — it was set by the team, not by the plugin.
5. Write the merged result back to `.claude/settings.json` with 2-space indentation.
6. **Copy each collected rule** to `.claude/rules/<same file name>`, creating `.claude/rules/` if needed. If a file with that name already exists and differs from the plugin version, show the diff and ask before overwriting — it may hold local edits.

Confirm: "`.claude/settings.json` synced from N installed plugin(s): <names>. Rules installed: <file names or none>." Name each forced value you changed (old → new). If no installed plugin had settings to contribute, skip writing the file and say "No plugin settings to sync."

---

### 4. Offer to map the codebase (optional)

After `CLAUDE.md` is created or synced, ask the user whether to run the `codebase-mapping` skill now (use the `AskUserQuestion` tool when available) and wait for the answer. Say that it reads the whole codebase, which takes a while, and writes the 7-file `docs/codebase/` knowledge base plus the `### Codebase Reference` table in `CLAUDE.md`; if `docs/codebase/` already exists, say that it will be regenerated.

- **Yes:** invoke the `codebase-mapping` skill.
- **No:** skip it and end with: "Codebase mapping skipped — run `/project-setup:codebase-mapping` whenever you want it."
