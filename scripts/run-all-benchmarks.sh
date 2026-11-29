#!/bin/zsh
# Run every stack used by benchmark-report.html, sequentially.
# Usage: node scripts/run-all-benchmarks.sh [durationSeconds]
set -u
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root" || exit 1
duration="${1:-10}"

for f in express hapi restify koa fastify nextjs; do
  echo "===== framework: $f ====="
  node scripts/run-framework.mjs "$f" "$duration"
done

for v in default express fastify; do
  for m in node wg; do
    echo "===== zintrust: $v / $m ====="
    scripts/run-variant.sh "$v" "$m" $([[ "$m" == "wg" ]] && echo 5546 || echo 5545) "$duration"
  done
done

echo "===== all benchmarks complete ====="
