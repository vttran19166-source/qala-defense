"""Builds <key>_act.webp (second stance, wind-up, strike) from three Art Lab pictures, lined up with the first picture.

    python3 tools/art/make-act.py blaze_lb p2.png p3.png p4.png [--scale 1.0] [--dx 0]

The Art Lab sends the first picture to the model at up to 768 px and asks for the same size and framing, so each pose
is scaled by (frame width / pose width). Each pose is then placed so its feet stand on the same line as the first
picture (82% of the height) and its body stands at the same x. --scale and --dx correct a pose that came back bigger,
smaller or shifted. Writes public/assets/units/<id>/<key>_act.webp and /tmp/act-check/<key>.png (all four poses side by side
on grey) to check by eye. Dev helper only: needs Python with Pillow, NumPy and SciPy.
"""
import argparse, os
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'units')


def cut_white(im: Image.Image) -> Image.Image:
    """Transparent background: near-white pixels connected to the border become clear; white inside the figure stays."""
    im = im.convert('RGBA'); a = np.asarray(im).astype(np.int16)
    if a[..., 3].min() < 250:        # already transparent
        return im
    rgb = a[..., :3]; white = (rgb.min(axis=2) > 232) & (rgb.max(axis=2) - rgb.min(axis=2) < 18)
    lab, _ = ndimage.label(white)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge))
    bg = ndimage.binary_dilation(bg, iterations=1) & (rgb.min(axis=2) > 200)   # eat the light fringe
    out = a.copy(); out[..., 3] = np.where(bg, 0, 255)
    # drop loose specks: keep only parts with at least 0.3% of the figure's pixels
    lab2, n = ndimage.label(out[..., 3] > 0)
    if n > 1:
        sz = ndimage.sum(out[..., 3] > 0, lab2, range(1, n + 1)); keep = sz >= 0.003 * sz.sum()
        out[..., 3] = np.where(np.isin(lab2, np.nonzero(keep)[0] + 1), out[..., 3], 0)
    return Image.fromarray(out.astype(np.uint8))


def feet_and_body(al: np.ndarray):
    """lowest opaque row and the body's centre x (middle of the widest run through 35-78% of the figure's height)"""
    m = al > 100; ys, xs = np.nonzero(m)
    top, bot = ys.min(), ys.max(); h = bot - top; cs = []
    for y in range(int(top + 0.35 * h), int(top + 0.78 * h)):
        row = m[y]
        if not row.any(): continue
        d = np.diff(np.concatenate([[0], row.astype(int), [0]])); st = np.nonzero(d == 1)[0]; en = np.nonzero(d == -1)[0]
        k = np.argmax(en - st); cs.append((st[k] + en[k] - 1) / 2)
    return bot, float(np.median(cs))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('key'); ap.add_argument('poses', nargs=3)
    ap.add_argument('--scale', type=float, nargs='*', default=[1.0], help='one value, or one per pose')
    ap.add_argument('--dx', type=float, nargs='*', default=[0.0], help='px at frame size, one value or one per pose')
    o = ap.parse_args()
    unit = o.key.replace('_lb', '').replace('_tf', '')
    base = Image.open(os.path.join(ROOT, unit, o.key + '.webp')).convert('RGBA'); W, H = base.size
    feet0, body0 = feet_and_body(np.asarray(base)[..., 3])
    strip = Image.new('RGBA', (3 * W, H), (0, 0, 0, 0)); frames = [base]
    for i, f in enumerate(o.poses):
        im = cut_white(Image.open(f))
        sc = (W / im.width) * (o.scale[i] if len(o.scale) == 3 else o.scale[0])
        im = im.resize((round(im.width * sc), round(im.height * sc)), Image.LANCZOS)
        feet, body = feet_and_body(np.asarray(im)[..., 3])
        dx = o.dx[i] if len(o.dx) == 3 else o.dx[0]
        fr = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        fr.paste(im, (round(body0 - body + dx), round(feet0 - feet)), im)
        clip = np.asarray(fr)[..., 3]
        if clip[0].any() or clip[:, 0].any() or clip[:, -1].any():
            print(f'pose {i + 2}: the figure touches the frame edge; try --scale 0.9')
        strip.paste(fr, (i * W, 0)); frames.append(fr)
    out = os.path.join(ROOT, unit, o.key + '_act.webp')
    strip.save(out, 'WEBP', quality=90, method=6)
    os.makedirs('/tmp/act-check', exist_ok=True)
    sheet = Image.new('RGBA', (4 * W, H), (190, 200, 185, 255))
    for i, fr in enumerate(frames): sheet.alpha_composite(fr, (i * W, 0))
    sheet.convert('RGB').save(f'/tmp/act-check/{o.key}.png')
    print('wrote', out, 'and /tmp/act-check/' + o.key + '.png')


if __name__ == '__main__':
    main()
