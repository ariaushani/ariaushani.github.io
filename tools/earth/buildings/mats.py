# My short names for materials -> names in the shared table (paint.js, read by the kit).
import sys; sys.path.insert(0, '/tmp/claude-0/s/666865733579/scratchpad/earth/models')
import kit
ALIAS = dict(dirt='soil', crop='crop_green', wheat='crop_gold', plough='crop_soil', spoil='rock', pale='ore_pale', water='pond', leach='pond_leach', line='white', dark='black', sheet='shed', sheetblue='shed_blue', sheetbeige='shed_beige', sheetgreen='shed_green',
    plant='windows_works', sroof='shed_roof', roofdark='shed_dark', bitumen='roof', unit='grey', office='facade', flats='windows', hot='iron_dark', fire='hot', steel='tank_steel', bare='steel', galv='pipe', tank='tank_white', leaf2='leaf_light', pine='leaf', redlamp='lamp_red', camo='paint', camo2='paint_dark')
def ident(n): n = ALIAS.get(n, n); return kit.ID[n]
LOOK = [r[4] for r in kit.TABLE]; NAME = [r[0] for r in kit.TABLE]
SOLID = [l in ('ground', 'rows') for l in LOOK]; FLOOR = {'curtain': 3.9, 'windows': 3.3, 'works': 8.0}
GROUND = [i for i, r in enumerate(kit.TABLE) if r[4] in ('ground', 'rows') or r[0] in ('pond', 'pond_leach', 'coal', 'ore', 'ore_pale', 'rock', 'white')]
