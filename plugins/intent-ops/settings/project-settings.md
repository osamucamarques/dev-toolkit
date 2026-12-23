# Project settings for intent-ops

`/claude-init` (from the `project-setup` plugin) merges the JSON below into the project's `.claude/settings.json`. Claude Code does not load this file itself.

```json
{
  "enabledPlugins": {
    "intent-ops@dev-toolkit": true
  },
  "permissions": {
    "allow": [
      "mcp__claude_ai_Atlassian__getAccessibleAtlassianResources",
      "mcp__claude_ai_Atlassian__getJiraIssue",
      "mcp__claude_ai_Atlassian__searchJiraIssuesUsingJql",
      "mcp__claude_ai_Atlassian__getJiraIssueTypeMetaWithFields",
      "mcp__claude_ai_Atlassian__createConfluencePage",
      "mcp__claude_ai_Atlassian__addCommentToJiraIssue",
      "mcp__claude_ai_Atlassian__transitionJiraIssue",
      "mcp__claude_ai_Atlassian__getTransitionsForJiraIssue",
      "mcp__claude_ai_Atlassian__getConfluenceSpaces",
      "mcp__claude_ai_Atlassian__createJiraIssue",
      "mcp__claude_ai_Atlassian__getJiraProjectIssueTypesMetadata"
    ]
  }
}
```
