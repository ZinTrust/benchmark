#!/bin/zsh
# Toggle the request-cycle profiler in the benchmark app's installed core.
#   apply   -> instrument Server.js + Kernel.js (requires http/Profiler.js)
#   restore -> put back the pristine backups (fastest for real benchmarks)
set -e
CORE=/opt/homebrew/var/www/Sites/benchmark/ZinTrust/node_modules/@zintrust/core/src

case "$1" in
  apply)
    cp "$CORE/http/Kernel.profiled.js" "$CORE/http/Kernel.js"
    cp "$CORE/boot/Server.profiled.js" "$CORE/boot/Server.js"
    echo 'request profiler applied'
    ;;
  restore)
    cp "$CORE/http/Kernel.prof-backup.js" "$CORE/http/Kernel.js"
    cp "$CORE/boot/Server.prof-backup.js" "$CORE/boot/Server.js"
    echo 'request profiler restored (pristine core)'
    ;;
  status)
    if grep -q "from './Profiler.js'" "$CORE/http/Kernel.js"; then
      echo 'applied'
    else
      echo 'restored'
    fi
    ;;
  *)
    echo "usage: $0 apply|restore|status" >&2
    exit 1
    ;;
esac
