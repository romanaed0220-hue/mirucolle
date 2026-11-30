"""
1 枚の瓶のイラスト（AI で描いたものなど）を、アプリの瓶の部品にする。Blender の Python（numpy）で動かす：

  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/jar_from_image.py -- <入力 png> <出力フォルダ>

前提の絵：正面・少し見下ろし、左右対称の瓶、黒い輪郭線、外側に白いふち（シール）と右下の黒い影、背景は無地。
出力：
  jar-<色>-back.webp   瓶ぜんぶ（形の後ろ）
  jar-<色>-front.webp  輪郭線・ハイライト・うすいガラスの色だけ（形の前に重ねる）
  jar.json             物理の壁（内側の線）・口・外形（アプリの座標）。"lines": false（線は front に入っている）
色ちがいは色相を回して作る（白・黒・灰色は変わらない）。
"""
import json
import os
import sys

import bpy
import numpy as np

ARGS = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT = ARGS[0], ARGS[1]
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

# 2) 瓶の中心と外形：左の輪郭線の外側の端を行ごとに。右は左右対称で（右は影があるので）
rows = np.where(dark.any(1))[0]
top, bottom = rows.min(), rows.max()
left_out = np.full(H, -1)
for y in range(top, bottom + 1):
    xs = np.where(dark[y, : W // 2 + 50])[0]
    if len(xs):
        left_out[y] = xs.min()
# 口の穴（楕円）の中心から左右対称の軸を決める：いちばん上の行の左右の輪郭の中点
mid_rows = [y for y in range(top, top + 40) if dark[y].any()]
cx = float(np.mean([(np.where(dark[y])[0].min() + np.where(dark[y])[0][np.where(dark[y])[0] < W * 0.8].max()) / 2 for y in mid_rows]))


def scan(y, x0, step):
    """(x0, y) から横に進んで、最初の黒（輪郭線）の手前の x"""
    x = int(x0)
    while 0 < x < W - 1 and not dark[y, x]:
        x += step
    return x - step


# 輪郭線の太さ（左の外の端から内の端まで）
lw = []
for y in range(int(top + (bottom - top) * 0.55), int(top + (bottom - top) * 0.65)):
    x = left_out[y]
    if x < 0:
        continue
    k = x
    while dark[y, k]:
        k += 1
    lw.append(k - x)
line_w = int(np.median(lw)) if lw else 8

# 3) 物理の壁：胴の内側（中心から左右へ、輪郭線の手前まで）。口のドーナツの下の線より下だけ
cy_col = [y for y in range(top, bottom + 1) if dark[y, int(cx)]]  # 中心の縦線上の黒（口の穴の上下・ドーナツの下の線・底）
groups = []
for y in cy_col:
    if groups and y - groups[-1][-1] <= 2:
        groups[-1].append(y)
    else:
        groups.append([y])
# 上から：口の穴の上の線、口の穴の下の線、ドーナツの下の線、… 底の線
# 中心の縦線上の黒：口のドーナツの上の線、口の穴の上・下、ドーナツの下の線、… 瓶の底の線、（影）
hole_top, hole_bot = groups[1][-1], groups[2][0]
rim_line = groups[3][-1]
# 底：線の太さくらいの黒のうち、いちばん下（それより下の太い黒は影）
floor_line = [g for g in groups[4:] if len(g) <= line_w * 1.6 + 2][-1][0]
mouth_y = (hole_top + hole_bot) / 2
mouth_l, mouth_r = scan(int(mouth_y), cx, -1), scan(int(mouth_y), cx, 1)
wall_l, wall_r = [], []
for y in range(rim_line + line_w + 4, floor_line - 2, 6):
    wall_l.append((scan(y, cx, -1), y))
    wall_r.append((scan(y, cx, 1), y))
# 底の丸み：中心から下へ
wall_l.append((cx - 1, floor_line - 2))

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
for name, deg in HUES.items():
    col = hue_rotate(rgb, deg)
    back = np.dstack([col, alpha])[y0:y1, x0:x1]
    front = np.dstack([col, front_a])[y0:y1, x0:x1]
    save(resize(back, out_w, out_h), os.path.join(OUT, f"jar-{name}-back.webp"))
    save(resize(front, out_w, out_h), os.path.join(OUT, f"jar-{name}-front.webp"))
    print("saved", name)

with open(os.path.join(OUT, "jar.json"), "w") as f:
    json.dump({
        "viewBox": [VW, VH],
        "wallLeft": left_pts,
        "wallRight": right_pts,
        "rimY": round((mouth_y - y0) * K, 1),
        "silhouette": sil,
        "lines": False,
        "styles": {k: {"hue": v} for k, v in HUES.items()},
    }, f)
print("done", VW, VH, "cx", cx, "mouth", mouth_l, mouth_r, mouth_y, "rim", rim_line, "floor", floor_line, "line", line_w)
