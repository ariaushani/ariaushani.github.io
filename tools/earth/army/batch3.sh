node shots.mjs mass mass '{"q":2}' .5 1 1 'js:S.look({lat:51,lon:14,dist:60});S.paint()' 1 'js:S.look({lat:45,lon:20,dist:640});S.paint()' 1 2>&1 | sed 's/ENDED/mass done/'
node shots.mjs raid raid '{"q":1,"disc":1}' 1 1.5 2 2 2>&1 | sed 's/ENDED/raid done/'
node shots.mjs night tanks '{"q":1,"hours":11}' 1.5 1.5 2>&1
