node shots.mjs nuke nuke '{"q":2,"disc":1,"dist":26}' .6 .7 1.2 2.5 5 9 2>&1 | sed 's/ENDED/nuke done/'
node shots.mjs fleet fleet '{"q":1,"disc":1,"dist":7}' 2.5 2>&1 | sed 's/ENDED/fleet done/'
node shots.mjs tanks tanks '{"q":2}' 1 2 3 2>&1
