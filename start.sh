#!/usr/bin/env sh
set -eu

python ai-service/app.py &
AI_PID=$!

node backend/server.js &
NODE_PID=$!

cleanup() {
  trap - EXIT INT TERM
  kill "$NODE_PID" "$AI_PID" 2>/dev/null || true
  wait "$NODE_PID" "$AI_PID" 2>/dev/null || true
}

trap cleanup EXIT INT TERM
wait "$NODE_PID"
