# The music of First Fire, note by note. Nothing here is loaded by the game: it plays the finished files next to this folder.
#   mkdir out; python3 score.py first berries …      → out/first.wav …      (needs numpy and scipy)
#   ffmpeg -i out/first.wav -c:a libmp3lame -q:a 6 -map_metadata -1 ../first.mp3
# One tune goes through all of it: D C A G A, down the ladder and half a step back up. It is hummed at the first fire, played on the thumb piano, on the lyre, and walks through the market in another beat.
import sys, wave, numpy as np
import band; from band import *
N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def m(x): a = {'#': 1, 'b': -1}.get(x[1], 0) if len(x) > 2 else 0; return 12 * (int(x[-1]) + 1) + N[x[0]] + a
def tune(text, at=0, up=0, loud=1.):          # "D5 3, C5 .5, - 1" → notes; a rest ends the breath
    out, now = [[]], at
    for w in text.split(','):
        p = w.split(); d = float(p[1])
        if p[0] == '-':
            if out[-1]: out.append([])
        else: out[-1].append((now, m(p[0]) + up, d, loud * (float(p[2]) if len(p) > 2 else .85)))
        now += d
    return [x for x in out if x], now - at
hum = lambda k: band.rng.normal(0, k)         # a hand is never quite on time
CH = {'Dm': 'D3 F3 A3', 'D5': 'D3 A3 D4', 'C': 'C3 G3 E4', 'G': 'G2 D3 B3', 'Am': 'A2 E3 C4', 'F': 'F2 C3 A3', 'Bb': 'Bb2 F3 D4', 'Gm': 'G2 D3 Bb3', 'Em': 'E3 G3 B3', 'D': 'D3 F#3 A3', 'Eb': 'Eb3 Bb3 G3', 'A': 'A2 E3 A3', 'Asus': 'A2 D3 E3'}
class Piece:
    def __init__(s, bpm, bars, beats=4, place='valley', drum=7., rattle=13., flute=0., choir=0., keys=0.): s.spb = 60 / bpm; s.beats = beats; s.g = dict(drum=drum, rattle=rattle, flute=flute, choir=choir, keys=keys); s.t = Tape(bars * beats * s.spb, place)
    def at(s, beat): return beat * s.spb + .05
    def play(s, x, beat, loud, pan=0, wet=.25, late=.008): s.t.put(x, s.at(beat) + hum(late), loud + hum(.7), pan, wet)
    def flute(s, text, bar, loud=-13, pan=.12, wet=.5, up=0, **o):
        lines, _ = tune(text, bar * s.beats, up)
        for l in lines: s.t.put(wind(l, s.spb, **o), s.at(l[0][0]) + .01, loud + s.g['flute'], pan, wet)
    def choir(s, chords, bar, loud=-20, vowel='mm', n=3, wet=.5, each=1, lean=.25, lift=0):
        for i, c in enumerate(chords.split()):
            if c == '-': continue
            for k, x in enumerate(CH[c].split()): s.t.put(voices(m(x) + lift, each * s.beats * s.spb * .98, vowel, n, .8, 1.05, lean), s.at((bar + i * each) * s.beats) - .25, loud - k * 1.2 + s.g['choir'], [-.3, .3, 0][k], wet)
    def ground(s, note, bar, bars, loud=-25, wet=.3, bright=900): s.t.put(bow(m(note), bars * s.beats * s.spb, 2.2, 2.5, bright), s.at(bar * s.beats) - .4 if bar else 0, loud, 0, wet)
    def pattern(s, text, fn, bar, bars, loud, pan=0, wet=.2, late=.008, step=None):   # "x..o" : one letter for each step; capitals are louder
        cells = text.replace(' ', '').replace('|', ''); step = step or .5; per = len(cells) * step / s.beats
        for r in range(int(round(bars / per))):
            for i, c in enumerate(cells):
                if c != '.': y = fn(c.lower()); y is not None and s.play(y, (bar + r * per) * s.beats + i * step, loud + (0 if c.isupper() else -4) + s.g['rattle' if c in 'xXzZ' else 'drum'], pan, wet, late)
drums = lambda low=82, high=310: lambda c: {'d': lambda: dum(low * band.rng.uniform(.985, 1.015)), 't': lambda: tak(high * band.rng.uniform(.97, 1.03)), 's': lambda: brush(), 'c': clap, 'x': lambda: seeds(), 'z': lambda: cymbal(2950 * band.rng.uniform(.99, 1.01))}[c]()

