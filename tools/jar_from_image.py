"""
1 枚の瓶のイラスト（AI で描いたものなど）を、アプリの瓶の部品にする。Blender の Python（numpy）で動かす：

  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/jar_from_image.py -- <瓶の形の id> <出力フォルダ> <入力 png> [色]

色を書かないとき：その絵（ソーダ色の想定）から色相を回して 5 色を作り、物理の線（<形>.json）も書き出す。
色を書いたとき：その色の絵 1 枚だけ（ソーダ色の絵と同じ瓶を、色だけ変えて描いたもの）。大きさはソーダの <形>.json に合わせる。

前提の絵：正面・少し見下ろし、左右対称の瓶、黒い輪郭線、外側に白いふち（シール）と右下の黒い影、背景は無地。
出力：
  jar-<形>-<色>-back.webp   瓶ぜんぶ（形の後ろ）
  jar-<形>-<色>-front.webp  輪郭線・ハイライト・うすいガラスの色だけ（形の前に重ねる）
  <形>.json                 物理の壁（輪郭線の内側）・口・外形（アプリの座標）
  <形>-check.png            確かめ用：もとの絵に壁（赤）と口（青）を重ねたもの
色相を回すとき、白・黒・灰色は変わらない。
"""
import json
import os
import sys

import bpy
import numpy as np

ARGS = sys.argv[sys.argv.index("--") + 1:]
SHAPE, OUT, SRC = ARGS[0], ARGS[1], ARGS[2]
ONLY = ARGS[3] if len(ARGS) > 3 else None
os.makedirs(OUT, exist_ok=True)

# 色相をいくつ回すか（もとの絵：ミント → ラベンダー）
HUES = {"soda": 0, "lilac": 75, "peach": 150, "lemon": -110, "night": 35}
K = 0.40  # 元の絵の 1px → アプリの単位
RES = 2  # 書き出しはアプリの単位の 2 倍


