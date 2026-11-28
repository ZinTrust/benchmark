#!/bin/zsh
# Benchmark a ZinTrust configuration variant in either runtime.
#
# Usage: run-variant.sh <default|express|fastify> <node|wg> [port] [duration]
#
# All edited files are backed up and restored via an EXIT trap.
set -u

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
app="$root/ZinTrust"
variant="${1:-default}"
mode="${2:-node}"
port="${3:-5545}"
duration="${4:-10}"

if [[ "$variant" != "default" && "$variant" != "express" && "$variant" != "fastify" ]]; then
  echo "Unknown variant: $variant" >&2
  exit 1
fi
if [[ "$mode" != "node" && "$mode" != "wg" ]]; then
  echo "Unknown mode: $mode" >&2
  exit 1
fi

mw_backup="$root/tmp/benchmark/middleware.ts.variant-backup"
env_backup="$root/tmp/benchmark/env.variant-backup"
cfg_backup="$root/tmp/benchmark/zintrust.json.variant-backup"

cp "$app/config/middleware.ts" "$mw_backup" || exit 1
cp "$app/.env" "$env_backup" || exit 1
cp "$app/.zintrust.json" "$cfg_backup" || exit 1

restore() {
  cp "$mw_backup" "$app/config/middleware.ts"
  cp "$env_backup" "$app/.env"
  cp "$cfg_backup" "$app/.zintrust.json"
  rm -f "$mw_backup" "$env_backup" "$cfg_backup"
}
trap restore EXIT INT TERM

if [[ "$variant" != "default" ]]; then
  cp "$here/variants/$variant.ts" "$app/config/middleware.ts"
fi

if [[ "$mode" == "wg" ]]; then
  sed -i '' \
    -e 's/^RATE_LIMIT_MAX_REQUESTS=.*/RATE_LIMIT_MAX_REQUESTS=100000000/' \
    -e 's/^LOG_LEVEL=.*/LOG_LEVEL=error/' \
    "$app/.env"
  if [[ "$variant" != "default" ]]; then
    sed -i '' 's/^LOG_HTTP_REQUEST=.*/LOG_HTTP_REQUEST=false/' "$app/.env"
  fi
  node -e '
    const fs = require("fs");
    const p = process.argv[1];
    const cfg = JSON.parse(fs.readFileSync(p, "utf8"));
    const keys = cfg.cloudflare.shared_env;
    for (const k of ["RATE_LIMIT_MAX_REQUESTS", "LOG_LEVEL", "LOG_HTTP_REQUEST", "RATE_LIMIT_ENABLED"]) {
      if (!keys.includes(k)) keys.push(k);
    }
    fs.writeFileSync(p, JSON.stringify(cfg, null, 2) + "\n");
  ' "$app/.zintrust.json"
fi

cd "$root" || exit 1
if [[ "$variant" == "default" ]]; then
  export ZIN_BENCH_LOG_HTTP_REQUEST=true
else
  export ZIN_BENCH_LOG_HTTP_REQUEST=false
fi
node scripts/benchmark/run-one.mjs "$mode" "$port" "$duration"

cp "$root/tmp/benchmark/$mode-result.json" "$root/tmp/benchmark/zintrust-$variant-$mode-result.json"