A1 = 'D5 3 .8, C5 .5 .7, A4 .5 .7, G4 1.5 .75, A4 .5 .7, A4 1.5 .7, - .5'                    # the tune
A2 = 'D5 1.5 .85, E5 .5 .8, F5 1 .95, E5 .5 .8, D5 .5 .8, C5 1 .8, D5 .5 .8, C5 .5 .7, A4 1.5 .75, - .5'
B1 = 'F4 .5 .7, G4 .5 .75, A4 1 .8, C5 1.5 .9, A4 .5 .75, G4 1.5 .8, F4 .5 .7, D4 1.5 .7, - .5'
B2 = 'A4 .5 .75, C5 .5 .8, D5 3 .9, E5 .5 .8, D5 .5 .75, C5 .5 .7, A4 .5 .65, D5 1.5 .7, - .5'

def first_fire():
    """the title and the first night: a hum, a flute, and then everybody"""
    p = Piece(66, 28, choir=-3, flute=1); p.ground('D2', 0, 27, -27); p.choir('D5 D5 C Dm', 0, -23, n=3); p.choir('Dm C Dm C F G Bb Dm', 4, -22); p.choir('Dm C Dm C F G Bb Dm', 12, -19.5, 'oo', 4); p.choir('Bb F C Dm Bb C D5 D5', 20, -21, 'mm')
    k = p.play
    for b, x in [(2, 'A4'), (3.5, 'D5'), (6, 'C5'), (7, 'A4'), (10, 'G4'), (12, 'A4'), (14.5, 'D4')]: k(kalimba(m(x)), b, -17, -.25, .5, .02)
    for x, b in ((A1, 4), (A2, 6), (B1, 8), (B2, 10)): p.flute(x, b, -12.5, bright=.42, breath=.62)
    arp = {'Dm': 'D4 A4 F4 A4 D5 A4 F4 A4', 'C': 'C4 G4 E4 G4 C5 G4 E4 G4', 'F': 'F4 C5 A4 C5 F4 C5 A4 G4', 'G': 'G4 D5 B4 D5 G4 D5 B4 A4', 'Am': 'A4 E5 C5 E5 A4 E5 C5 B4', 'Bb': 'Bb4 F4 D4 F4 Bb4 F4 D4 F4'}
    for i, c in enumerate('Dm C Dm C F G Bb Dm Bb F C Dm Bb C'.split()):
        for j, x in enumerate(arp[c].split()):
            if i > 7 and j % 2 and band.rng.random() < .45: continue
            k(kalimba(m(x)), (12 + i) * 4 + j * .5, -20 + (2 if j % 4 == 0 else 0) - (3 if i > 11 else 0), -.28 if j % 2 else -.12, .35, .012)
    p.pattern('D....... ....d...', drums(78), 8, 4, -16, 0, .35); p.pattern('D...d.t.D..dt.s.', drums(78), 12, 8, -14, .05, .3); p.pattern('D.......d.......', drums(78), 20, 4, -17, 0, .4); p.pattern('x.xxX.x.', drums(), 13, 7, -30, .45, .15)
    for x, b in ((A1, 12), (A2, 14), (B1, 16), (B2, 18)): p.flute(x, b, -11.5, bright=.5, breath=.5)
    p.flute('F4 3 .6, E4 .5 .5, C4 .5 .5, E4 1.5 .6, F4 .5 .5, C4 1.5 .5, - .5, F4 1.5 .6, G4 .5 .6, A4 1 .7, G4 .5 .6, F4 .5 .6, G4 1 .6, F4 .5 .6, E4 .5 .5, C4 1.5 .5, - .5', 12, -16.5, -.3, low=True, breath=.6)
    p.flute('- 2, D5 2 .6, C5 .5 .5, A4 1.5 .6, - 2, F4 1 .55, G4 1 .6, A4 3 .6, - 3', 20, -14, .2, .7, breath=.75, bright=.35); p.flute('D4 1 .5, F4 1 .5, G4 2 .55, A4 5 .5', 24.5, -15.5, .1, .8, breath=.8, bright=.3, low=True); return p

