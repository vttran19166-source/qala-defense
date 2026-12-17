"""Cut-out poses: make a character's <id>_act.webp strip (second idle stance, wind-up, strike) from its one picture,
without redrawing it. The weapon (and whatever moves with it) is cut out of the picture, the spot it covered is
filled where the body continues behind it, and the cut-out piece is turned/moved per pose. Hands can be kept on
top so the weapon stays in them. The body itself never moves or tilts (art rule), and nothing is added or removed
between frames; only a swing trail is drawn on the strike.

Dev helper (Python, Pillow + OpenCV + NumPy), not a game dependency. Configs: tools/art/cutout_configs.py.
  python3 tools/art/cutout-poses.py keeper_lb [more keys]       -> public/assets/units/<dir>/<key>_act.webp
  python3 tools/art/cutout-poses.py keeper_lb --preview out.png  -> only a preview sheet (nothing written)
"""
import sys, os, math
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from cutout_configs import CONFIGS

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'units')


def path_of(key, act=False):
    d = key.replace('_lb', '').replace('_tf', '')
    return os.path.join(ROOT, d, key + ('_act' if act else '') + '.webp')


def poly_mask(shape, polys):
    m = np.zeros(shape[:2], np.uint8)
    for p in polys or []:
        cv2.fillPoly(m, [np.array(p, np.int32)], 255)
    return m > 0


def over(dst, src):
    """premultiplied-free 'over' for float RGBA 0..1"""
    sa = src[..., 3:4]; da = dst[..., 3:4]
    oa = sa + da * (1 - sa)
    rgb = np.where(oa > 1e-6, (src[..., :3] * sa + dst[..., :3] * da * (1 - sa)) / np.maximum(oa, 1e-6), 0)
    return np.concatenate([rgb, oa], -1)


