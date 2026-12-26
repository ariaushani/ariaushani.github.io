import sys, numpy as np
from PIL import Image
from scipy import ndimage as N
Image.MAX_IMAGE_PIXELS = None
S = '/tmp/claude-0/s/666865733579/scratchpad/earth'
v = np.asarray(Image.open(sys.argv[1]).convert('RGB').resize((4096, 2048), Image.LANCZOS)).astype(np.float32) / 255
bm = np.asarray(Image.open(S + '/raw/bm07.jpg').convert('RGB').resize((4096, 2048), Image.LANCZOS)).astype(np.float32) / 255
lat = 90 - (np.arange(2048) + .5) / 2048 * 180
low = v.min(2)                                   # clouds are white: the least of the three colours is what they add
sea = N.gaussian_filter((bm[..., 2] > bm[..., 0] + .02) & (bm.sum(2) < .45), 2, output=np.float32)
base = N.gaussian_filter(bm.min(2), 3) * 1.35 + .10
# sun glint: broad, soft stripes over tropical sea; what stays bright in the darkest part of the neighbourhood is glint, not cloud
floor = N.gaussian_filter(N.percentile_filter(low[::4, ::4], 28, size=(30, 10)), (5, 2)); floor = np.asarray(Image.fromarray(floor).resize((4096, 2048), Image.BICUBIC))
trop = np.clip((38 - np.abs(lat)) / 10, 0, 1)[:, None]
glint = np.clip(floor, 0, .7) * trop
base = np.maximum(base * (1 - sea) + .10 * sea, np.minimum(glint * 1.2, .8) * sea + 0)
lin = lambda x: np.clip(x, 0, 1) ** 2.1
c = np.clip((lin(low) - lin(base) * 1.1) / (.86 - lin(base) * 1.1), 0, 1)
# Where the ground itself is white all year there is nothing to tell the two apart: keep a thin copy of the weather a quarter turn away.
bm1 = np.asarray(Image.open(S + '/raw/bm01.jpg').convert('RGB').resize((4096, 2048), Image.LANCZOS)).astype(np.float32) / 255
white = N.gaussian_filter((bm.min(2) > .5).astype(np.float32), 5); white = np.maximum(white, np.clip(np.where(lat > 0, lat - 70, -lat - 57.5) / 5, 0, 1)[:, None])
away = np.roll(c[::-1], 1500, 1); away = N.shift(away, (-160, 0), order=1, mode='nearest')
other = np.roll(np.concatenate([c[int(2048*.2):int(2048*.2)+220][::-1], c[220:]], 0), 1300, 1)
# Caps: a round piece of the weather of the middle latitudes laid over each pole, so that nothing runs together there.
yy, xx = np.mgrid[0:2048, 0:4096]; la = 90 - (yy + .5) / 2048 * 180; lo = (xx + .5) / 4096 * 2 * np.pi; r = 90 - np.abs(la); px, py = r * np.cos(lo), r * np.sin(lo); pole = np.zeros_like(c)
for sign, la0, lo0 in ((1, 47, -35), (-1, -40, 95)):
    half = la * sign > 40; y = (90 - (la0 + py[half] * .72)) / 180 * 2048; x = ((lo0 + px[half] * .72 / np.cos(np.radians(la0)) + 180) / 360 * 4096) % 4096; pole[half] = N.map_coordinates(c, [y, x], order=1, mode='grid-wrap')
def seam(c, w=26):      # the two edges of the picture are a day apart: fold them into each other
    t = np.clip(1 - np.arange(w) / w, 0, 1) ** 1.5 * .5; o = c.copy(); r = c[:, ::-1]
    o[:, :w] = c[:, :w] * (1 - t) + r[:, :w] * t; o[:, -w:] = o[:, :w][:, ::-1] * 0 + c[:, -w:] * (1 - t[::-1]) + r[:, -w:] * t[::-1]; return o
c = seam(c)
c = c * (1 - white) + pole * white * .55
# Thin veils over land are smoke and dust as often as cloud, and the player wants to see the country below.
c = np.where(sea > .5, c, np.clip((c - .06) / .94, 0, 1) ** 1.25)
c = N.gaussian_filter(c, .6); print('cover', c.mean(), (c > .3).mean())
out = Image.fromarray((np.sqrt(c) * 255).astype(np.uint8))      # kept as a square root: finer steps in the thin parts
out.save(S + '/planet/dl/cl4.png'); out.resize((1400, 700), Image.LANCZOS).save(S + '/planet/dl/cl.png')