def berries():
    """the first springs and summers: two thumb pianos that answer each other, a rattle, a small flute that is in a good mood"""
    p = Piece(92, 40, flute=4.5, choir=1); k = p.play; H = 'G G C G G Em C D5'.replace('D5', 'D').split(); left = {'G': 'G3 D4 G4 B4', 'C': 'C4 G4 E4 C5', 'Em': 'E4 B4 G4 E5', 'D': 'D4 A4 F#4 D5'}; one, two = [0, 3, 6, 8, 11, 14], [2, 4, 7, 10, 12, 15]
    top = {'G': 'D5 B4 G5 D5 E5 D5', 'C': 'E5 C5 G5 E5 D5 C5', 'Em': 'E5 B4 G5 E5 D5 B4', 'D': 'D5 A4 F#5 E5 D5 A4'}
    for i in range(40):
        c = H[i % 8]; L = left[c].split(); T = top[c].split(); thin = i < 4 or i >= 36
        for j, s in enumerate(one):
            if not (thin and j % 2): k(kalimba(m(L[j % 4])), i * 4 + s / 4, -19 + (2 if s % 8 == 0 else 0), -.38, .22, .01)
        if 4 <= i < 38 and not 24 <= i < 28:
            for j, s in enumerate(two):
                if (i * 7 + j * 3) % 5: k(kalimba(m(T[j])), i * 4 + s / 4, -21.5, .4, .28, .01)
    p.pattern('x.xxx.xxx.xxx.xX', drums(), 6, 30, -29, .3, .12, step=.25); p.pattern('D..d..t.d..d..t.', drums(96, 380), 8, 16, -18, 0, .2, step=.25); p.pattern('D..d..t.d..d.tt.', drums(96, 380), 28, 8, -18, 0, .2, step=.25); p.pattern('....c.......c...', drums(), 28, 8, -26, -.2, .3, step=.25)
    v1 = 'D5 .75 .8, E5 .25 .7, G5 1.5 .9, E5 .5 .75, D5 1 .8, B4 .75 .7, D5 .25 .7, E5 2 .85, - 1, G5 .75 .85, A5 .25 .75, G5 .5 .8, E5 .5 .75, D5 2 .85, B4 .5 .7, A4 .5 .7, G4 2 .8, - 1'
    v2 = 'B4 .5 .75, D5 .5 .8, E5 2 .9, G5 .5 .8, E5 .5 .75, D5 1.5 .8, B4 .5 .7, A4 1.5 .75, - .5, E5 .75 .85, D5 .25 .7, B4 .5 .75, A4 .5 .75, B4 1.5 .8, D5 .5 .7, A4 .75 .7, G4 .25 .7, G4 2 .75, - 1'
    for b in (8, 28): p.flute(v1, b, -14, .1, .45, bright=.5, breath=.42, vib=.18)
    for b in (16, 32): p.flute(v2, b, -14, .1, .45, bright=.5, breath=.42, vib=.18)
    p.choir('G G C G G Em C D', 24, -24, 'oo', 3, lift=0); p.choir('G G', 36, -26, 'mm', 3, each=2); p.flute('D5 .75 .6, E5 .25 .5, G5 3 .65, - 2, D5 1 .5, B4 1 .55, G4 3 .55', 24, -16, .1, .7, breath=.6); return p

def long_winter():
    """autumn and winter: stones that ring, a low flute, a fire that must not go out"""
    p = Piece(54, 24, choir=-4.5, flute=2, drum=8); p.ground('D2', 0, 23, -25, .4, 700); k = p.play
    for i, x in enumerate('D5 - A4 - F5 - E5 - C5 - A4 - G4 - A4 - D5 - F5 A5 G5 - E5 - F5 - D5 - C5 - A4 -'.split()):
        if x != '-': k(litho(m(x)), i * 2 + (1 if i % 8 == 2 else 0), -14.5, .35 if i % 4 else -.3, .8, .03)
    for i, x in enumerate('D4 A4 D5 F5 E5 C5 A4 G4 F4 A4 C5 E5 D5 A4 F4 D4'.split() * 2): k(litho(m(x)), 32 + i * 1.5, -17.5, -.35 + .7 * (i % 3) / 2, .8, .03)
    p.choir('Dm Bb F C Dm Bb Gm Asus Dm Bb F C Bb C D5', 4, -20, 'mm', 4, lean=.4); p.choir('Dm Bb F C', 12, -23, 'oo', 4, lift=12)
    p.flute('A3 3 .7, C4 .5 .6, D4 3.5 .8, - 1, F4 2 .8, E4 .5 .7, D4 .5 .7, C4 1 .7, D4 .5 .65, E4 2.5 .75, - 1', 4, -12.5, .15, .65, low=True, breath=.7, bright=.45, glide=.08); p.flute('A3 1 .6, D4 1 .7, F4 2 .85, D4 1 .7, F4 1.5 .85, G4 .5 .75, F4 1 .75, D4 1.5 .75, Bb3 .5 .65, D4 2 .75, E4 1 .75, D4 1 .7, E4 2 .75, D4 3 .7, - 1', 8.0, -12.5, .15, .65, low=True, breath=.7, bright=.45, glide=.08)
    p.flute(A1, 13, -14.5, .1, .8, up=-12, low=True, breath=.75, bright=.42); p.flute(B1, 15, -14.5, .1, .8, up=-12, low=True, breath=.75, bright=.42); p.flute('D4 1 .6, F4 1 .6, G4 1 .65, A4 4 .7, - 2, G4 .5 .5, F4 .5 .5, D4 5 .6', 18, -14, .1, .8, low=True, breath=.8, bright=.4)
    p.pattern('D.......', drums(66), 8, 12, -19, 0, .6, .02); return p

