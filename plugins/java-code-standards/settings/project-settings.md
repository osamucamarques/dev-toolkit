# Project settings for java-code-standards

`/claude-init` (from the `project-setup` plugin) merges the JSON below into the project's `.claude/settings.json`. Claude Code does not load this file itself.

```json
{
  "enabledPlugins": {
    "java-code-standards@dev-toolkit": true
  },
  "permissions": {
    "allow": [
      "Bash(./gradlew test:*)",
      "Bash(./gradlew jacocoTestReport:*)",
      "Bash(./gradlew build -x test:*)",
      "Bash(./gradlew googleJavaFormat:*)",
      "Bash(./gradlew dependencies:*)",
      "Bash(grep -rn:*)",
      "Bash(find src:*)"
    ]
  }
}
```
