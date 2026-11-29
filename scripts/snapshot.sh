#!/bin/zsh
# System resource snapshot for the ZinTrust benchmark.
# Usage: snapshot.sh <label> [pid ...]
# Prints one CSV row to stdout:
# label,ts,cpu_user,cpu_sys,cpu_idle,mem_used_mb,mem_free_mb,load1,proc_rss_mb,proc_cpu_pct

set -u

label="${1:-snapshot}"
shift || true

ts="$(date '+%Y-%m-%dT%H:%M:%S%z')"

cpu_line="$(top -l 2 -n 0 2>/dev/null | awk '/CPU usage/ { line=$0 } END { print line }')"
cpu_user="$(printf '%s' "$cpu_line" | sed -E 's/.*CPU usage: ([0-9.]+)% user.*/\1/')"
cpu_sys="$(printf '%s' "$cpu_line" | sed -E 's/.*CPU usage: [0-9.]+% user, ([0-9.]+)% sys.*/\1/')"
cpu_idle="$(printf '%s' "$cpu_line" | sed -E 's/.*CPU usage: .*% sys, ([0-9.]+)% idle.*/\1/')"

vm="$(vm_stat 2>/dev/null)"
page_size="$(printf '%s' "$vm" | sed -nE 's/^Mach Virtual Memory Statistics: \(page size of ([0-9]+) bytes\).*/\1/p' | head -1)"
[ -n "$page_size" ] || page_size=16384
pages_free="$(printf '%s' "$vm" | sed -nE 's/^Pages free:[[:space:]]+([0-9]+).*/\1/p' | head -1)"
pages_active="$(printf '%s' "$vm" | sed -nE 's/^Pages active:[[:space:]]+([0-9]+).*/\1/p' | head -1)"
pages_inactive="$(printf '%s' "$vm" | sed -nE 's/^Pages inactive:[[:space:]]+([0-9]+).*/\1/p' | head -1)"
pages_wired="$(printf '%s' "$vm" | sed -nE 's/^Pages wired down:[[:space:]]+([0-9]+).*/\1/p' | head -1)"
pages_compressed="$(printf '%s' "$vm" | sed -nE 's/^Pages occupied by compressor:[[:space:]]+([0-9]+).*/\1/p' | head -1)"

: "${pages_free:=0}" "${pages_active:=0}" "${pages_inactive:=0}" "${pages_wired:=0}" "${pages_compressed:=0}"

mem_used=$(( (pages_active + pages_inactive + pages_wired + pages_compressed) * page_size / 1048576 ))
mem_free=$(( pages_free * page_size / 1048576 ))
load1="$(sysctl vm.loadavg | awk '{print $3}')"

proc_rss=0
proc_cpu=0
if [ "$#" -gt 0 ]; then
  pids="$*"
  proc_rss="$(ps -o rss= -p ${pids// /,} 2>/dev/null | awk '{s+=$1} END {print s+0}')"
  proc_rss=$(( proc_rss / 1024 ))
  proc_cpu="$(ps -o %cpu= -p ${pids// /,} 2>/dev/null | awk '{s+=$1} END {print s+0}')"
fi

printf '%s,%s,%s,%s,%s,%s,%s,%s,%s,%s\n' \
  "$label" "$ts" "$cpu_user" "$cpu_sys" "$cpu_idle" \
  "$mem_used" "$mem_free" "$load1" "$proc_rss" "$proc_cpu"
