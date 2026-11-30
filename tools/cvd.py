# python3 tools/cvd.py in.png out.png: puts the picture beside how it looks with deuteranopia and protanopia
# (Machado et al. 2009 matrices, severity 1.0, applied in linear RGB)
import sys
import numpy as np
from PIL import Image, ImageDraw
M = {'deuteranopia': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
     'protanopia': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]]}
im = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float64) / 255
lin = np.where(im <= 0.04045, im / 12.92, ((im + 0.055) / 1.055) ** 2.4)
outs = [Image.open(sys.argv[1]).convert('RGB')]
for name, m in M.items():
    s = np.clip(lin @ np.array(m).T, 0, 1)
    srgb = np.where(s <= 0.0031308, s * 12.92, 1.055 * s ** (1 / 2.4) - 0.055)
    o = Image.fromarray((srgb * 255).round().astype(np.uint8)); ImageDraw.Draw(o).text((10, 10), name, fill=(255, 255, 255)); outs.append(o)
W, H = outs[0].size
sheet = Image.new('RGB', (W * 3, H))
for i, o in enumerate(outs): sheet.paste(o, (i * W, 0))
sheet.save(sys.argv[2])
