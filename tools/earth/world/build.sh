#!/bin/sh
# Everything from S/raw to play/earth/data, in order. About two minutes.
cd "$(dirname "$0")" && mkdir -p out && python3 -I 1-shape.py heights && python3 -I 1-shape.py && python3 -I 2-cover.py && python3 -I 3-lands.py && python3 -I 4-heights.py && python3 -I 5-pack.py && node --max-old-space-size=8000 6-nav.mjs && python3 -I 7-look.py && node test.mjs
