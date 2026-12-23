"""The flying falcon of the Falconer's Sky Hunt: cut out of the Art Lab picture of his Limit Break (nothing is drawn). Both birds of the
picture, heads to the right, side by side. python3 tools/art/falcon-fly.py -> public/assets/fx/falcon_fly.webp"""
import os
import cv2, numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/')
a = np.array(Image.open(R + 'units/falcon/falcon_lb.webp').convert('RGBA'))
n, lab, st, _ = cv2.connectedComponentsWithStats((a[..., 3] > 60).astype('uint8'), connectivity=8)
birds = sorted((i for i in range(1, n) if 3000 < st[i][4] < 12000), key=lambda i: st[i][0]); assert len(birds) == 2
S, out = 144, Image.new('RGBA', (288, 144))
for k, i in enumerate(birds):
    m = cv2.erode((lab == i).astype('uint8') * 255, np.ones((3, 3), 'uint8')); m = cv2.GaussianBlur(m, (3, 3), 0)   # without the speckled rim
    b = a.copy(); b[..., 3] = np.minimum(b[..., 3], m); x, y, w, h = st[i][:4]; im = Image.fromarray(b).crop((x, y, x + w, y + h))
    if k: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    out.alpha_composite(im, (k * S + (S - w) // 2, (S - h) // 2))
out.save(R + 'fx/falcon_fly.webp', quality=92, method=6)
