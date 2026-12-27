// The names of our own people, and what the first six become known for. Invented, short, and easy to say. Rules in sim/folk.js.
export const NAMES = {
    f: ['Sefa', 'Miru', 'Weha', 'Dalu', 'Loma', 'Velka', 'Hesha', 'Tunu', 'Nemi', 'Kesu', 'Pova', 'Zeni', 'Ruka', 'Ottil', 'Bira', 'Falu', 'Yelu', 'Gelma', 'Chavu', 'Irru', 'Senda', 'Mavi', 'Tolla', 'Ubri', 'Quilu', 'Leshi', 'Wenna', 'Havu', 'Jola', 'Emba'],
    m: ['Ilo', 'Garu', 'Tebb', 'Orro', 'Hadu', 'Kotu', 'Dorn', 'Varo', 'Tolm', 'Rusk', 'Eddo', 'Josk', 'Pell', 'Haro', 'Bemo', 'Zurro', 'Lenk', 'Wabo', 'Sudd', 'Mokk', 'Farn', 'Ulo', 'Gesk', 'Tiro', 'Nabb', 'Oddo', 'Corr', 'Yorv', 'Hult', 'Pim']
};
// Each happening goes to one of them, the first that comes; whoever has one keeps it. role: what a text asks for with q.name(role).
const tech = id => s => !!s.tech.done[id], way = { firekeepers: 'who fed the fire that first night', wolfrunners: 'who ran at the wolves', nightsingers: 'who sang to the wolves' };
export const KNOWN = {
    1: [
        { role: 'fire', what: s => way[Object.keys(way).find(id => s.ways?.[id])] || 'who keeps the fire', is: s => s.story.seen.firstnight >= 0 && !s.story.event },
        { role: 'roof', what: 'who put up the first roof', is: s => !!(s.first.shelter || s.first.stilthouse || s.first.tent || s.first.longhouse) },
        { role: 'hunter', what: 'the first hunter', is: tech('spears') }, { role: 'teller', what: 'who tells the stories', is: tech('stories') }, { role: 'clay', what: 'who found the clay', is: tech('pots') },
        { role: 'seed', what: 'who planted the first seed', is: tech('seeds') }, { role: 'boat', what: 'who built the first boat', is: tech('boats') }, { role: 'herbs', what: 'who knows every leaf', is: tech('herbs') }, { role: 'hill', what: 'who was first over the hill', is: tech('watching') }],
    2: [
        { role: 'brick', what: 'who laid the first brick', is: tech('mudbrick') }, { role: 'writer', what: 'the first to write', is: tech('writing') }, { role: 'plough', what: 'who ploughed the first field', is: tech('ploughing') }, { role: 'smith', what: 'who poured the first bronze', is: tech('bronze') }, { role: 'sailor', what: 'who sailed out of sight of land', is: tech('sails') },
        { role: 'priest', what: 'who climbs the temple steps', is: tech('priests') }, { role: 'wheel', what: 'who made the first wheel', is: tech('wheel') }, { role: 'market', what: 'who opened the first market', is: tech('markets') }, { role: 'weaver', what: 'who wove the first cloth', is: tech('weaving') }]
};
// Who else can be missing, when it is none of the six: [who, f or m].
export const OTHERS = { 1: [['a boy', 'm'], ['a girl', 'f'], ['an old man', 'm'], ['an old woman', 'f'], ['a young hunter', 'm'], ['a mother', 'f']], 2: [['a potter', 'f'], ['a farmer', 'm'], ['a weaver', 'f'], ['a boatman', 'm'], ['a boy', 'm'], ['a girl', 'f']] };
