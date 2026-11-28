#!/bin/zsh
# Run the Wrangler-mode benchmark with temporary .env / .zintrust.json overrides.
# Wrangler dev only exposes env keys listed in .zintrust.json cloudflare.shared_env,
# and .dev.vars values take precedence over process env. Both files are backed up
# and always restored via an EXIT trap.
set -u

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
app="$root/ZinTrust"
cd "$app" || exit 1

env_backup="$root/tmp/benchmark/.env.benchmark-backup"
cfg_backup="$root/tmp/benchmark/.zintrust.json.benchmark-backup"
cp .env "$env_backup" || exit 1
cp .zintrust.json "$cfg_backup" || exit 1

restore() {
  cp "$env_backup" "$app/.env"
  cp "$cfg_backup" "$app/.zintrust.json"
  rm -f "$env_backup" "$cfg_backup"
}
trap restore EXIT INT TERM

sed -i '' \
  -e 's/^RATE_LIMIT_MAX_REQUESTS=.*/RATE_LIMIT_MAX_REQUESTS=100000000/' \
  -e 's/^LOG_LEVEL=.*/LOG_LEVEL=error/' \
  .env

node -e '
const fs = require("fs");
const p = ".zintrust.json";
const cfg = JSON.parse(fs.readFileSync(p, "utf8"));
const keys = cfg.cloudflare.shared_env;
for (const k of ["RATE_LIMIT_MAX_REQUESTS", "LOG_LEVEL", "RATE_LIMIT_ENABLED"]) {
  if (!keys.includes(k)) keys.push(k);
}
fs.writeFileSync(p, JSON.stringify(cfg, null, 2) + "\n");
'

cd "$root" || exit 1
node scripts/benchmark/run-one.mjs wg "${1:-5546}" "${2:-15}"