def lyre(p, x, beat, loud, pan=-.2, wet=.25, body='lyre', late=.007, take=None, **o): p.play(pluck(m(x) if isinstance(x, str) else x, body=body, take=take if take is not None else int(band.rng.integers(3)), **o), beat, loud, pan, wet, late)
def mudbrick():
    """the first cities at work: a lyre that goes round and round, a drum, hands"""
    p = Piece(100, 44, place='court', flute=4, choir=-1); H = 'Dm C Dm F F C Dm Dm'.split(); L = {'Dm': 'D3 A3 D4 F4 E4 D4 A3 F4', 'C': 'C3 G3 C4 E4 D4 C4 G3 E4', 'F': 'F3 C4 F4 A4 G4 F4 C4 A4', 'G': 'G3 D4 G4 B4 A4 G4 D4 B4', 'Am': 'A3 E4 A4 C5 B4 A4 E4 C5', 'Bb': 'Bb3 F4 Bb4 D5 C5 Bb4 F4 D5'}
    prog = H * 3 + 'Bb F C Dm Bb F G Am'.split() + H + 'Dm C D5 D5'.replace('D5', 'Dm').split()
    for i, c in enumerate(prog):
        x = L[c].split()
        for j in range(8):
            if i >= 42 and j > 1 or (i < 4 and j in (5, 6)): continue
            lyre(p, x[j], i * 4 + j * .5, -16.5 + (2.5 if j in (0, 3, 6) else 0), -.3, bright=.62, sec=.95)
        if 4 <= i < 42: lyre(p, m(x[0]) - 12 if m(x[0]) > 52 else m(x[0]), i * 4, -14, .05, .12, 'oud', bright=.42, sec=2.6); lyre(p, m(x[1]) - 12, i * 4 + 2.5, -17, .05, .12, 'oud', bright=.42, sec=2.)
    p.pattern('D.t.d.t.', drums(84, 330), 6, 2, -17, 0, .18); p.pattern('D.tt.d.tD.t.d.tt', drums(84, 330), 8, 16, -15, 0, .18, step=.25); p.pattern('D.tt.d.tD.t.d.tt', drums(84, 330), 32, 8, -15, 0, .18, step=.25); p.pattern('....c.......c.c.', drums(), 16, 8, -23, .25, .25, step=.25); p.pattern('....c.......c.c.', drums(), 32, 8, -23, .25, .25, step=.25); p.pattern('xxXx', drums(), 12, 12, -31, .45, .1, step=.25); p.pattern('D...............', drums(70), 24, 8, -17, 0, .4, step=.25)
    v = 'D5 1.5 .85, E5 .5 .75, F5 1 .9, E5 .5 .8, D5 .5 .75, E5 1 .85, C5 .5 .75, D5 .5 .75, E5 1.5 .8, - .5, D5 1 .8, F5 1 .9, A5 1.5 .95, G5 .5 .8, F5 .5 .8, E5 .5 .8, F5 1 .85, E5 .5 .75, C5 1 .75, - .5'
    w = 'A4 1 .75, D5 1 .85, F5 .75 .85, E5 .25 .7, D5 1 .8, C5 1.5 .85, D5 .25 .7, C5 .25 .7, G4 1.5 .75, - .5, A4 1 .8, D5 .5 .8, E5 .5 .8, F5 1 .9, G5 .5 .85, F5 .5 .8, F5 .5 .8, E5 .5 .8, D5 .5 .75, C5 .5 .75, D5 1.5 .8, - .5'
    p.flute(w, 12, -17, -.2, .4, up=-12, low=True, breath=.5)
    for x, b in ((v, 8), (w, 20), (v, 32), (w, 36)): p.flute(x, b, -13, .15, .4, bright=.58, breath=.45, vib=.26)
    p.choir('Bb F C Dm Bb F G Am', 24, -19, 'ah', 4); p.flute('D5 4 .7, C5 4 .7, G4 3 .65, A4 1 .6, A4 3.5 .7, - .5, F5 4 .8, C5 2 .7, F5 2 .8, G5 3 .85, F5 .5 .7, E5 .5 .7, E5 3.5 .8', 24, -14, .15, .6, bright=.45, breath=.55); p.ground('D2', 24, 8, -27, .2); return p

