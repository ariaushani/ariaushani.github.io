# Step 5: the rasters as the game loads them, into play/earth/data. Two pixels a byte for coast and lakes; heights as roots, each told by its neighbours; regions by the row above.
import gzip, os, numpy as np
from scipy import ndimage as nd
W0 = os.path.dirname(os.path.abspath(__file__)); O = W0 + '/out/'; D = '/home/user/ariaushani.github.io/play/earth/data/'; os.makedirs(D, exist_ok=True)
def put(name, b):
    with open(D + name, 'wb') as f: f.write(gzip.compress(b, 9, mtime=0))
    print(name, os.path.getsize(D + name))
def split(a): a = a.astype(np.uint16); return (a & 255).astype(np.uint8).tobytes() + (a >> 8).astype(np.uint8).tobytes()
def nibbles(a): q = np.rint(a / 17.).astype(np.uint8); return (q[:, ::2] * 16 + q[:, 1::2]).tobytes()
put('coast.gz', nibbles(np.load(O + 'coast.npy')))
l = np.load(O + 'lakes.npy').astype(np.float32); put('lakes.gz', nibbles(l.reshape(2048, 2, 4096, 2).mean((1, 3))))
h = np.load(O + 'height.npy').astype(np.float32); sea = nd.gaussian_filter(np.minimum(h, 0), 1.2, mode=('nearest', 'wrap')); near = np.exp(h.clip(-400, 0) / 60); sea = h * near + sea * (1 - near)
q = np.where(h > 0, np.maximum(1, np.rint(np.sqrt(np.maximum(h, 0)) * 4)), np.minimum(-1, -np.rint(np.sqrt(np.maximum(-sea, 0)) * .5))).astype(np.int32)
a = np.zeros_like(q); a[:, 1:] = q[:, :-1]; b = np.zeros_like(q); b[1:] = q[:-1]; m = q - ((a + b) >> 1); put('height.gz', split((m << 1) ^ (m >> 31)))
r = np.load(O + 'region.npy'); p = r.copy(); put('region.gz', split(p))
