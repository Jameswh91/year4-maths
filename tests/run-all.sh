#!/bin/sh
# Runs the node tests. The logic tests are repeated in several time zones, because date arithmetic
# (the review schedule, streaks) can only go wrong in zones that have clock changes; UTC has none.
cd "$(dirname "$0")/.." || exit 1
status=0
node tests/generators.test.js | tail -1 || status=1
for tz in UTC Europe/London America/New_York Australia/Sydney Pacific/Auckland America/Sao_Paulo; do
  printf '%-20s' "$tz"; TZ=$tz node tests/logic.test.js | tail -1 || status=1
done
exit $status