def market():
    """the market by the river: six quick beats, a plucked lute that tells a story and is answered"""
    p = Piece(126, 80, 3, 'court', flute=1.5, choir=-1, drum=6); H = 'D D C D D G A D'.split(); B = {'D': 'D3 A3', 'C': 'C3 G3', 'G': 'G2 D3', 'A': 'A2 E3', 'Bb': 'Bb2 F3', 'F': 'F2 C3', 'Gm': 'G2 D3'}
    S = {'D': 'D4 F#4 A4', 'C': 'C4 E4 G4', 'G': 'B3 D4 G4', 'A': 'C#4 E4 A4', 'Bb': 'Bb3 D4 F4', 'F': 'A3 C4 F4', 'Gm': 'Bb3 D4 G4'}; prog = H * 5 + 'Bb Bb F F C C D D Bb Bb F F Gm Gm A A'.split() + H * 3
    for i, c in enumerate(prog):
        b = B[c].split(); s = S[c].split()
        if i < 78: lyre(p, b[0], i * 3, -13.5, 0, .1, 'oud', bright=.42, sec=2.2)
        if i >= 4 and i < 77:
            for j, x in ((1, s[1]), (1.5, s[2]), (2, s[0]), (2.5, s[2])): lyre(p, x, i * 3 + j, -20.5, -.42, .2, bright=.5, sec=1.4)
            if i % 2: lyre(p, b[1], i * 3 + 2, -17, 0, .1, 'oud', bright=.4, sec=1.6)
    a = 'A4 1 .9, A4 .5 .7, G4 .5 .7, F#4 .5 .75, G4 .5 .7, A4 2 .9, D5 1 .85, C5 1 .85, C5 .5 .7, B4 .5 .7, A4 .5 .75, G4 .5 .7, A4 3 .9, F#4 1 .85, F#4 .5 .7, G4 .5 .7, A4 .5 .8, F#4 .5 .7, G4 1.5 .9, F#4 .5 .7, E4 1 .8, E4 1 .8, F#4 .5 .75, G4 .5 .8, F#4 .5 .75, E4 .5 .7, D4 3 .9'
    b = 'D5 1.5 .95, E5 .5 .8, D5 1 .85, C#5 .5 .75, D5 .5 .8, A4 2 .85, C5 1 .85, B4 .5 .75, C5 .5 .75, B4 .5 .75, A4 .5 .75, A4 3 .85, A4 .5 .8, D5 .5 .8, F#5 1 .95, E5 .5 .8, D5 .5 .8, D5 1 .85, B4 1 .8, G4 1 .75, A4 .5 .8, G4 .5 .7, F#4 .5 .75, E4 .5 .7, F#4 .5 .7, E4 .5 .7, D4 3 .9'
    def lute(text, bar, loud=-12):
        for l in tune(text, bar * 3)[0]:
            for q, x, d, v in l:
                lyre(p, x, q, loud + (v - .9) * 18, .22, .2, 'oud', bright=.62, sec=min(2.4, .7 + d)); lyre(p, x + .05, q + .012, loud - 6 + (v - .9) * 18, .3, .2, 'oud', bright=.6, sec=min(2.4, .7 + d))
                if d >= 2: [lyre(p, x, q + 1 + r * .25, loud - 9 - (r % 2) * 2, .22, .2, 'oud', bright=.5, sec=.6) for r in range(int((d - 1) * 4) - 1)]
    lute(a, 8); lute(b, 16); lute(a, 56); lute(b, 64, -13)
    p.flute(a, 24, -13.5, -.1, .4, up=12, bright=.5, breath=.4, vib=.2); p.flute(b, 32, -13.5, -.1, .4, bright=.55, breath=.42, vib=.2); p.flute(b, 64, -14.5, -.1, .4, bright=.55, breath=.42, vib=.2)
    p.pattern('D.td.t', drums(92, 360), 8, 32, -15.5, 0, .16); p.pattern('D.ttdt', drums(92, 360), 56, 16, -15, 0, .16); p.pattern('D.....d.....', drums(80, 360), 40, 16, -16, 0, .3); p.pattern('z.....', drums(), 16, 24, -31, .5, .35); p.pattern('z..z..', drums(), 56, 16, -31, .5, .35); p.pattern('..c..c', drums(), 32, 8, -25, -.3, .2); p.pattern('..c..c', drums(), 64, 8, -25, -.3, .2); p.pattern('xxXxxX', drums(), 24, 48, -32, .4, .1)
    p.flute('D5 5 .8, C5 1 .7, C5 4 .75, A4 1.5 .7, - .5, G4 3 .7, C5 3 .8, A4 5 .8, - 1, F5 4.5 .85, D5 1.5 .75, C5 3 .8, F5 3 .85, G5 3 .9, D5 3 .8, E5 5 .85', 40, -13.5, .1, .6, breath=.55, bright=.45); p.choir('Bb F C D Bb F Gm A', 40, -20, 'oo', 3, each=2); return p

