#!/usr/bin/env sh
# Runs every repository-wide quality gate, in order, and stops at the first failure.
# Each gate is a package script; a gate whose script doesn't exist yet is skipped with a notice.
# See .agents/rules/workflow.md#quality-gates.

set -eu

cd "$(dirname "$0")/../.."

if ! command -v bun >/dev/null 2>&1; then
  echo "✖ Bun is not installed or not on PATH; cannot run the gates." >&2
  exit 2
fi

if ! bun -e "JSON.parse(require('node:fs').readFileSync('package.json', 'utf8'))" >/dev/null 2>&1; then
  echo "✖ package.json is missing or is not valid JSON; cannot discover the gates." >&2
  exit 2
fi

# Prints "present" or "absent". Any non-zero exit, or any other output, means discovery failed.
script_status() {
  bun -e "const s = JSON.parse(require('node:fs').readFileSync('package.json', 'utf8')).scripts; console.log(s && Object.hasOwn(s, process.argv[1]) && s[process.argv[1]] ? 'present' : 'absent')" "$1"
}

run_gate() {
  label="$1"
  shift
  for script in "$@"; do
    if ! result=$(script_status "$script"); then
      echo "✖ Could not check for the '$script' script." >&2
      exit 2
    fi
    case "$result" in
      present)
        echo "▶ $label (bun run $script)"
        bun run "$script"
        return
        ;;
      absent) ;;
      *)
        echo "✖ Unexpected result while checking for the '$script' script: $result" >&2
        exit 2
        ;;
    esac
  done
  echo "⚠ $label skipped: no '$*' script in package.json"
}

run_gate "Lint" lint:check lint
run_gate "Type check" typecheck
run_gate "Unit tests" test
run_gate "Security rules tests" test:rules
run_gate "End-to-end tests" test:e2e
run_gate "Production build" build

echo "✔ All available gates passed"
