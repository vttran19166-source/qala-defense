"""Cut-out poses: make a character's <id>_act.webp strip (second idle stance, wind-up, strike) from its one picture,
without redrawing it. The weapon (and whatever moves with it) is cut out of the picture, the spot it covered is
filled where the body continues behind it, and the cut-out piece is turned/moved per pose. Hands can be kept on
top so the weapon stays in them. The body itself never moves or tilts (art rule), and nothing is added or removed
between frames; only a swing trail is drawn on the strike.

Dev helper (Python, Pillow + OpenCV + NumPy), not a game dependency. Configs: tools/art/cutout_configs.py.
  python3 tools/art/cutout-poses.py keeper_lb [more keys]       -> public/assets/units/<dir>/<key>_act.webp
  python3 tools/art/cutout-poses.py keeper_lb --preview out.png  -> only a preview sheet (nothing written)
  python3 tools/art/cutout-poses.py --motion keeper_lb            -> full motion: 10-frame strip (list it in UNIT_MOTION)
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


def prepare(key):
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
    # loose pieces that move on their own (birds flying around a rider): cut out whole, each with its own move
    extras = []
    for X in C.get('extras', []):
        xm = A & poly_mask(base.shape, [X['poly']])
        if X.get('rule'):
            rgb8 = base[..., :3] * 255
            xm &= cv2.dilate(X['rule'](rgb8[..., 0], rgb8[..., 1], rgb8[..., 2]).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        L = np.zeros_like(base); L[xm] = base[xm]; rest[xm] = 0
        if X.get('fill'):   # what the piece covered (a wing behind a thrown arrow) gets the nearest body colours
            body = (rest[..., 3] > 0.02)
            k = X.get('close', 61)
            hull = cv2.morphologyEx(body.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))) > 0
            fm = xm & hull
            _, lab = cv2.distanceTransformWithLabels((~body).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
            ys, xs = np.nonzero(body); lut = np.zeros((lab.max() + 1, 2), np.int64); lut[lab[ys, xs]] = np.stack([ys, xs], 1)
            fy, fx = np.nonzero(fm); sy, sx = lut[lab[fy, fx]].T
            rest[fy, fx] = rest[sy, sx]
        if X.get('javelin'): L = X['javelin']          # redrawn clean (see javelin()), the cut-out pixels are dropped
        extras.append((L, X['pivot'], bool(X.get('held'))))
    return dict(C=C, base=base, rest=rest, piece=piece, keep=keep, props=props, props_m=props_m, keep_m=keep_m, extras=extras,
                masks=dict(piece=piece_m, keep=keep_m, fill=fill_m))


def puff(shape, x, y, k, col=(214, 196, 160)):
    """dust kicked up at a foot on impact: a few soft ovals spreading out"""
    h, w = shape[:2]
    L = np.zeros((h, w, 4), np.float32)
    for dx, dy, r in ((-26, -4, 14), (-8, -10, 18), (14, -6, 15), (30, -2, 11)):
        cx, cy, rr = x + dx * (0.7 + 0.5 * k), y + dy * (0.6 + 0.6 * k), r * (0.7 + 0.6 * k)
        yy, xx = np.ogrid[0:h, 0:w]
        d = ((xx - cx) / rr) ** 2 + ((yy - cy) / (rr * 0.7)) ** 2
        a = np.clip(1 - d, 0, 1) ** 0.6 * 0.55 * (1.15 - k)
        L[..., 3] = np.maximum(L[..., 3], a)
    L[..., :3] = np.array(col, np.float32) / 255
    return L


def flash(shape, x, y, r, col):
    """bright burst at the weapon on impact: soft core and four short rays"""
    h, w = shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dx, dy = xx - x, yy - y; d = np.hypot(dx, dy)
    core = np.clip(1 - d / r, 0, 1) ** 1.5
    ang = np.arctan2(dy, dx)
    rays = np.clip(1 - d / (r * 2.2), 0, 1) * (np.abs(np.cos(2 * ang)) ** 18)
    a = np.clip(core * 0.9 + rays * 0.8, 0, 1)
    L = np.zeros((h, w, 4), np.float32); L[..., :3] = np.array(col, np.float32) / 255; L[..., 3] = a
    L[..., :3] = L[..., :3] * (1 - core[..., None] * 0.7) + core[..., None] * 0.7   # white-hot middle
    return L


def javelin(shape, tail, tip, scale=2):
    """a storm arrow in the picture's style: navy outline, white shaft, cyan glow, arrowhead and fletching"""
    h, w = shape[:2]; S = scale
    img = np.zeros((h * S, w * S, 4), np.float32)
    t = np.array(tail, np.float64) * S; p = np.array(tip, np.float64) * S
    d = p - t; L = np.hypot(*d); u = d / L; n = np.array([-u[1], u[0]])
    def line(a, b, col, wd, alpha=1.0):
        lay = np.zeros_like(img); cv2.line(lay, tuple(np.int32(a)), tuple(np.int32(b)), (*col, alpha), int(wd * S), cv2.LINE_AA)
        return lay
    def poly(pts, col, alpha=1.0, outline=None):
        lay = np.zeros_like(img); P = np.int32(np.round(pts))
        cv2.fillPoly(lay, [P], (*col, alpha), cv2.LINE_AA)
        if outline: cv2.polylines(lay, [P], True, (*outline, 1.0), int(2.5 * S), cv2.LINE_AA)
        return lay
    navy, white, cyan = (0.10, 0.13, 0.33), (0.96, 0.99, 1.0), (0.55, 0.88, 1.0)
    head_b = p - u * 26 * S
    layers = [line(t, p, cyan, 13, 0.35), line(t, head_b, navy, 7), line(t, head_b, white, 3.2)]
    for side in (-1, 1):   # fletching
        layers.append(poly([t + u * 6 * S, t + u * 22 * S + n * side * 3 * S, t - u * 2 * S + n * side * 11 * S], white, 1.0, navy))
    layers.append(poly([p, head_b + n * 10 * S, head_b + u * 5 * S, head_b - n * 10 * S], white, 1.0, navy))   # head
    layers.append(line(head_b + u * 4 * S, p - u * 5 * S, cyan, 2.2))
    out = np.zeros_like(img)
    for lay in layers:
        a = lay[..., 3:4]; out[..., :3] = lay[..., :3] * a + out[..., :3] * (1 - a); out[..., 3:4] = a + out[..., 3:4] * (1 - a)
    out = cv2.resize(out, (w, h), interpolation=cv2.INTER_AREA)
    out[..., :3] = np.where(out[..., 3:4] > 1e-4, out[..., :3] / np.maximum(out[..., 3:4], 1e-4), 0)
    return np.clip(out, 0, 1)


