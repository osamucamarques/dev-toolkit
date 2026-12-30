# Project settings for project-setup

`/claude-init` (from the `project-setup` plugin) merges the JSON below into the project's `.claude/settings.json`. Claude Code does not load this file itself.

```json
{
  "extraKnownMarketplaces": {
    "dev-toolkit": {
      "source": {
        "source": "github",
        "repo": "osamucamarques/dev-toolkit"
      },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "skill-creator@claude-plugins-official": true,
    "project-setup@dev-toolkit": true
  },
  "autoMemoryEnabled": true,
  "attribution": {
    "commit": "",
    "pr": ""
  },
  "alwaysThinkingEnabled": false,
  "permissions": {
    "allow": [
      "Bash(git pull)",
      "Bash(git status)",
      "Bash(git diff:*)",
      "Bash(git log:*)"
    ],
    "ask": [
      "Bash(git push:*)",
      "Bash(docker run:*)",
      "Bash(kubectl:*)",
      "Bash(git push -f *)",
      "Bash(git push --force *)",
      "Bash(git reset --hard *)",
      "Bash(git checkout .)",
      "Bash(git clean -f *)",
      "Bash(git add .)",
      "Bash(git add -A)",
      "Bash(npm publish *)",
      "Bash(yarn publish *)",
      "Bash(pnpm publish *)",
      "Bash(*deploy*)"
    ],
    "deny": [
      "Read(**/.env)",
      "Read(**/.env.*)",
      "Read(~/.config/gcloud/**)",
      "Read(~/.ssh/**)",
      "Read(~/.aws/credentials)",
      "Read(~/.kube/config)",
      "Read(**/credentials.json)",
      "Read(**/*.pem)",
      "Read(**/*.key)",
      "Bash(sudo:*)",
      "Bash(su:*)",
      "Bash(chmod 777 *)",
      "Bash(chmod -R *)",
      "Bash(chown -R *)",
      "Bash(killall *)",
      "Bash(pkill *)",
      "Bash(kill -9 *)",
      "Bash(curl *|*sh)",
      "Bash(wget *|*sh)",
      "Bash(open *)",
      "Bash(osascript *)",
      "Bash(defaults write *)",
      "Bash(sudo *)",
      "Bash(ssh *)",
      "Bash(scp *)",
      "Bash(rsync *)",
      "Bash(su *)",
      "Bash(curl:*)",
      "Bash(wget:*)",
      "Bash(ssh:*)",
      "Bash(rm -rf *)",
      "Bash(rm -r *)",
      "Bash(cat:*)",
      "Read(~/.bashrc)",
      "Read(~/.zshrc)",
      "Read(~/.profile)",
      "Read(~/.bash_profile)",
      "Read(~/.bash_history)",
      "Read(~/.zsh_history)",
      "Read(//etc/passwd)",
      "Read(//etc/shadow)",
      "Read(//etc/sudoers)",
      "Read(//etc/hosts)",
      "Read(//etc/crontab)",
      "Read(//etc/cron.d/**)",
      "Read(//proc/net/**)",
      "Bash(terraform apply *)",
      "Bash(terraform destroy *)",
      "Bash(kubectl apply *)",
      "Bash(kubectl delete *)",
      "Bash(helm install *)",
      "Bash(helm upgrade *)",
      "Bash(docker push *)",
      "Bash(aws * --no-cli-pager)",
      "Bash(gcloud * --quiet)"
    ]
  },
  "sandbox": {
    "enabled": true,
    "autoAllowBashIfSandboxed": true,
    "excludedCommands": ["./gradlew *"],
    "filesystem": {
      "denyRead": ["~/.ssh", "~/.gnupg", "~/.aws", "~/.config/gcloud", "~/.kube"]
    }
  }
}
```
