# Spread the colours of the land out over the sea in the day and winter pictures, so that no blue bleeds into a shore when they are read softly.
import numpy as np
from PIL import Image
from scipy import ndimage as nd
S = '/tmp/claude-0/s/666865733579/scratchpad/earth'; O = S + '/planet/look/'
coast = np.fromfile(O + 'coast.bin', np.uint8).reshape(4096, 8192)
for a, b in (('bm07', 'day'), ('bm01', 'winter')):
    im = np.asarray(Image.open(f'{S}/raw/{a}.jpg').convert('RGB')).astype(np.float32); h, w = im.shape[:2]
    c = np.asarray(Image.fromarray(coast).resize((w, h), Image.BOX)); blue = (im[..., 2] > im[..., 0] * 1.25 + 6) & (im.sum(2) < 170)
    ok = nd.binary_erosion((c > 150) & ~blue, iterations=1); i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); out = im[i[0], i[1]]; soft = nd.gaussian_filter(out, (2, 2, 0)); out = np.where(ok[..., None], out, soft)
    Image.fromarray(out.astype(np.uint8)).save(O + b + '.jpg', quality=88)