def warp(layer, ang, pivot, dx=0, dy=0, scale=1.0):
    """turn a float RGBA layer by ang degrees (counter-clockwise on screen) around pivot, then move it"""
    h, w = layer.shape[:2]
    M = cv2.getRotationMatrix2D(pivot, ang, scale); M[0, 2] += dx; M[1, 2] += dy
    pm = layer.copy(); pm[..., :3] *= pm[..., 3:4]      # premultiply so the edges stay clean
    out = cv2.warpAffine(pm, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    out = np.clip(out, 0, 1)
    a = out[..., 3:4]
    out[..., :3] = np.where(a > 1e-4, out[..., :3] / np.maximum(a, 1e-4), 0)
    return out


def body_field(shape, ctrl, anchors):
    """smooth displacement field that moves the whole figure: ctrl = [(x, y, dx, dy)] control points (feet, hips,
    chest, head, hands...), anchors = points that stay put (ground props, the picture's border). Returns the remap
    grids (output pixel -> where to read in the picture) and a function giving the move of any point."""
    from scipy.interpolate import RBFInterpolator
    h, w = shape[:2]
    pts = [(x, y, dx, dy) for x, y, dx, dy in ctrl] + [(x, y, 0, 0) for x, y in anchors]
    for x in (0, w * 0.5, w - 1):
        for y in (0, h * 0.5, h - 1):
            if not (x == w * 0.5 and y == h * 0.5): pts.append((x, y, 0, 0))
    P = np.array(pts, np.float64)
    src, d = P[:, :2], P[:, 2:]
    fwd = RBFInterpolator(src, d, kernel='thin_plate_spline', smoothing=1.0)
    inv = RBFInterpolator(src + d, -d, kernel='thin_plate_spline', smoothing=1.0)   # read-back, for remap
    step = 4
    gy, gx = np.mgrid[0:h + step:step, 0:w + step:step].astype(np.float64)
    G = inv(np.stack([gx.ravel(), gy.ravel()], 1)).reshape(gx.shape + (2,))
    big = cv2.resize(G.astype(np.float32), (w + step, h + step), interpolation=cv2.INTER_CUBIC)[:h, :w]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    return (xx + big[..., 0], yy + big[..., 1]), (lambda x, y: tuple(fwd(np.array([[x, y]], np.float64))[0]))


def remap(layer, maps):
    pm = layer.copy(); pm[..., :3] *= pm[..., 3:4]
    out = cv2.remap(pm, maps[0], maps[1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    out = np.clip(out, 0, 1); a = out[..., 3:4]
    out[..., :3] = np.where(a > 1e-4, out[..., :3] / np.maximum(a, 1e-4), 0)
    return out


def trail(shape, pivot, r0, r1, a0, a1, col, alpha=0.55):
    """swing trail: a ring sector around the pivot from screen angle a0 to a1 (degrees, counter-clockwise from
    'pointing right'), fading toward a0 (where the swing came from)"""
    h, w = shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    vx, vy = xx - pivot[0], pivot[1] - yy
    r = np.hypot(vx, vy); ang = np.degrees(np.arctan2(vy, vx))
    lo, hi = min(a0, a1), max(a0, a1)
    ang = np.where(ang < lo - 180, ang + 360, ang); ang = np.where(ang > hi + 180, ang - 360, ang)
    inside = (r >= r0) & (r <= r1) & (ang >= lo) & (ang <= hi)
    t = np.clip((ang - a0) / (a1 - a0 if a1 != a0 else 1), 0, 1)          # 0 at the start, 1 at the weapon
    edge = np.clip(np.minimum(r - r0, r1 - r) / 6, 0, 1)                  # soft inner/outer edge
    a = np.where(inside, alpha * t ** 1.6 * edge, 0)
    L = np.zeros((h, w, 4), np.float32); L[..., :3] = np.array(col, np.float32) / 255; L[..., 3] = a
    return L


def build(key):
    C = CONFIGS[key]
    im = Image.open(path_of(key)).convert('RGBA')
    base = np.asarray(im).astype(np.float32) / 255
    A = base[..., 3] > 0.02
    piece_m = A & poly_mask(base.shape, C['piece']) & ~poly_mask(base.shape, C.get('keep'))
    if C.get('piece_rule'):   # only the pixels of the weapon's own colours inside the band (body colours stay)
        rgb8 = base[..., :3] * 255
        sel = C['piece_rule'](rgb8[..., 0], rgb8[..., 1], rgb8[..., 2])
        sel = cv2.morphologyEx(sel.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)) > 0
        piece_m &= sel
    keep_m = A & poly_mask(base.shape, C.get('keep'))
    fill_m = piece_m & poly_mask(base.shape, C.get('fill'))
    if C.get('fill_grow'):   # the weapon's outline left on the body is painted over too
        g = C['fill_grow']
        grown = cv2.dilate(piece_m.astype(np.uint8), np.ones((2 * g + 1, 2 * g + 1), np.uint8)) > 0
        fill_m = grown & A & poly_mask(base.shape, C.get('fill')) & ~poly_mask(base.shape, C.get('keep'))
        piece_m = piece_m | (fill_m & ~piece_m & False)
    # the picture without the piece; where the body goes on behind it, fill it in from around
    rest = base.copy(); rest[piece_m] = 0
    if fill_m.any() and not C.get('fill_mode'):
        rest[fill_m] = 0
    if fill_m.any() and C.get('fill_mode') == 'nearest':
        # flat cartoon colours: every hidden pixel takes the colour of the nearest visible body pixel, so colour
        # areas stay flat with crisp edges (no blur). Only inside the body's outline (closed silhouette).
        body = A & ~piece_m & ~fill_m
        k = C.get('close', 31)
        hull = cv2.morphologyEx(body.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))) > 0
        fill_m = fill_m & hull
        src = (~body).astype(np.uint8)
        _, lab = cv2.distanceTransformWithLabels(src, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        ys, xs = np.nonzero(body)
        lut = np.zeros((lab.max() + 1, 2), np.int64)
        lut[lab[ys, xs]] = np.stack([ys, xs], 1)
        fy, fx = np.nonzero(fill_m)
        sy, sx = lut[lab[fy, fx]].T
        rest[fy, fx, :3] = base[sy, sx, :3]; rest[fy, fx, 3] = 1
        sm = cv2.medianBlur((np.clip(rest[..., :3], 0, 1) * 255).astype(np.uint8), 5).astype(np.float32) / 255
        rest[fy, fx, :3] = sm[fy, fx]
    if fill_m.any() and C.get('fill_mode') == 'extend':
        # the body goes on behind the piece: each column of the hidden part takes the colour of the body just below
        # (or above / beside, per 'from'), and the new edge toward empty space gets the picture's dark outline
        known = A & ~piece_m
        H, W = known.shape; dirn = C.get('from', 'below')
        for x in range(W):
            ys = np.nonzero(fill_m[:, x])[0]
            if not len(ys): continue
            if dirn == 'below':
                below = np.nonzero(known[ys.max() + 1:, x])[0]
                if not len(below): continue
                src_y = min(H - 1, ys.max() + 1 + below[0] + C.get('skip', 3))
            else:
                above = np.nonzero(known[:ys.min(), x])[0]
                if not len(above): continue
                src_y = max(0, above[-1] - C.get('skip', 3))
            rest[ys, x, :3] = base[src_y, x, :3]; rest[ys, x, 3] = 1
        nb = cv2.dilate((~(A & ~piece_m) & ~fill_m).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        edge = fill_m & nb
        rest[edge, :3] = np.array(C.get('outline', (34, 26, 30)), np.float32) / 255; rest[edge, 3] = 1
    elif fill_m.any() and C.get('fill_mode') == 'outline':
        # nothing invented: where the piece covered the body's edge, the body just gets the picture's dark outline back
        body = A & ~piece_m
        nb = cv2.dilate((piece_m).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        edge = body & nb & fill_m
        edge = edge & (cv2.erode(body.astype(np.uint8), np.ones((5, 5), np.uint8)) == 0)
        rest[edge, :3] = np.array(C.get('outline', (34, 26, 30)), np.float32) / 255; rest[edge, 3] = 1
    elif fill_m.any():
        u8 = (np.clip(base, 0, 1) * 255).astype(np.uint8)
        bgr = cv2.cvtColor(u8[..., :3], cv2.COLOR_RGB2BGR)
        holes = (piece_m & ~fill_m) | ~A                                  # don't sample from the piece or empty space
        known = ~(piece_m | fill_m) & A
        # inpaint wants every pixel outside the mask to be a real colour: push body colours outward first
        src = bgr.copy(); src[~known] = 0
        filled = cv2.inpaint(src, (~known).astype(np.uint8) * 255, C.get('inpaint_r', 5), cv2.INPAINT_TELEA)
        rgb = cv2.cvtColor(filled, cv2.COLOR_BGR2RGB).astype(np.float32) / 255
        rest[fill_m, :3] = rgb[fill_m]; rest[fill_m, 3] = 1
    # ground props (swords stuck in the ground, crystals): a still layer under the moving figure
    props_m = A & poly_mask(base.shape, C.get('props')) & ~piece_m
    props = np.zeros_like(base); props[props_m] = base[props_m]; rest[props_m] = 0
    piece = np.zeros_like(base); piece[piece_m] = base[piece_m]
    keep = np.zeros_like(base); keep[keep_m] = base[keep_m]
    frames = []
    for P in C['poses']:
        pv = tuple(P.get('pivot', C['pivot'])); hdx = hdy = 0
        ctrl = list(P.get('body', []))
        if C.get('follow'):
            # the weapon swings on its own (around pivot); the joints where the body holds it (elbows) go along,
            # so the arms stretch with the swing instead of coming apart
            M = cv2.getRotationMatrix2D(pv, P.get('ang', 0), 1.0)
            for fx, fy in C['follow']:
                nx = M[0, 0] * fx + M[0, 1] * fy + M[0, 2] + P.get('dx', 0); ny = M[1, 0] * fx + M[1, 1] * fy + M[1, 2] + P.get('dy', 0)
                ctrl.append((fx, fy, nx - fx, ny - fy))
        if ctrl:
            maps, move = body_field(base.shape, ctrl, C.get('anchors', []))
            if not C.get('follow'): hdx, hdy = move(*pv)            # the hands' move: the weapon goes along
            out = remap(rest, maps); keep_l = remap(keep, maps)
        else:
            out = rest.copy(); keep_l = keep
        moved = warp(piece, P.get('ang', 0), pv, P.get('dx', 0) + hdx, P.get('dy', 0) + hdy)
        if props_m.any(): out = over(props, out)
        for T in P.get('trails', []):
            tp = T.get('pivot', C['pivot']); tp = (tp[0] + hdx, tp[1] + hdy)
            out = over(out, trail(base.shape, tp, T['r0'], T['r1'], T['a0'], T['a1'], T['col'], T.get('alpha', 0.55)))
        if P.get('behind'):   # the piece goes behind the body in this pose (e.g. a sword swung back over the head)
            out = over(moved, out)
        else:
            out = over(out, moved)
        if keep_m.any():
            out = over(out, keep_l)
        frames.append(out)
    return base, frames, dict(piece=piece_m, keep=keep_m, fill=fill_m)


def to_img(f):
    return Image.fromarray((np.clip(f, 0, 1) * 255).round().astype(np.uint8), 'RGBA')


def preview(items, outp, masks=False):
    W = 512; S = 256
    rows = []
    for key, base, frames, M in items:
        row = Image.new('RGBA', (S * 4 + 120 * 4, S), (232, 222, 196, 255))
        for k, f in enumerate([base] + frames):
            t = to_img(f).resize((S, S), Image.LANCZOS)
            row.alpha_composite(t, (k * S, 0))
            small = to_img(f).resize((110, 110), Image.LANCZOS)          # about the size on a phone
            row.alpha_composite(small, (S * 4 + k * 120, (S - 110) // 2))
        rows.append(row)
        if masks:
            mrow = Image.new('RGBA', (S * 4 + 480, S), (255, 255, 255, 255))
            vis = np.zeros((W, W, 4), np.uint8); vis[..., 3] = 255
            vis[..., 0] = M['piece'] * 255; vis[..., 1] = M['keep'] * 255; vis[..., 2] = M['fill'] * 255
            b = to_img(base)
            mm = Image.blend(Image.new('RGBA', b.size, (255, 255, 255, 255)).convert('RGBA'), b.convert('RGBA'), 0.5)
            mm = Image.alpha_composite(mm, Image.fromarray(vis).convert('RGBA').point(lambda v: v) if False else mm)
            ov = Image.fromarray(vis, 'RGBA'); ov.putalpha(Image.fromarray(((M['piece'] | M['keep'] | M['fill']) * 150).astype(np.uint8)))
            mrow.alpha_composite(b.resize((S, S)), (0, 0)); mrow.alpha_composite(ov.resize((S, S)), (0, 0))
            rows.append(mrow)
    sheet = Image.new('RGBA', (rows[0].width, sum(r.height for r in rows)), (255, 255, 255, 255))
    y = 0
    for r in rows:
        sheet.alpha_composite(r, (0, y)); y += r.height
    sheet.save(outp)


if __name__ == '__main__':
    args = sys.argv[1:]
    pv = None
    if '--preview' in args:
        i = args.index('--preview'); pv = args[i + 1]; del args[i:i + 2]
    masks = '--masks' in args
    args = [a for a in args if a != '--masks']
    items = []
    for key in args:
        base, frames, M = build(key)
        items.append((key, base, frames, M))
        if not pv:
            strip = Image.new('RGBA', (base.shape[1] * 3, base.shape[0]), (0, 0, 0, 0))
            for k, f in enumerate(frames):
                strip.paste(to_img(f), (k * base.shape[1], 0))
            strip.save(path_of(key, True), 'WEBP', quality=92, method=6)
            print('wrote', path_of(key, True))
    if pv:
        preview(items, pv, masks)
        print('preview', pv)
