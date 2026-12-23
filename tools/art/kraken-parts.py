"""Ink Kraken: cuts his picture (ink3_lb.webp) into a body and his 8 tentacles, so the game can let them grow one by one
(src/render/kraken.js). Writes public/assets/units/ink3/ink3_lb_parts.webp: 11 cells of 512 px, all on the same spot as in the picture:
0 body with fists (sits in ink), 1-8 the tentacles in the order they grow, 9 the ink puddle, 10 its front (over him).   python3 tools/art/kraken-parts.py"""
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np
D = 'public/assets/units/ink3/'; S = 4; M = lambda pts: [(512 - x, y) for x, y in pts]
src = Image.open(D + 'ink3_lb.webp').convert('RGBA')
def clean(im):   # white background left between the legs
    a = np.array(im); w = (a[..., :3].min(-1) > 215) & (a[..., 3] > 0); w[:int(a.shape[0] * .69)] = False
    g = np.array(Image.fromarray((w * 255).astype('uint8')).filter(ImageFilter.MaxFilter(3))) > 0
    a[..., 3] = np.where(w, 0, np.where(g & (a[..., :3].min(-1) > 110), a[..., 3] // 3, a[..., 3])); return Image.fromarray(a)
src = clean(src)
def mask(pts):
    m = Image.new('L', (512 * S, 512 * S)); ImageDraw.Draw(m).polygon([(x * S, y * S) for x, y in pts], fill=255); return m.resize((512, 512), Image.LANCZOS)
def cut(m): o = src.copy(); o.putalpha(ImageChops.multiply(src.getchannel('A'), m)); return o
LEG = [(119, 350), (123, 339), (132, 330.5), (144, 326.5), (157, 326.5), (167, 330), (174, 337), (179.5, 348), (183, 360), (187, 371), (193, 379), (199, 380), (205, 368), (210, 350), (214, 334), (221, 321), (240, 321), (248, 345), (248, 395), (215, 425), (155, 425), (149, 405), (152, 395), (148, 385), (148, 372), (147, 362), (146, 353), (140, 349), (133, 351), (128, 359), (121, 359)]
ARM = [(50, 140), (142, 140), (142, 200), (112, 216), (121, 232), (133, 239), (142, 249), (148, 261), (150, 270), (158, 275), (166, 284), (150, 302), (100, 312), (50, 290)]
BACK = [(138, 58), (208, 58), (206, 150), (197, 158.5), (188, 162.5), (176, 164), (166, 167), (158, 174), (146, 172)]
LOW = [(75, 300), (150, 300), (203, 304), (205, 312), (206, 324), (211, 334), (215, 345), (215, 385), (150, 402), (75, 402)]
legs, arms, backs = [mask(LEG), mask(M(LEG))], [mask(ARM), mask(M(ARM))], [mask(BACK), mask(M(BACK))]
notleg = [ImageChops.invert(m) for m in legs]
lows = [ImageChops.multiply(mask(LOW), notleg[0]), ImageChops.multiply(mask(M(LOW)), notleg[1])]
grow = lambda m: m.filter(ImageFilter.MaxFilter(9))   # the ones behind him reach a little under his body: no gap when they sway
tent = [cut(m) for m in legs + arms + [grow(m) for m in backs] + [ImageChops.multiply(grow(m), n) for m, n in zip(lows, notleg)]]
HIP = mask([(206, 300), (306, 300), (306, 342), (286, 342), (286, 372), (226, 372), (226, 342), (206, 342)])
less = lambda m: Image.composite(m.filter(ImageFilter.MinFilter(9)), m.filter(ImageFilter.MaxFilter(5)), HIP)   # his hips stay whole under the two legs in front
rest = Image.new('L', (512, 512), 255)
for m in [less(m) for m in legs] + arms + backs + [m.filter(ImageFilter.MaxFilter(3)) for m in lows]: rest = ImageChops.multiply(rest, ImageChops.invert(m))
body = cut(rest)
from scipy import ndimage as N
def one(im):   # only the big connected pieces: no crumbs along the cuts
    a = np.array(im); l, n = N.label(a[..., 3] > 70); z = N.sum(a[..., 3] > 70, l, range(1, n + 1)); ok = 1 + np.flatnonzero(z > max(300, z.max() * .12)); a[..., 3][~N.binary_dilation(np.isin(l, ok), iterations=1)] = 0; return Image.fromarray(a)
body = one(body); tent = [one(m) for m in tent]
def paint(im, f):
    o = im.resize((512 * S, 512 * S), Image.LANCZOS); f(ImageDraw.Draw(o)); return o.resize((512, 512), Image.LANCZOS)
INK = (8, 14, 34, 255); NAVY = (30, 38, 84, 255); DARK = (22, 26, 62, 255); BLUE = (46, 74, 122, 255); CY = (82, 184, 214, 255)
def fists(d):
    for f in (lambda x: x, lambda x: 512 - x):
        def el(x, y, r, q, c): X = f(x) * S; d.ellipse([X - r * S, (y - q) * S, X + r * S, (y + q) * S], fill=c)
        def ln(p, c, w): d.line([(f(x) * S, y * S) for x, y in p], fill=c, width=int(w * S), joint='curve')
        el(136, 263, 30, 28, INK); el(136, 263, 26.5, 24.5, DARK); el(134, 259, 23, 19, NAVY); el(130, 252, 13, 8, BLUE); el(125, 248, 4.5, 2.6, CY)
        for q in (0, 1, 2): ln([(116 + q * 11, 268 + q * 4), (114 + q * 11, 282 + q * 2.2)], INK, 2.6)
        ln([(148, 262), (141, 270), (143, 279)], (232, 178, 84, 255), 2)
    for f in (lambda x: x, lambda x: 512 - x):   # the sides of his hips, open where a tentacle was
        d.line([(f(x) * S, y * S) for x, y in [(202, 300), (204, 313), (209, 328), (215, 342), (222, 352)]], fill=INK, width=int(4 * S), joint='curve')
body = paint(body, fists)
def puddle(d):
    def blob(cx, cy, rx, ry, c, wob, n=72, seed=0):
        d.polygon([((cx + np.cos(a) * rx * (1 + wob * np.sin(a * 5 + seed) + wob * .6 * np.sin(a * 9 + seed * 2))) * S, (cy + np.sin(a) * ry * (1 + wob * np.sin(a * 5 + seed) + wob * .6 * np.sin(a * 9 + seed * 2))) * S) for a in np.linspace(0, 6.2832, n)], fill=c)
    blob(256, 400, 128, 25, INK, .05); blob(256, 399, 123, 21.5, DARK, .05); blob(256, 396, 104, 15, NAVY, .05, seed=1)
    for x, y, r in ((160, 392, 12), (352, 396, 14), (330, 386, 7), (186, 408, 8)): d.ellipse([(x - r) * S, (y - r * .4) * S, (x + r) * S, (y + r * .4) * S], fill=BLUE)
    for x, y, r in ((150, 389, 5), (345, 392, 6)): d.ellipse([(x - r) * S, (y - r * .4) * S, (x + r) * S, (y + r * .4) * S], fill=CY)
pud = paint(Image.new('RGBA', (512, 512)), puddle)
a = np.array(pud); yy, xx = np.mgrid[:512, :512]; u = np.clip((xx - 256) / 74, -1, 1); edge = 391 + 13 * np.sqrt(1 - u * u); a[..., 3] = np.where((np.abs(xx - 256) < 74) & (yy > edge), a[..., 3], 0)   # in front of his waist
rim = (np.abs(xx - 256) < 72) & (np.abs(yy - edge) < 1.6); a[rim] = BLUE
out = Image.new('RGBA', (512 * 11, 512))
for i, m in enumerate([body] + tent + [pud, Image.fromarray(a)]): out.paste(m, (i * 512, 0))
out.save(D + 'ink3_lb_parts.webp', quality=90, method=6)
src.save(D + 'ink3_lb.webp', quality=92, method=6)
act = Image.open(D + 'ink3_lb_act.webp').convert('RGBA')
if (np.array(act)[380:, :, :3].min(-1)[np.array(act)[380:, :, 3] > 200] > 240).sum() > 300: clean(act).save(D + 'ink3_lb_act.webp', quality=90, method=6)