def evening():
    """evening on the walls: the lyre alone, then voices from the houses"""
    p = Piece(63, 28, place='court', choir=-4, flute=1.5, drum=9, keys=1); prog = 'Dm C Bb F Gm Dm Bb A Dm C Bb F F Gm Bb Dm'.split(); k = {'Dm': 'D3 A3 D4 F4 A4 F4', 'C': 'C3 G3 C4 E4 G4 E4', 'Bb': 'Bb2 F3 Bb3 D4 F4 D4', 'F': 'F2 C3 A3 C4 F4 C4', 'Gm': 'G2 D3 Bb3 D4 G4 D4', 'A': 'A2 E3 A3 C#4 E4 C#4'}
    for i in range(27):
        x = k[(prog + prog)[i]].split()
        for j, (b, n) in enumerate(zip((0, .5, 1, 1.5, 2, 3), x)):
            if i > 23 and j > 3: continue
            lyre(p, n, i * 4 + b, -13.5 - (j > 0) * 2.5, -.18 + .06 * j, .45, bright=.45, sec=3.6, late=.014)
    for i, (n, o) in enumerate([('F5', 'D5'), ('E5', 'C5'), ('D5', 'Bb4'), ('C5', 'A4'), ('Bb4', 'G4'), ('A4', 'F4'), ('D5', 'Bb4'), ('C#5', 'A4')]):
        for r in (0, 16):
            if r + i > 1: lyre(p, n, (r + i) * 4 + 2.5, -16, .3, .5, bright=.5, sec=3.2, late=.012); lyre(p, o, (r + i) * 4 + 2.53, -18, .3, .5, bright=.45, sec=3.2, late=.012)
    p.choir('Dm C Bb F F Gm Bb Dm', 8, -20, 'mm', 4, lean=.35); p.choir('Dm C Bb F Gm Dm Bb A', 16, -19.5, 'oo', 4, lean=.35); p.ground('D2', 8, 18, -28, .3, 700)
    for x, b in ((A1, 8), (A2, 10), (B1, 12), (B2, 14)): p.flute(x, b, -14, .12, .7, bright=.42, breath=.65, glide=.07)
    p.flute('A4 2 .6, F4 1 .5, D4 1 .5, E4 4 .6, D4 2.5 .6, C4 .5 .5, Bb3 .5 .5, C4 3 .6, - 1.5, D4 1 .5, G4 2 .65, F4 1 .55, F4 3 .6, D4 1 .5, D4 2 .55, E4 1 .5, F4 1 .55, E4 4 .6', 16, -16, -.2, .7, low=True, breath=.7, bright=.45); p.pattern('D.......', drums(72), 12, 12, -21, 0, .5, .015); return p

