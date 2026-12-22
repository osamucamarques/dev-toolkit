#!/usr/bin/env bash
# SessionStart(compact) stdout is added to Claude's context; point it at the handoff files.
# The hook's stdin "cwd" follows the session into a worktree; CLAUDE_PROJECT_DIR does not.
# Both roots are checked, so a session started outside the repo still finds its HANDOFF.md.

input=$(cat)
cwd=$(printf '%s' "$input" | grep -o '"cwd"[[:space:]]*:[[:space:]]*"[^"]*"' | sed 's/.*:[[:space:]]*"//; s/"$//')
tree_root=$(git -C "${cwd:-.}" rev-parse --show-toplevel 2>/dev/null)
project_root="${CLAUDE_PROJECT_DIR:-$PWD}"

roots=()
for dir in "$tree_root" "$project_root"; do
  [ -n "$dir" ] || continue
  case " ${roots[*]} " in *" $dir "*) continue ;; esac
  roots+=("$dir")
done

echo "A context compaction just happened. Before continuing, rebuild the project invariants and the next execution step from files, not from the summary:"
found=0
for dir in "${roots[@]}"; do
  if [ -f "$dir/HANDOFF.md" ]; then
    found=1
    echo "- Read $dir/HANDOFF.md (your own handoff notes). If it names an active PLAN.md and SPEC.md, re-read them and resume from the first unticked task."
  fi
  if [ -f "$dir/.claude/handoff-snapshot.md" ]; then
    echo "- Read $dir/.claude/handoff-snapshot.md (working-tree state captured right before compaction)."
  fi
done
if [ "$found" = 0 ]; then
  echo "- No HANDOFF.md found in: ${roots[*]}. Say so instead of assuming earlier decisions."
fi
