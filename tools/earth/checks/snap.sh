# A frozen copy of the game to test: sh snap.sh name
D=$(dirname $0)/snap/$1; mkdir -p $D/play; rm -rf $D/play/earth; cp -r /home/user/ariaushani.github.io/play/earth $D/play/earth; for f in $D/play/earth/*.js; do node --check $f || echo BAD $f; done; echo $D
