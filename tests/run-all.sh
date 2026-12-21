#!/bin/sh
# Runs the node tests. The logic and history tests are repeated in several time zones, because date arithmetic
# (the review schedule, streaks, weekly history) can only go wrong in zones that have clock changes; UTC has none.
# Any failing test makes this script exit non-zero (a plain pipe into tail would hide that).
cd "$(dirname "$0")/.." || exit 1
status=0
run() { out=$("$@") || status=1; printf '%s\n' "$out" | tail -1; }
run node tests/generators.test.js
run node tests/fluency.test.js
run node tests/papers.test.js
run node tests/path.test.js
run node tests/wins.test.js
run node tests/pairs.test.js
run node tests/lessons.test.js
run node tests/pwa.test.js
run node tests/keypad.test.js
run node tests/speech.test.js
run node tests/celebrate.test.js
run node tests/sound.test.js
run node tests/mascot.test.js
run node tests/ranks.test.js
run node tests/summary.test.js
run node tests/slips.test.js
run node tests/vercel.test.js
run node tests/ai-table.test.js
for tz in UTC Europe/London America/New_York Australia/Sydney Pacific/Auckland America/Sao_Paulo; do
  printf '%-20s' "$tz"; TZ=$tz run node tests/logic.test.js
  printf '%-20s' "$tz"; TZ=$tz run node tests/history.test.js
done
exit $status
