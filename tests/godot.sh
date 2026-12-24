#!/usr/bin/env bash
set -euo pipefail
engine="${GODOT:-godot}"
[[ "$("$engine" --version)" == 4.4.1.stable.official.49a5bc7b6* ]]
log=$(mktemp)
trap 'rm -f "$log"' EXIT
timeout 45 "$engine" --headless --path godot --script res://verify.gd 2>&1 | tee "$log"
grep -q '^PASS Godot' "$log"
if grep -Eq 'ERROR|leaked' "$log"; then exit 1; fi
timeout 60 "$engine" --headless --path godot --script res://race_test.gd 2>&1 | tee "$log"
grep -q '^PASS Kart' "$log"
if grep -Eq 'ERROR|leaked' "$log"; then exit 1; fi
timeout 75 "$engine" --headless --path godot --script res://sports_test.gd 2>&1 | tee "$log"
grep -q '^PASS Sports' "$log"
if grep -Eq 'ERROR|leaked' "$log"; then exit 1; fi
for scene in '' --kart --bowling --hunt; do
  timeout 25 "$engine" --headless --path godot --script res://ultra_test.gd -- --ultra ${scene:+"$scene"} 2>&1 | tee "$log"
  grep -q '^PASS Ultra Lite' "$log"
  if grep -Eq 'ERROR|leaked' "$log"; then exit 1; fi
done
