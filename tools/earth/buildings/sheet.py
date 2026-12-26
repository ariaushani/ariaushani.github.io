# python3 sheet.py out.jpg cols width a.jpg b.jpg …
import sys; from PIL import Image
out, cols, w, *fs = sys.argv[1:]; cols, w = int(cols), int(w); ims = [Image.open(f).convert('RGB') for f in fs]; ims = [i.resize((w, i.height * w // i.width), 1) for i in ims]; h = max(i.height for i in ims)
S = Image.new('RGB', (cols * w, (len(ims) + cols - 1) // cols * h))
for n, i in enumerate(ims): S.paste(i, (n % cols * w, n // cols * h))
S.save(out, quality=88)
