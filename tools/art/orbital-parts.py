"""Orbital Lockdown: takes the Aegis Orbital Array's own picture (sat_lb.webp) apart for the big scene in src/render/lockdown.js.
public/assets/fx/lock_aegis.webp, 1280x1024: the tower without crystals at (0,0)-(1024,1024), its 4 crystals in 256 px cells at x 1024.   python3 tools/art/orbital-parts.py"""
from PIL import Image, ImageFilter
import numpy as np
from scipy import ndimage as N
a = np.array(Image.open('public/assets/units/sat/sat_lb.webp').convert('RGBA')).astype('float32')
w = (a[..., :3].min(-1) > 236) & (a[..., 3] > 0); l, n = N.label(w)   # white background left between the dishes
yy, xx = np.mgrid[:512, :512]
gap = np.zeros((512, 512), bool)
for i in range(1, n + 1):
    m = l == i
    if m.sum() > 25 and 60 < yy[m].mean() < 140 and 235 < xx[m].mean() < 273: gap |= m
a[..., 3][N.binary_dilation(gap)] = 0
l, n = N.label(a[..., 3] > 90); size = N.sum(a[..., 3] > 90, l, range(1, n + 1)); main = 1 + int(np.argmax(size))
def up(mask, box=None):
    p = a.copy(); p[..., 3] *= N.gaussian_filter(N.binary_dilation(mask, iterations=2).astype('float32'), .6)
    al = p[..., 3:] / 255; p[..., :3] *= al; im = np.stack([np.array(Image.fromarray(p[..., k]).resize((1024, 1024), Image.LANCZOS)) for k in range(4)], -1)
    s = np.stack([N.gaussian_filter(im[..., k], .9) for k in range(4)], -1); im = im + (im - s) * .8   # enlarge, then sharpen
    e = np.clip((N.gaussian_filter(im[..., 3], 1.8) - 150) / 70, 0, 1)   # a smooth outline instead of the ragged cut
    rgb = im[..., :3] / np.maximum(im[..., 3:] / 255, .02); return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), e * 255]).astype('uint8'))
cr = [i + 1 for i in range(n) if 300 < size[i] < 6000 and a[l == i + 1][:, 2].mean() > a[l == i + 1][:, 0].mean() + 60 and abs(xx[l == i + 1].mean() - 256) > 85]
print('crystals', len(cr), [int(size[i - 1]) for i in cr]); assert len(cr) == 4
hull = np.ones((512, 512), bool)
for i in cr: hull &= ~N.binary_dilation(l == i, iterations=4)
out = Image.new('RGBA', (1280, 1024)); out.paste(up(hull & (a[..., 3] > 20)), (0, 0))
for k, i in enumerate(sorted(cr, key=lambda i: (yy[l == i].mean() > 200, xx[l == i].mean()))):
    q = up(l == i); b = q.getbbox(); c = q.crop(b); out.paste(c, (1024 + (256 - c.width) // 2, k * 256 + (256 - c.height) // 2))
out.save('public/assets/fx/lock_aegis.webp', quality=92, method=6); print(up(hull & (a[..., 3] > 20)).getbbox())
o = Image.new('RGB', out.size, '#0c1030'); o.paste(out, (0, 0), out); o.save('/tmp/orb/parts.png')
