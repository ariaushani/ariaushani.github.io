# batch.sh name from to level: whole games, three beside each other at most
cd /tmp/claude-0/s/666865733579/scratchpad/earth/rivals; for s in $(seq $2 $3); do node play.mjs $s 1200 ${4:-fair} 'war|peace|fallen|taken|ultimatum|gave in|join|stay|sent|strain|quarrel|closer|settled|accuse|agree|nuclear|uclear|pact|alliance|treaty' > $1-$s.txt 2>&1; done; echo done > $1-$2-$3.done
