# A look at a book: frames lit by a sun from the upper right, on grey.
import sys, numpy as np
from PIL import Image
f = np.load(sys.argv[1]); heat_k = float(sys.argv[3]) if len(sys.argv) > 3 else 1
print(f.shape, [(round(float(f[:, i].min()), 3), round(float(f[:, i].max()), 3), round(float(f[:, i].mean()), 3)) for i in range(6)])
a, R, L, T, B, E = (f[:, i] for i in range(6))
lit = (R * .55 + T * .75) * np.array([1, .95, .86]).reshape(3, 1, 1, 1) * 1.0 + (T * .30 + B * .12 + L * .2 + R * .2) * np.array([.5, .6, .75]).reshape(3, 1, 1, 1) * .9
alb = .5 if heat_k == 0 else .22
e = np.clip(E, 0, 9) * heat_k; fire = np.stack([1 - np.exp(-e * 3.2), 1 - np.exp(-e * 1.15), 1 - np.exp(-e * .33)]) * 1.6
al = np.clip(a * 1.0, 0, 1); img = .45 * (1 - al) + lit * alb * al * 1.4 + fire
img = (np.clip(img, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
n = img.shape[1]; w = 9; h = -(-n // w); s = img.shape[2]; out = np.zeros((h * s, w * s, 3), np.uint8)
for i in range(n): out[i // w * s:(i // w + 1) * s, i % w * s:(i % w + 1) * s] = img[:, i].transpose(1, 2, 0)
Image.fromarray(out).save(sys.argv[2])
