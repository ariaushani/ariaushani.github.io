#!/bin/bash
# wait.sh file seconds log
for i in $(seq 1 $(( $2 / 2 ))); do grep -q "ENDED" "$3" 2>/dev/null && break; sleep 2; done; cat "$3"