def render(R, P):
    """one frame for pose P (see cutout_configs.py)"""
    C, base, rest, piece, keep, props = R['C'], R['base'], R['rest'], R['piece'], R['keep'], R['props']
    pv = tuple(P.get('pivot', C.get('pivot', (256, 256)))); hdx = hdy = 0
    ctrl = list(P.get('body', []))
    M = cv2.getRotationMatrix2D(pv, P.get('ang', 0), 1.0)
    if C.get('follow'):
        # the weapon swings on its own (around pivot); the joints where the body holds it (elbows) go along,
        # so the arms stretch with the swing instead of coming apart
        for fx, fy in C['follow']:
            nx = M[0, 0] * fx + M[0, 1] * fy + M[0, 2] + P.get('dx', 0); ny = M[1, 0] * fx + M[1, 1] * fy + M[1, 2] + P.get('dy', 0)
            ctrl.append((fx, fy, nx - fx, ny - fy))
    move = None
    if ctrl and any(abs(c[2]) + abs(c[3]) > 0.01 for c in ctrl):
        maps, move = body_field(base.shape, ctrl, C.get('anchors', []))
        if not C.get('follow'): hdx, hdy = move(*pv)            # the hands' move: the weapon goes along
        out = remap(rest, maps); keep_l = remap(keep, maps)
    else:
        out = rest.copy(); keep_l = keep
    ox, oy = P.get('dx', 0) + hdx, P.get('dy', 0) + hdy
    moved = warp(piece, P.get('ang', 0), pv, ox, oy)
    if R['props_m'].any(): out = over(props, out)
    for T in P.get('trails', []):
        tp = T.get('pivot', C.get('pivot', (256, 256))); tp = (tp[0] + hdx, tp[1] + hdy)
        out = over(out, trail(base.shape, tp, T['r0'], T['r1'], T['a0'], T['a1'], T['col'], T.get('alpha', 0.55)))
    if P.get('puff') is not None and C.get('foot'):
        feet = C['foot'] if isinstance(C['foot'][0], (tuple, list)) else [C['foot']]
        for fx, fy in feet:
            mx, my = move(fx, fy) if move else (0, 0)
            out = over(puff(base.shape, fx + mx, fy + my, P['puff']), out)      # dust behind the feet
    if P.get('behind'):
        out = over(moved, out)
    else:
        out = over(out, moved)
    if R['keep_m'].any():
        out = over(out, keep_l)
    ex = P.get('extra', [])
    for i, (L, xpv, held) in enumerate(R['extras']):
        T = ex[i] if i < len(ex) else {}
        mx, my = move(*xpv) if (held and move) else (0, 0)          # held in a hand: goes along with the body
        if isinstance(L, tuple):                                       # a redrawn javelin: move its two ends
            Mj = cv2.getRotationMatrix2D(tuple(xpv), T.get('ang', 0), 1.0)
            ends = [(Mj[0, 0] * x + Mj[0, 1] * y + Mj[0, 2] + T.get('dx', 0) + mx, Mj[1, 0] * x + Mj[1, 1] * y + Mj[1, 2] + T.get('dy', 0) + my) for x, y in L]
            out = over(out, javelin(base.shape, ends[0], ends[1]))
        else:
            out = over(out, warp(L, T.get('ang', 0), tuple(xpv), T.get('dx', 0) + mx, T.get('dy', 0) + my))
    if P.get('flash') and C.get('tip'):
        tx, ty = C['tip']
        nx = M[0, 0] * tx + M[0, 1] * ty + M[0, 2] + ox; ny = M[1, 0] * tx + M[1, 1] * ty + M[1, 2] + oy
        out = over(out, flash(base.shape, nx, ny, 26 * P['flash'], C.get('flash_col', (255, 240, 190))))
    return out


