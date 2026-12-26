# Lays a book out as one grey picture: six sheets (2 across, 3 down) of 6 by 6 frames, 128 px each. Sheets: thick, right, left, top, bottom, heat.
import sys, io, numpy as np
from PIL import Image
from scipy import ndimage as nd
OUT = '/home/user/ariaushani.github.io/play/earth/tex/'
SET = {'smoke': dict(heat=1.6, q=62), 'blast': dict(heat=None, q=62), 'flame': dict(heat=None, q=66)}
for book in sys.argv[1:]:
    f = np.load(f'{book}.npy' if not book.endswith('-fast') else f'{book}.npy'); name = book.replace('-fast', ''); s = SET[name]; n = f.shape[-1]
    out = np.zeros((n * 6 * 3, n * 6 * 2), np.float32); y, x = np.mgrid[0:n, 0:n]; edge = np.clip((1 - np.maximum(abs(x - (n - 1) / 2), abs(y - (n - 1) / 2)) / (n / 2)) / .08, 0, 1)
    top = s['heat'] or np.percentile(f[:, 5][f[:, 5] > .02], 99.7); print(name, 'heat top', top)
    for i in range(36):
        a = np.clip(f[i, 0], 0, 1) * edge; w = np.clip(a, 0, 1) + 1e-4; big = [nd.gaussian_filter(f[i, j] * w, 5) / nd.gaussian_filter(w, 5) for j in range(1, 5)]
        t = np.clip(a / .06, 0, 1); ch = [a] + [np.clip(f[i, j] * t + b * (1 - t), 0, 1) for j, b in zip(range(1, 5), big)] + [np.sqrt(np.clip(f[i, 5] * edge / top, 0, 1))]
        for j, c in enumerate(ch):
            X, Y = (j % 2) * n * 6 + i % 6 * n, (j // 2) * n * 6 + i // 6 * n; out[Y:Y + n, X:X + n] = c
    im = Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)).convert('RGB'); im.save(OUT + f'fx-{name}.webp', quality=s['q'], method=6)
    import os; print(name, im.size, os.path.getsize(OUT + f'fx-{name}.webp') // 1024, 'KB')
