node shots.mjs town town '{"q":2}' .3 'js:for(const u of S.mine)S.view.sel.add(u.id)' 1.2 'js:S.view.sel.clear();S.view.sel.add(S.mine[3].id);S.view.hover=S.mine[0].id;S.marks.mark(S.at(S.G.latOf([S.city.x,S.city.y,S.city.z]),S.G.lonOf([S.city.x,S.city.y,S.city.z]),1,2),"move");S.view.ghost={type:"battery",place:S.at(S.G.latOf([S.city.x,S.city.y,S.city.z]),S.G.lonOf([S.city.x,S.city.y,S.city.z]),-2,-2),ok:true}' .3 2>&1 | sed 's/ENDED/town done/'
node shots.mjs nuke nuke '{"q":2,"disc":1,"dist":26}' .6 .7 1.2 2.5 5 9 14 2>&1 | sed 's/ENDED/nuke done/'
node shots.mjs fleet fleet '{"q":1,"disc":1,"dist":7}' 2 2>&1 | sed 's/ENDED/fleet done/'
node shots.mjs raid raid '{"q":1,"disc":1}' 1 1.5 2 2 2>&1