def coming():
    """something is coming: low drums, a half step that does not let go. It can go round"""
    p = Piece(80, 20, drum=6, choir=-2, flute=2); p.ground('D2', 0, 20, -22, .25, 1100); p.t.put(bow(m('A2'), 19 * 4 * p.spb, 3, 2, 900), 0, -28, .1, .3)
    p.pattern('D..d..D.d..d..tt', drums(64, 240), 0, 20, -13.5, 0, .3, step=.25); p.pattern('........T.......', drums(64, 190), 4, 16, -15, -.3, .5, step=.25); p.pattern('x.x.X.x.x.x.X.xx', drums(), 4, 16, -28, .4, .15, step=.25)
    r = 'D3 D3 Eb3 D3 A3 D3 Eb3 C3'.split()
    for i in range(16):
        for j in range(8): lyre(p, r[j] if i % 4 != 3 else 'D3 D3 F3 Eb3 D3 C3 D3 A2'.split()[j], (4 + i) * 4 + j * .5, -17 + (3 if j in (0, 2) else 0), -.2, .2, 'oud', bright=.5, sec=1.1)
    for b, c in ((8, 'D5'), (10, 'Eb'), (12, 'D5'), (14, 'Eb'), (16, 'Dm'), (18, 'Asus')): p.choir(c, b, -20.5, 'oo', 4, each=2, lean=.6)
    p.flute('- 2, D5 .25 .8, Eb5 1.5 .9, D5 2.25 .8, - 4, - 2, A4 .25 .8, Bb4 1 .85, A4 .5 .75, F4 2.25 .8', 6, -15, .25, .8, breath=.95, bright=.6, glide=.09); p.flute('- 2, D5 .25 .85, Eb5 1 .9, F5 .75 .9, Eb5 .5 .8, D5 1.5 .85, - 4, A4 .5 .8, Bb4 .5 .8, C5 .5 .85, D5 3.5 .95', 14, -14.5, .25, .8, breath=.95, bright=.6, glide=.09); return p

def sing(p, text, bar, loud=-14, pan=0, wet=.45, vowel='ah', n=4, up=0):
    for l in tune(text, bar * p.beats, up)[0]:
        for q, x, d, v in l: p.t.put(voices(x, max(.12, d * p.spb * .92), vowel, n, .07, .28), p.at(q) + hum(.006), loud + p.g['choir'] + (v - .85) * 16, pan, wet)
def hunt():
    """off to the hunt: skins, a flute that calls and people who answer"""
    p = Piece(138, 72, 3, choir=-1, flute=2.5, drum=6, rattle=12); k = p.play
    p.pattern('D..d..', drums(80, 330), 0, 8, -16, 0, .3); p.pattern('D.td.t', drums(80, 330), 8, 24, -14.5, 0, .25); p.pattern('D..d.t', drums(70, 300), 32, 12, -18, 0, .4); p.pattern('D.tdtt', drums(80, 330), 44, 24, -14, 0, .25); p.pattern('D..d..', drums(80, 330), 68, 3, -17, 0, .35)
    p.pattern('x.xX.x', drums(), 4, 28, -31, .4, .15); p.pattern('x.xX.x', drums(), 44, 26, -31, .4, .15); p.pattern('...c..', drums(), 16, 16, -25, -.3, .3); p.pattern('...c.c', drums(), 52, 16, -25, -.3, .3)
    low = 'D3 A3 D4 A3 C4 A3|D3 A3 D4 A3 E4 D4|C3 G3 C4 G3 D4 C4|D3 A3 D4 A3 C4 A3'.split('|')
    for i in range(70):
        if 32 <= i < 40: continue
        for j, x in enumerate(low[i % 4].split()):
            if i > 3 or j % 3 == 0: k(kalimba(m(x) + 12), i * 3 + j * .5, -21 + (2.5 if j in (0, 3) else 0), -.3 if j % 2 else -.1, .25, .009)
    call = 'A4 1 .85, D5 1 .9, E5 1 .85, G5 1.5 .95, E5 .5 .8, D5 1 .85, C5 1 .8, D5 .5 .8, C5 .5 .75, A4 1 .8, A4 2.5 .8, - .5'
    answer = 'D4 1 .8, F4 .5 .8, G4 .5 .85, A4 1 .95, G4 1.5 .9, F4 .5 .8, D4 1 .85, C4 1 .8, D4 1 .85, F4 1 .85, D4 2.5 .9, - .5'
    for b in (8, 16, 44, 52): p.flute(call, b, -14, .15, .45, bright=.55, breath=.5)
    for b in (12, 20, 48, 56): sing(p, answer, b, -15.5)
    p.flute('D5 2 .8, F5 1 .85, G5 3 .9, A5 1.5 .95, G5 .5 .85, F5 1 .85, D5 3 .85, C5 1 .8, D5 1 .85, F5 1 .85, G5 1.5 .9, F5 .5 .8, D5 1 .8, C5 1 .8, D5 1 .8, A4 1 .75, D5 2.5 .85, - .5', 24, -14, .15, .5, bright=.55, breath=.5)
    p.choir('D5 F C D5', 32, -21, 'oo', 4, each=2); p.flute('A4 4 .6, G4 1 .55, F4 1 .55, F4 3 .6, C4 3 .55, - 3, E4 1.5 .55, G4 1.5 .6, A4 3 .65, C5 1.5 .7, A4 1.5 .65, G4 3 .6, D5 6 .75', 32, -15, .1, .7, low=True, breath=.7, bright=.45)
    sing(p, answer, 60, -15.5); p.flute(answer, 60, -14.5, .2, .45, up=12, bright=.5); sing(p, answer, 64, -15.5, n=5); p.flute('D5 2 .8, C5 1 .75, A4 3 .8, G4 1 .75, A4 1 .75, C5 1 .8, D5 5.5 .85', 64, -14.5, .2, .5, bright=.5); p.ground('D2', 32, 8, -28, .3); return p