def build(key):
    R = prepare(key)
    return R['base'], [render(R, P) for P in R['C']['poses']], R['masks']


# ---- full motion: the three key poses (idle, wind-up, strike) become 10 frames with easing --------------------------
def _bodymap(P):
    return {(x, y): (dx, dy) for x, y, dx, dy in P.get('body', [])}


def mix(A, B, t, extra=None):
    """pose between A and B (t 0..1); missing control points count as not moved"""
    a, b = _bodymap(A), _bodymap(B)
    body = []
    for k in list(dict.fromkeys(list(a) + list(b))):
        (ax, ay), (bx, by) = a.get(k, (0, 0)), b.get(k, (0, 0))
        body.append((k[0], k[1], ax + (bx - ax) * t, ay + (by - ay) * t))
    P = {'body': body}
    for f in ('ang', 'dx', 'dy'):
        P[f] = A.get(f, 0) + (B.get(f, 0) - A.get(f, 0)) * t
    ea, eb = A.get('extra', []), B.get('extra', [])
    if ea or eb:
        n = max(len(ea), len(eb)); P['extra'] = []
        for i in range(n):
            a1 = ea[i] if i < len(ea) else {}; b1 = eb[i] if i < len(eb) else {}
            P['extra'].append({f: a1.get(f, 0) + (b1.get(f, 0) - a1.get(f, 0)) * t for f in ('ang', 'dx', 'dy')})
    if extra: P.update(extra)
    return P


