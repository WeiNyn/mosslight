#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat >&2 <<'EOF'
Usage: delegate.sh [--model <id>] [--effort <level>] [--session] [--dry-run] <seat|default> <prompt|->

Invoke wcode as a single-seat subagent using .wcode/agents/<seat>.md.
Pass "-" as <prompt> to read the task prompt from stdin.
EOF
  exit 2
}

model_override=""
effort_override=""
use_session=0
dry_run=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --model)
      [[ $# -ge 2 ]] || usage
      model_override="$2"
      shift 2
      ;;
    --effort)
      [[ $# -ge 2 ]] || usage
      effort_override="$2"
      shift 2
      ;;
    --session)
      use_session=1
      shift
      ;;
    --dry-run)
      dry_run=1
      shift
      ;;
    -h|--help)
      usage
      ;;
    --)
      shift
      break
      ;;
    -*)
      echo "Unknown flag: $1" >&2
      usage
      ;;
    *)
      break
      ;;
  esac
done

[[ $# -ge 2 ]] || usage
seat="$1"
shift
task_prompt="$*"

if [[ "$task_prompt" == "-" ]]; then
  task_prompt="$(cat)"
fi

if [[ -z "${task_prompt//[[:space:]]/}" ]]; then
  echo "Error: empty task prompt" >&2
  exit 2
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
cd "$REPO_ROOT"

if ! command -v wcode >/dev/null 2>&1; then
  echo "Error: wcode not found on PATH" >&2
  exit 127
fi

if [[ "$seat" != "default" && ! -f ".wcode/agents/${seat}.md" ]]; then
  echo "Error: unknown seat '$seat'. Available seats:" >&2
  for f in .wcode/agents/*.md; do
    [[ -e "$f" ]] && basename "$f" .md >&2
  done
  echo "default" >&2
  exit 2
fi

parsed_json="$(
  DELEGATE_SEAT="$seat" \
  DELEGATE_MODEL_OVERRIDE="$model_override" \
  DELEGATE_EFFORT_OVERRIDE="$effort_override" \
  DELEGATE_TASK_PROMPT="$task_prompt" \
  python3 - <<'PY'
import json
import os
import re
from pathlib import Path

seat = os.environ["DELEGATE_SEAT"]
model_override = os.environ["DELEGATE_MODEL_OVERRIDE"]
effort_override = os.environ["DELEGATE_EFFORT_OVERRIDE"]
task_prompt = os.environ["DELEGATE_TASK_PROMPT"]

model = ""
effort = ""
read_only = False
final_prompt = task_prompt

if seat != "default":
    role_path = Path(".wcode/agents") / f"{seat}.md"
    raw = role_path.read_text(encoding="utf-8")
    body = raw
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n?(.*)$", raw, re.DOTALL)
    if m:
        fm_text, body = m.group(1), m.group(2)
        for line in fm_text.splitlines():
            line = line.strip()
            if not line or line.startswith("#") or ":" not in line:
                continue
            k, v = line.split(":", 1)
            k = k.strip()
            v = v.strip()
            if (len(v) >= 2) and ((v[0] == v[-1] == '"') or (v[0] == v[-1] == "'")):
                v = v[1:-1]
            if k == "model":
                model = v
            elif k == "effort":
                effort = v
            elif k == "read_only":
                read_only = v.lower() in ("true", "yes", "1")

    parts = [f"# Role ({seat})", body.strip()]
    if read_only:
        parts.append("READ-ONLY CONTRACT: Do NOT edit or write any repository files.")
    parts.append("# Task")
    parts.append(task_prompt.strip())
    final_prompt = "\n\n".join(p for p in parts if p)

if model_override:
    model = model_override
if effort_override:
    effort = effort_override

print(json.dumps({
    "model": model,
    "effort": effort,
    "read_only": read_only,
    "prompt": final_prompt,
}))
PY
)"

eval_vars="$(
  PARSED_JSON="$parsed_json" python3 - <<'PY'
import json, os, shlex
d = json.loads(os.environ["PARSED_JSON"])
print(f"RESOLVED_MODEL={shlex.quote(d['model'])}")
print(f"RESOLVED_EFFORT={shlex.quote(d['effort'])}")
print(f"RESOLVED_READ_ONLY={shlex.quote(str(d['read_only']).lower())}")
print(f"RESOLVED_PROMPT={shlex.quote(d['prompt'])}")
PY
)"
eval "$eval_vars"

cmd=(wcode --no-tui)
if [[ "$use_session" -eq 0 ]]; then
  cmd+=(--no-session)
fi
if [[ -n "$RESOLVED_MODEL" ]]; then
  cmd+=(--model "$RESOLVED_MODEL")
fi
if [[ -n "$RESOLVED_EFFORT" ]]; then
  cmd+=(--effort "$RESOLVED_EFFORT")
fi
cmd+=(-p "$RESOLVED_PROMPT")

if [[ "$dry_run" -eq 1 ]]; then
  printf 'repo_root: %s\n' "$REPO_ROOT"
  printf 'seat: %s\n' "$seat"
  printf 'model: %s\n' "${RESOLVED_MODEL:-<default>}"
  printf 'effort: %s\n' "${RESOLVED_EFFORT:-<default>}"
  printf 'read_only: %s\n' "$RESOLVED_READ_ONLY"
  printf 'session: %s\n' "$([[ "$use_session" -eq 1 ]] && echo persistent || echo no-session)"
  printf 'prompt_chars: %s\n' "${#RESOLVED_PROMPT}"
  printf 'command:'
  for arg in "${cmd[@]}"; do
    if [[ "$arg" == "$RESOLVED_PROMPT" ]]; then
      printf ' %q' "<prompt:${#RESOLVED_PROMPT}chars>"
    else
      printf ' %q' "$arg"
    fi
  done
  printf '\n--- prompt preview ---\n'
  printf '%s\n' "${RESOLVED_PROMPT:0:600}"
  exit 0
fi

exec "${cmd[@]}" </dev/null
