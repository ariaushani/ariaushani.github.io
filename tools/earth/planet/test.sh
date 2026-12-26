#!/bin/sh
# Everything about the planet that can be checked without looking: sh test.sh
cd "$(dirname "$0")"; E=/home/user/ariaushani.github.io/play/earth; for f in shared ground terrain water sky light; do node --check $E/$f.js && echo "$f ok"; done
node t-ground.mjs; for f in pads swap cost; do echo "== $f"; node dbg.mjs 2 640 360 $f.js | tr -d ' \n'; echo; done
