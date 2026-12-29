"""Builds pixel.woff2, the font of the links and of the Work page: squares on a grid, like the name on the home page.

    pip install fonttools brotli && python3 font/pixel.py

Ten squares make one em and a capital is seven squares tall. The axis GAPS is the space between two squares,
in hundredths of a square, so that site.js can make it exactly one pixel of the screen.
"""
import os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib.tables.TupleVariation import TupleVariation

# Seven rows down to the line, then up to two below it. +2 in front: the first two rows stand above the capitals.
LETTERS = {
    'A': '..#.. .#.#. #...# #...# ##### #...# #...#',
    'B': '####. #...# #...# ####. #...# #...# ####.',
    'C': '.###. #...# #.... #.... #.... #...# .###.',
    'D': '####. #...# #...# #...# #...# #...# ####.',
    'E': '##### #.... #.... ####. #.... #.... #####',
    'F': '##### #.... #.... ####. #.... #.... #....',
    'G': '.###. #...# #.... #.### #...# #...# .###.',
    'H': '#...# #...# #...# ##### #...# #...# #...#',
    'I': '# # # # # # #',
    'J': '...# ...# ...# ...# ...# #..# .##.',
    'K': '#...# #..#. #.#.. ##... #.#.. #..#. #...#',
    'L': '#.... #.... #.... #.... #.... #.... #####',
    'M': '#...# ##.## #.#.# #.#.# #...# #...# #...#',
    'N': '#...# ##..# ##..# #.#.# #..## #..## #...#',
    'O': '.###. #...# #...# #...# #...# #...# .###.',
    'P': '####. #...# #...# ####. #.... #.... #....',
    'Q': '.###. #...# #...# #...# #.#.# #..#. .##.#',
    'R': '####. #...# #...# ####. #.#.. #..#. #...#',
    'S': '.#### #.... #.... .###. ....# ....# ####.',
    'T': '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
    'U': '#...# #...# #...# #...# #...# #...# .###.',
    'V': '#...# #...# #...# #...# .#.#. .#.#. ..#..',
    'W': '#...# #...# #...# #.#.# #.#.# #.#.# .#.#.',
    'X': '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
    'Y': '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..',
    'Z': '##### ....# ...#. ..#.. .#... #.... #####',
    'a': '.... .... .##. ...# .### #..# .###',
    'b': '#... #... ###. #..# #..# #..# ###.',
    'c': '.... .... .### #... #... #... .###',
    'd': '...# ...# .### #..# #..# #..# .###',
    'e': '.... .... .##. #..# #### #... .###',
    'f': '.## .#. ### .#. .#. .#. .#.',
    'g': '.... .... .### #..# #..# #..# .### ...# .##.',
    'h': '#... #... ###. #..# #..# #..# #..#',
    'i': '# . # # # # #',
    'j': '.# .. .# .# .# .# .# .# #.',
    'k': '#... #... #..# #.#. ##.. #.#. #..#',
    'l': '#. #. #. #. #. #. ##',
    'm': '..... ..... ####. #.#.# #.#.# #.#.# #.#.#',
    'n': '.... .... ###. #..# #..# #..# #..#',
    'o': '.... .... .##. #..# #..# #..# .##.',
    'p': '.... .... ###. #..# #..# #..# ###. #... #...',
    'q': '.... .... .### #..# #..# #..# .### ...# ...#',
    'r': '... ... #.# ##. #.. #.. #..',
    's': '.... .... .### #... .##. ...# ###.',
    't': '.#. .#. ### .#. .#. .#. .##',
    'u': '.... .... #..# #..# #..# #..# .###',
    'v': '..... ..... #...# #...# .#.#. .#.#. ..#..',
    'w': '..... ..... #.#.# #.#.# #.#.# #.#.# .#.#.',
    'x': '.... .... #..# #..# .##. #..# #..#',
    'y': '.... .... #..# #..# #..# #..# .### ...# .##.',
    'z': '.... .... #### ...# .##. #... ####',
    '0': '.##. #..# #..# #..# #..# #..# .##.',
    '1': '.# ## .# .# .# .# .#',
    '2': '###. ...# ...# .##. #... #... ####',
    '3': '###. ...# ...# .##. ...# ...# ###.',
    '4': '#..# #..# #..# #### ...# ...# ...#',
    '5': '#### #... #... ###. ...# ...# ###.',
    '6': '.### #... #... ###. #..# #..# .##.',
    '7': '#### ...# ...# ..#. ..#. .#.. .#..',
    '8': '.##. #..# #..# .##. #..# #..# .##.',
    '9': '.##. #..# #..# .### ...# ...# ###.',
    '-': '... ... ... ### ... ... ...',
    '–': '.... .... .... #### .... .... ....',
    '—': '...... ...... ...... ###### ...... ...... ......',
    '+': '..... ..#.. ..#.. ##### ..#.. ..#.. .....',
    '=': '.... .... #### .... #### .... ....',
    '/': '..# ..# .#. .#. .#. #.. #..',
    '.': '. . . . . . #',
    ',': '.. .. .. .. .. .. .# #.',
    ':': '. . # . . . #',
    ';': '.. .. .# .. .. .. .# #.',
    '·': '. . . # . . .',
    '!': '# # # # # . #',
    '?': '.##. #..# ...# ..#. .#.. .... .#..',
    '(': '.# #. #. #. #. #. .#',
    ')': '#. .# .# .# .# .# #.',
    "'": '# # . . . . .',
    '’': '.# .# #. .. .. .. ..',
    '‘': '.# #. #. .. .. .. ..',
    '"': '#.# #.# ... ... ... ... ...',
    '“': '..#.# .#.#. .#.#. ..... ..... ..... .....',
    '”': '.#.#. .#.#. #.#.. ..... ..... ..... .....',
    '#': '.#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.',
    '&': '.##.. #..#. #..#. .##.. #.#.# #..#. .##.#',
    '@': '.###. #...# #.### #.#.# #.### #.... .###.',
    '%': '#...# ...#. ...#. ..#.. .#... .#... #...#',
    'é': '+2 ..#. .#.. .... .... .##. #..# #### #... .###',
}
CELL, GAP, MOST = 100, 20, 50