def river():
    """boats on the river: a lyre that never quite stands still, a low flute, a drum far off"""
    p = Piece(80, 34, place='court', flute=2.5, choir=-4, drum=7, keys=0); prog = 'Dm G Dm C F C G Dm'.split(); A = {'Dm': 'D3 A3 F4 A3 D4 F4 A4 F4', 'G': 'G2 D3 B3 D3 G3 B3 D4 B3', 'C': 'C3 G3 E4 G3 C4 E4 G4 E4', 'F': 'F2 C3 A3 C3 F3 A3 C4 A3'}
    for i in range(33):
        x = A[(prog * 5)[i] if i < 32 else 'Dm'].split()
        for j in range(8):
            if i == 32 and j > 4 or i < 2 and j % 2: continue
            lyre(p, x[j], i * 4 + j * .5, -15.5 + (2 if j in (0, 3, 6) else 0), -.22 + .05 * j, .35, bright=.5, sec=1.9, late=.011)
        if i > 7 and i < 32 and i % 2: k0 = 'D5 A4 F5 E5 D5 G5 E5 D5'.split()[(i * 3) % 8]; p.play(kalimba(m(k0)), i * 4 + 2.5, -23, .4, .5, .015); p.play(kalimba(m('A5')), i * 4 + 3, -25, .45, .5, .015)
    v = 'A4 1.5 .8, D5 .5 .75, F5 1.5 .9, E5 .5 .8, D5 2 .85, B4 1.5 .75, - .5, A4 1 .75, D5 .5 .8, E5 .5 .8, F5 1 .85, A5 1 .9, G5 2.5 .9, E5 1 .8, - .5'
    w = 'A5 1.5 .9, G5 .5 .8, F5 1 .85, C5 1 .75, E5 1.5 .85, D5 .5 .75, C5 1 .8, G4 1 .7, B4 1 .75, D5 1 .8, G5 1.5 .85, F5 .25 .75, E5 .25 .75, D5 3.5 .85, - .5'
    p.flute(v, 8, -14, .15, .5, bright=.45, breath=.55); p.flute(w, 12, -14, .15, .5, bright=.48, breath=.52); p.flute(v, 24, -14, .15, .5, bright=.5, breath=.5); p.flute(w, 28, -14, .15, .5, bright=.45, breath=.6)
    for l in tune('A3 3 .8, D4 1 .75, B3 3 .8, G3 1 .7, F3 2 .75, A3 2 .8, G3 3 .8, - 1, A3 2 .8, C4 2 .85, G3 2 .8, E4 2 .85, D4 2 .85, B3 2 .8, A3 3 .8, - 1', 16 * 4)[0]:
        for q, x, d, vv in l: lyre(p, x, q, -9.5, .3, .35, 'oud', bright=.55, sec=min(2.8, d * p.spb + .5))
    p.choir('Dm G Dm C F C G Dm', 16, -21, 'oo', 3); p.choir('Dm G Dm C F C G Dm', 24, -20, 'oo', 4); p.pattern('D.......d.....t.', drums(78, 300), 8, 24, -18, 0, .35, step=.25); p.pattern('x...x...x...x.x.', drums(), 16, 16, -34, .4, .2, step=.25); p.ground('D2', 0, 4, -29, .3, 700); return p

ALL = dict(first=first_fire, berries=berries, winter=long_winter, mudbrick=mudbrick, market=market, evening=evening, coming=coming, hunt=hunt, river=river)
if __name__ == '__main__':
    for name in sys.argv[1:]:
        band.rng = np.random.default_rng(sum(map(ord, name))); p = ALL[name](); y = p.t.mix(-18.)
        w = wave.open(f'out/{name}.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1).T * 32767).astype('<i2').tobytes()); w.close(); print(name, round(y.shape[1] / SR, 1), 's', round(loudness(y), 1), 'LUFS peak', round(20 * np.log10(np.abs(y).max()), 1))
