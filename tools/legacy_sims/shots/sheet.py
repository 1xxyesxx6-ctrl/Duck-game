# usage: python3 sheet.py OUT.png H img1 img2 ...   (each scaled to height H, side by side, 10 px apart)
import sys
from PIL import Image
out, h, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [Image.open(f).convert('RGB') for f in files]
ims = [im.resize((max(1, round(im.width * h / im.height)), h)) for im in ims]
sheet = Image.new('RGB', (sum(i.width for i in ims) + 10 * (len(ims) - 1), h), (255, 255, 255))
x = 0
for im in ims:
    sheet.paste(im, (x, 0)); x += im.width + 10
sheet.save(out)
print(out, sheet.size)