def load(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    return px.reshape(h, w, 4)[::-1].copy()  # 上から下へ


def save(arr, path):
    h, w = arr.shape[:2]
    img = bpy.data.images.new("out", w, h, alpha=True)
    img.pixels.foreach_set(arr[::-1].astype(np.float32).ravel())
    img.filepath_raw = path
    img.file_format = "WEBP"
    bpy.context.scene.render.image_settings.quality = 90
    img.save()
    bpy.data.images.remove(img)


def resize(arr, w, h):
    """面積平均でなく、双一次でじゅうぶん（縮小は 0.8 倍ほど）"""
    H, W = arr.shape[:2]
    ys = (np.arange(h) + 0.5) * H / h - 0.5
    xs = (np.arange(w) + 0.5) * W / w - 0.5
    y0 = np.clip(np.floor(ys).astype(int), 0, H - 1); y1 = np.clip(y0 + 1, 0, H - 1)
    x0 = np.clip(np.floor(xs).astype(int), 0, W - 1); x1 = np.clip(x0 + 1, 0, W - 1)
    fy = np.clip(ys - y0, 0, 1)[:, None, None]; fx = np.clip(xs - x0, 0, 1)[None, :, None]
    a = arr[y0][:, x0] * (1 - fx) + arr[y0][:, x1] * fx
    b = arr[y1][:, x0] * (1 - fx) + arr[y1][:, x1] * fx
    return a * (1 - fy) + b * fy


def dilate(m):
    o = m.copy()
    o[1:] |= m[:-1]; o[:-1] |= m[1:]; o[:, 1:] |= m[:, :-1]; o[:, :-1] |= m[:, 1:]
    return o


def flood(seed, allowed):
    reg = seed & allowed
    while True:
        nxt = reg
        for _ in range(30):
            nxt = dilate(nxt) & allowed
        if (nxt == reg).all():
            return reg
        reg = nxt


def hue_rotate(rgb, deg):
    if deg == 0:
        return rgb
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = mx - mn + 1e-8
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    s = np.where(mx > 0, (mx - mn) / (mx + 1e-8), 0)
    v = mx
    h = (h + deg / 360) % 1
    i = np.floor(h * 6).astype(int) % 6
    f = h * 6 - np.floor(h * 6)
    p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    out = np.stack([np.choose(i, [v, q, p, p, t, v]), np.choose(i, [t, v, v, q, p, p]), np.choose(i, [p, p, t, v, v, q])], -1)
    return out


src = load(SRC)
H, W = src.shape[:2]
rgb = src[..., :3]
lum = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
sat = rgb.max(-1) - rgb.min(-1)

# 1) 背景（四隅の色）を、外側からつながっている所だけ消す
corners = np.concatenate([rgb[:8, :8].reshape(-1, 3), rgb[:8, -8:].reshape(-1, 3), rgb[-8:, :8].reshape(-1, 3), rgb[-8:, -8:].reshape(-1, 3)])
bg = corners.mean(0)
near_bg = np.linalg.norm(rgb - bg, axis=-1) < 0.035
seed = np.zeros((H, W), bool); seed[0] = seed[-1] = True; seed[:, 0] = seed[:, -1] = True
bgmask = flood(seed, near_bg)
# 瓶の本体（中心からつながっている所）だけ残す：外に散らばった点は消す
center = np.zeros((H, W), bool); center[H // 2, W // 2] = True
obj = flood(center, ~bgmask)
bgmask = ~obj
# ふち：背景の色がまざった 1px を削ってから、なめらかに（2 回ぼかす）
obj_e = obj & ~dilate(~obj)


def blur(a):
    b = a.copy()
    b[1:-1, 1:-1] = (a[1:-1, 1:-1] * 4 + a[:-2, 1:-1] + a[2:, 1:-1] + a[1:-1, :-2] + a[1:-1, 2:]
                     + (a[:-2, :-2] + a[:-2, 2:] + a[2:, :-2] + a[2:, 2:]) * 0.5) / 10
    return b


alpha = blur(blur(obj_e.astype(np.float32)))
alpha = np.clip((alpha - 0.5) * 1.6 + 0.5, 0, 1)
# ふちの色から背景のクリーム色を抜く：明るいところは白（シールのふち）、暗いところは墨（影）
band = obj & dilate(dilate(dilate(~obj)))
rgb = rgb.copy()
rgb[band & (lum > 0.55)] = 1.0
rgb[band & (lum <= 0.55)] = (0.102, 0.102, 0.102)

dark = (lum < 0.32) & ~bgmask

# 2) 中心の縦の線：いちばん上の輪郭線（口の上の弧）の真ん中。影は右下にずれているので上のほうには出ない
rows = np.where(dark.any(1))[0]
top, bottom = rows.min(), rows.max()
cx = float(np.mean(np.concatenate([np.where(dark[y])[0] for y in range(top, top + 4)])))


def scan(y, x0, step):
    """(x0, y) から横に進んで、最初の黒（輪郭線）の手前の x"""
    x = int(x0)
    while 0 < x < W - 1 and not dark[y, x]:
        x += step
    return x - step


def col_groups(x):
    gs = []
    for y in range(top, bottom + 1):
        if dark[y, int(x)]:
            if gs and y - gs[-1][-1] <= 2:
                gs[-1].append(y)
            else:
                gs.append([y])
    return gs


# 中心の縦線上の黒：口のふちの上の線、口の穴の上・下、ふちの下の線、…、瓶の底の線、（影）
groups = col_groups(cx)
hole_top, hole_bot = groups[1][-1], groups[2][0]
mouth_y = (hole_top + hole_bot) / 2
# 口の穴の左右の真ん中で、中心をそろえ直す
ml, mr = scan(int(mouth_y), cx, -1), scan(int(mouth_y), cx, 1)
cx = (ml + mr) / 2
groups = col_groups(cx)
# ふちの下の線。ビーカーのように口が楕円だけのときは、次の線がずっと下（底の楕円）なので、穴の下の線をふちとする
rim_line = groups[3][-1] if groups[3][0] - hole_bot < (bottom - top) * 0.3 else hole_bot

# 左の輪郭線の外の端（行ごと）。右は左右対称（右には影があるので）
left_out = np.full(H, -1)
for y in range(top, bottom + 1):
    xs = np.where(dark[y, : int(cx)])[0]
    if len(xs):
        left_out[y] = xs.min()

# 輪郭線の太さ
lw = []
for y in range(int(top + (bottom - top) * 0.45), int(top + (bottom - top) * 0.7)):
    x = left_out[y]
    if x < 0:
        continue
    k = x
    while dark[y, k]:
        k += 1
    lw.append(k - x)
line_w = int(np.median(lw)) if lw else 8

# 底：外の輪郭線の下の線。その下は白いふち（真っ白）をはさんで影なので、すぐ下が真っ白な線を探す
floor_line = None
for a, b in zip(groups, groups[1:]):
    if a[0] <= rim_line:
        continue
    gap = lum[a[-1] + 2: b[0] - 1, int(cx)]
    if len(gap) and (gap > 0.95).mean() > 0.8:
        floor_line = a[0]
        break
if floor_line is None:
    floor_line = groups[-1][0]
mouth_l, mouth_r = ml, mr

# 3) 物理の壁：瓶の中（輪郭線に囲まれた所）を中心から塗り広げて、そのふちを左回りにたどる。
#    星の足・ハートのとがった底のように、真ん中より低いところがあってもそのまま壁になる。
#    中に描かれた線（ビーカーの底の楕円など）があると、その上が底になる
allowed = obj & ~dark
allowed[: rim_line + 3] = False
seed_y = int((rim_line + floor_line) / 2)
sx = int(cx)
while dark[seed_y, sx]:
    sx += 1
seed = np.zeros((H, W), bool); seed[seed_y, sx] = True
interior = flood(seed, allowed)

# ふちをたどる（Moore 近傍）。上の左端から始めて、左のふちを下へ、底を通って真ん中まで
ys_i, xs_i = np.where(interior)
y_start = ys_i.min()
x_start = xs_i[ys_i == y_start].min()
NB = [(0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1)]  # (dx, dy) 画面で時計回り


def trace(x0, y0):
    """Moore 近傍のふちたどり（画面で時計回り：上のふちを右へ進む）"""
    pts = [(x0, y0)]
    px, py = x0, y0
    bx, by = x0 - 1, y0  # 左から入ってきた
    for _ in range(400000):
        i = NB.index((bx - px, by - py))
        for k in range(1, 9):
            dx, dy = NB[(i + k) % 8]
            if interior[py + dy, px + dx]:
                ddx, ddy = NB[(i + k - 1) % 8]
                bx, by = px + ddx, py + ddy
                px, py = px + dx, py + dy
                break
        if (px, py) == (x0, y0):
            break
        pts.append((px, py))
    return pts


contour = trace(x_start, y_start)
# 左のふちを下る向きにそろえる（はじめの数歩で y が増えるほう）
if contour[min(20, len(contour) - 1)][1] < contour[0][1] + 2:
    contour = [contour[0]] + contour[1:][::-1]
mid_y = (y_start + interior.any(1).nonzero()[0].max()) / 2
wall_l = []
for i, (x, y) in enumerate(contour):
    if i and y > mid_y and x >= cx:
        break
    if not wall_l or np.hypot(x - wall_l[-1][0], y - wall_l[-1][1]) >= 14:
        wall_l.append((x, y))
wall_l.append((cx - 1, wall_l[-1][1]))
# 4) 切り抜く範囲（影まで）
ys, xs = np.where(alpha > 0)
x0, x1, y0, y1 = xs.min() - 4, xs.max() + 4, ys.min() - 4, ys.max() + 4
x0, y0 = max(0, x0), max(0, y0)
x1, y1 = min(W - 1, x1), min(H - 1, y1)
VW, VH = round((x1 - x0) * K), round((y1 - y0) * K)


def to_app(x, y):
    return [round((x - x0) * K, 1), round((y - y0) * K, 1)]


left_pts = [to_app(mouth_l, mouth_y)] + [to_app(x, y) for x, y in wall_l]
right_pts = [to_app(2 * cx - x, y) for x, y in reversed(wall_l)] + [to_app(mouth_r, mouth_y)]
# 右の壁は左右対称で作る（scan の右は影の手前で止まるので、念のため対称にそろえる）
sil = [to_app(left_out[y], y) for y in range(top, bottom + 1, 4) if left_out[y] >= 0]
sil = sil + [[round(2 * (cx - x0) * K - p[0], 1), p[1]] for p in reversed(sil)]

# 5) 前の層：輪郭線・ハイライト（瓶の内側の白）・うすいガラス色
inside = np.zeros((H, W), bool)
for y in range(top, bottom + 1):
    if left_out[y] >= 0:
        inside[y, left_out[y]: int(2 * cx - left_out[y]) + 1] = True
# ハイライトは真っ白だけ（左側のうすいガラスは 0.94 くらいなので入れない）
white = (lum > 0.985) & (sat < 0.025) & inside & ~dark
glassy = inside & ~dark & ~white
front_a = np.zeros((H, W), np.float32)
front_a[dark & inside] = 1.0
front_a[dark & ~inside] = 0  # 影・外のふちは後ろの層だけ
front_a[white] = 1.0
front_a[glassy] = 0.16
# 輪郭線のふち（黒）は少しなじませる
lines_soft = np.clip((0.45 - lum) / 0.2, 0, 1) * inside
front_a = np.maximum(front_a, lines_soft)

out_w, out_h = VW * RES, VH * RES
GEOM = os.path.join(OUT, f"{SHAPE}.json")
if ONLY:
    # 色ちがいの絵：ソーダの絵と同じ大きさにそろえる
    VW, VH = json.load(open(GEOM))["viewBox"]
    out_w, out_h = VW * RES, VH * RES
for name, deg in ([(ONLY, 0)] if ONLY else HUES.items()):
    col = hue_rotate(rgb, deg)
    back = np.dstack([col, alpha])[y0:y1, x0:x1]
    front = np.dstack([col, front_a])[y0:y1, x0:x1]
    save(resize(back, out_w, out_h), os.path.join(OUT, f"jar-{SHAPE}-{name}-back.webp"))
    save(resize(front, out_w, out_h), os.path.join(OUT, f"jar-{SHAPE}-{name}-front.webp"))
    print("saved", name)

# 確かめ用の絵：壁（赤）と口（青）
chk = np.dstack([src[..., :3].copy(), np.ones((H, W), np.float32)])
for (x, y) in wall_l + [(2 * cx - x, y) for x, y in wall_l]:
    chk[max(0, int(y) - 3): int(y) + 4, max(0, int(x) - 3): int(x) + 4] = (1, 0, 0, 1)
for x in (mouth_l, mouth_r):
    chk[int(mouth_y) - 5: int(mouth_y) + 6, int(x) - 5: int(x) + 6] = (0, 0.3, 1, 1)
chk[int(floor_line) - 2: int(floor_line) + 2, :] = (0, 0.7, 0, 1)
img = bpy.data.images.new("chk", W, H, alpha=True)
img.pixels.foreach_set(chk[::-1].astype(np.float32).ravel())
img.filepath_raw = os.path.join(OUT, f"{SHAPE}{'-' + ONLY if ONLY else ''}-check.png")
img.file_format = "PNG"
img.save()

if not ONLY:
    with open(GEOM, "w") as f:
        json.dump({
            "viewBox": [VW, VH],
            "wallLeft": left_pts,
            "wallRight": right_pts,
            "rimY": round((mouth_y - y0) * K, 1),
            "silhouette": sil,
        }, f)
print("done", VW, VH, "cx", cx, "mouth", mouth_l, mouth_r, mouth_y, "rim", rim_line, "floor", floor_line, "line", line_w)
