# Makes play/earth/tex: eight kinds of ground from Poly Haven (CC0), evened out so that no spot stands out when they repeat, and the clouds of 22 September 2024 (NASA).
import numpy as np, os
from PIL import Image
from scipy import ndimage as N
S = '/tmp/claude-0/s/666865733579/scratchpad/earth/planet/'; T = '/home/user/ariaushani.github.io/play/earth/tex/'
ids = ['rocky_terrain_02', 'forest_leaves_03', 'dry_ground_rocks', 'aerial_sand', 'marble_cliff_05', 'snow_02', 'farm_soil', 'aerial_rocks_04']
keep = [.75, .5, .85, .9, 1, .9, .8, .9]     # how much of the contrast of each to keep
n = 512; lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4); srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055)
col = np.zeros((n * 8, n, 3)); bump = np.zeros((n * 8, n * 2))
for i, k in enumerate(ids):
    a = lin(np.asarray(Image.open(S + f'dl/ph/{k}.c.jpg').convert('RGB').resize((n, n), Image.LANCZOS)) / 255.)
    m = a.mean((0, 1)); wide = N.gaussian_filter(a, (42, 42, 0), mode='wrap'); a = a / wide                      # even out broad light and dark
    lum = (a @ [.25, .6, .15])[..., None]; a = lum + (a - lum) * .6                                                 # and most of its own colour
    a = np.clip(1 + (a - 1) * keep[i], .12, 3.4); a /= a.mean((0, 1)); col[i * n:(i + 1) * n] = srgb(np.clip(a * .2140, 0, 1))
    b = np.asarray(Image.open(S + f'dl/ph/{k}.n.jpg').convert('RGB').resize((n, n), Image.LANCZOS)) / 255.; b = b - N.gaussian_filter(b, (60, 60, 0), mode='wrap') + .5
    bump[i * n:(i + 1) * n, :n] = b[..., 0]; bump[i * n:(i + 1) * n, n:] = b[..., 1]
    print(k, m, a.std())
Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)).save(T + 'ground.webp', quality=72, method=6)
Image.fromarray((np.clip(bump, 0, 1) * 255).astype(np.uint8)).save(T + 'bumps.webp', quality=60, method=6)
Image.open(S + 'dl/cl4.png').resize((3072, 1536), Image.LANCZOS).save(T + 'clouds.webp', quality=36, method=6)
for f in sorted(os.listdir(T)): print(f, os.path.getsize(T + f))
