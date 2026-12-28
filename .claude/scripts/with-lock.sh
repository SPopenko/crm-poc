#!/usr/bin/env bash
# Run a command while holding a lock. Portable stand-in for flock(1), which macOS
# does not ship: mkdir is atomic everywhere.
# Usage: with-lock.sh <lock-path> <command> [args...]
# Waits up to WITH_LOCK_WAIT seconds (default 600), then exits 75. A lock whose
# owner process is gone is taken over.
lock="$1.d"
shift
deadline=$((SECONDS + ${WITH_LOCK_WAIT:-600}))
until mkdir "$lock" 2>/dev/null; do
  owner="$(cat "$lock/pid" 2>/dev/null)"
  if [ -n "$owner" ] && ! kill -0 "$owner" 2>/dev/null; then
    rm -rf "$lock"
    continue
  fi
  if [ "$SECONDS" -ge "$deadline" ]; then
    echo "with-lock: gave up waiting for $lock" >&2
    exit 75
  fi
  sleep 1
done
echo "$$" >"$lock/pid"
trap 'rm -rf "$lock"' EXIT
trap 'exit 130' INT TERM
"$@"