glyphs, widths, shifts = {}, {}, {}
for char, rows in LETTERS.items():
    rows, pen, moves, above = rows.split(), TTGlyphPen(None), [], 0
    if len(rows[0]) > 1 and rows[0][0] == '+':
        above = int(rows.pop(0))
    for j, row in enumerate(rows, -above):
        for i, on in enumerate(row):
            if on == '#':
                x, y = i * CELL, (6 - j) * CELL
                right, top = x + CELL - GAP, y + CELL - GAP
                pen.moveTo((x, y)); pen.lineTo((x, top)); pen.lineTo((right, top)); pen.lineTo((right, y)); pen.closePath()
                moves += [(0, 0), (0, 1), (1, 1), (1, 0)]          # the corners that a wider gap pulls in
    name = 'u%04X' % ord(char)
    glyphs[name], widths[name], shifts[name] = pen.glyph(), (len(rows[0]) + 1) * CELL, moves

order = ['.notdef', 'space', *glyphs]
glyphs |= {'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph()}
widths |= {'.notdef': 400, 'space': 400}
font = FontBuilder(1000, isTTF=True)
font.setupGlyphOrder(order)
font.setupCharacterMap({32: 'space'} | {ord(c): 'u%04X' % ord(c) for c in LETTERS})
font.setupGlyf(glyphs)
font.setupHorizontalMetrics({n: (widths[n], 0) for n in order})
font.setupHorizontalHeader(ascent=900, descent=-200)              # puts the capitals in the middle of their line
font.setupOS2(version=4, sTypoAscender=900, sTypoDescender=-200, sTypoLineGap=0, usWinAscent=900, usWinDescent=200, sCapHeight=700, sxHeight=500, fsSelection=1 << 7 | 1 << 6)
font.setupNameTable({'familyName': 'Aria Pixel', 'styleName': 'Regular'})
font.setupPost(isFixedPitch=False)
font.setupFvar([('GAPS', 0, GAP, MOST, 'Gaps')], [])
font.setupGvar({n: [TupleVariation({'GAPS': (-1, -1, 0)}, [(x * GAP, y * GAP) for x, y in m] + [(0, 0)] * 4),
                    TupleVariation({'GAPS': (0, 1, 1)}, [(-x * (MOST - GAP), -y * (MOST - GAP)) for x, y in m] + [(0, 0)] * 4)]
                for n, m in shifts.items()})
font.font.flavor = 'woff2'
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pixel.woff2')
font.save(out)
print(out, os.path.getsize(out), 'bytes,', len(LETTERS), 'letters')