def scaled(A, k, extra=None):
    """body moves scaled by k; the weapon's turn and shift never past the key pose (k capped at 1 for those)"""
    P = mix({}, A, k, extra)
    for f in ('ang', 'dx', 'dy'):
        P[f] = A.get(f, 0) * min(k, 1)
    if A.get('extra'):
        P['extra'] = [{f: e.get(f, 0) * min(k, 1) for f in ('ang', 'dx', 'dy')} for e in A['extra']]
    if extra: P.update(extra)
    return P


MOTION_FRAMES = ['idle1', 'idle2', 'idle3', 'antic', 'windup', 'swing', 'strike', 'impact', 'recover1', 'recover2']


def motion_poses(C):
    idle, wind, strike = C['poses']
    S = C.get('amp', 1.3)                                     # bigger than the key poses: reads on a small phone
    W = scaled(wind, S, {'behind': wind.get('behind', False)})
    T = scaled(strike, S)
    trails = strike.get('trails', [])
    def tr(alpha_k, a_from=None):
        out = []
        for t in trails:
            t2 = dict(t); t2['alpha'] = t.get('alpha', 0.5) * alpha_k
            if a_from is not None: t2['a0'] = t['a0'] + (t['a1'] - t['a0']) * a_from
            out.append(t2)
        return out
    impact = scaled(strike, S * 1.14); impact['ang'] = strike.get('ang', 0) + C.get('overshoot', -7)
    impact.update({'trails': tr(0.45), 'puff': 0.25, 'flash': 1.0})
    if C.get('extras_fly') and strike.get('extra'):   # thrown things keep flying on the impact frame
        impact['extra'] = [{f: e.get(f, 0) * (C['extras_fly'] if f != 'ang' else 1) for f in ('ang', 'dx', 'dy')} for e in strike['extra']]
    swing = mix(W, T, 0.55, {'trails': tr(0.55, 0.0)})
    swing['ang'] = W.get('ang', 0) + (T.get('ang', 0) - W.get('ang', 0)) * 0.62
    return {
        'idle1': scaled(idle, 0.4), 'idle2': scaled(idle, 0.8), 'idle3': scaled(idle, 1.15),
        'antic': scaled(wind, S * 0.45, {'behind': wind.get('behind', False) and C.get('antic_behind', True)}),
        'windup': W, 'swing': swing, 'strike': dict(T, trails=tr(1.0), puff=0.0),
        'impact': impact,
        'recover1': scaled(strike, S * 0.55, {'puff': 0.75, **({'extra': []} if C.get('extras_return') else {})}),
        'recover2': scaled(strike, S * 0.2, {'extra': []} if C.get('extras_return') else None),
    }


def build_motion(key):
    R = prepare(key)
    P = motion_poses(R['C'])
    F = [render(R, P[n]) for n in MOTION_FRAMES]
    return R['base'], [despeck(f) for f in F] if R['C'].get('despeck') else F


def despeck(f):
    """loose dark dots that the picture's speckled rim leaves behind where a piece was lifted off (light sparks stay)"""
    import cv2
    n, lab, st, _ = cv2.connectedComponentsWithStats((f[..., 3] > 0.12).astype(np.uint8), connectivity=4)
    f = f.copy()
    for i in range(1, n):
        m = lab == i
        if st[i][4] < 120 and f[m][:, :3].max(axis=1).mean() < 0.45:
            f[m] = 0
    return f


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
    full = '--motion' in args
    args = [a for a in args if a != '--motion']
    for key in args:
        if full:
            base, frames = build_motion(key); M = None
        else:
            base, frames, M = build(key)
        items.append((key, base, frames, M))
        if not pv:
            strip = Image.new('RGBA', (base.shape[1] * len(frames), base.shape[0]), (0, 0, 0, 0))
            for k, f in enumerate(frames):
                strip.paste(to_img(f), (k * base.shape[1], 0))
            strip.save(path_of(key, True), 'WEBP', quality=88, method=6)
            print('wrote', path_of(key, True))
    if pv:
        preview(items, pv, masks)
        print('preview', pv)
