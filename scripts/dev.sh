#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${CATALOG_DB_PATH:-}" ]]; then
  npm run db:demo
fi

pids=()

cleanup() {
  trap - INT TERM EXIT
  if ((${#pids[@]})); then
    kill "${pids[@]}" 2>/dev/null || true
    wait "${pids[@]}" 2>/dev/null || true
  fi
}

trap cleanup INT TERM EXIT

npm run dev:backend &
pids+=("$!")

npm run dev:frontend -- --host 0.0.0.0 &
pids+=("$!")

wait -n "${pids[@]}"
status="$?"
cleanup
exit "$status"
