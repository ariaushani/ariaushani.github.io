node prof.mjs 2>&1 | sed 's/ENDED/prof done/'
node shots.mjs mass mass '{"q":2}' .5 1.5 1.5 2>&1 | sed 's/ENDED/mass done/'
node t-pick.mjs 2>&1
