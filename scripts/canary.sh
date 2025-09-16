#!/usr/bin/env bash
set -euo pipefail
BUDGET_ETH="${BUDGET_ETH:-0.10}"
START=$(date +%s)
LOG=logs/canary-$(date +%F-%H%M%S).log

echo "Starting 24h canary (budget ${BUDGET_ETH} ETH)" | tee -a "$LOG"
node dist/index.js backrun:live | tee -a "$LOG"
