#!/bin/bash
# mehrere Fahrten gleichzeitig: tests/rides.sh "1 stadt" "2 klein" ... Vor @ stehen Optionen, zum Beispiel '{"rain":"schnee","works":"an"}@7 gelenk'
D=${OUT:-tests/out}; mkdir -p "$D"; i=0
for a in "$@"; do i=$((i+1)); o='{}'; case "$a" in *@*) o="${a%%@*}"; a="${a#*@}";; esac; OPT="$o" timeout ${TO:-110} node tests/ride.mjs $a > $D/ride_$i.txt 2>&1 & done; wait
i=0; for a in "$@"; do i=$((i+1)); cat $D/ride_$i.txt | grep -v parallel_shader; done
