# Makes assets/*.webp (128 px tile pictures) from Gravsling's planet sprites.
import os
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(os.path.dirname(R), 'gravsling', 'assets')
KINDS = ['earth', 'mars', 'jupiter', 'saturn', 'sun', 'moon', 'neptune', 'venus', 'io', 'europa', 'uranus', 'pluto', 'blackhole', 'titan',
         'mercury', 'ganymede', 'star_blue', 'callisto', 'triton', 'enceladus', 'ceres', 'kepler16b', 'charon', 'vesta']
for k in KINDS:
    im = Image.open(os.path.join(SRC, k + '.webp')).convert('RGBA')
    bb = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox() or (0, 0) + im.size
    im = im.crop(bb); s = max(im.size); sq = Image.new('RGBA', (s, s)); sq.paste(im, ((s - im.width) // 2, (s - im.height) // 2))
    sq.resize((128, 128), Image.LANCZOS).save(os.path.join(R, 'assets', k + '.webp'), 'WEBP', quality=78, method=6)
print(len(KINDS), 'assets', sum(os.path.getsize(os.path.join(R, 'assets', f)) for f in os.listdir(os.path.join(R, 'assets'))))
