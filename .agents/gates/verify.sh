#!/usr/bin/env sh
# Runs every repository-wide quality gate, in order, and stops at the first failure.
# Each gate is a package script; a gate whose script doesn't exist yet is skipped with a notice.
# See .agents/rules/workflow.md#quality-gates.

set -eu

cd "$(dirname "$0")/../.."

has_script() {
  bun -e "process.exit(require('./package.json').scripts?.['$1'] ? 0 : 1)"
}

run_gate() {
  label="$1"
  shift
  for script in "$@"; do
    if has_script "$script"; then
      echo "▶ $label (bun run $script)"
      bun run "$script"
      return
    fi
  done
  echo "⚠ $label skipped: no '$*' script in package.json"
}

run_gate "Lint" lint:check lint
run_gate "Type check" typecheck
run_gate "Unit tests" test
run_gate "End-to-end tests" test:e2e
run_gate "Production build" build

echo "✔ All gates passed"
