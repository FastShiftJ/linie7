#!/bin/bash
# mehrere Fahrten gleichzeitig: tests/rides.sh "1 stadt" "2 klein" ...
D=${OUT:-tests/out}; mkdir -p "$D"; i=0
for a in "$@"; do i=$((i+1)); timeout ${TO:-110} node tests/ride.mjs $a > $D/ride_$i.txt 2>&1 & done; wait
i=0; for a in "$@"; do i=$((i+1)); cat $D/ride_$i.txt | grep -v parallel_shader; done
