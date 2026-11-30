"""
コレクションの瓶（広口のガラス瓶）を Blender で描いて、透明 PNG に書き出す。
画風：アプリの「2.5D（正面は平ら、右下に側面を押し出す）」に合わせる。
  - ガラスは 2 段の単色（光の当たる面＝淡い色、かげの面＝同じ色の濃いめ）。境目はくっきり
  - ハイライトも 2 段（白い硬いかたち）
  - 黒い輪郭線（Freestyle）
  - 厚み：瓶の外形を右下にずらして重ね、同じ色の濃い側面＋黒のふちにする（カードやボタンと同じ）
すべて Blender で描く（アプリ側では重ねるだけ）。

  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/render_jar.py -- <出力フォルダ> [スタイルid ...]
  JAR_SHAPE=<形> で瓶の形を変える（jar／maru／beaker／glass／vase／tube／star。既定は jar）。
  jar 以外は jar-<形>-<id>-back.webp …、jar-<形>-lines.webp、jar-<形>.json に書き出す。

出力（スタイルごと）:
  jar-<id>-back.webp  側面（押し出し）と瓶の奥半分（形の後ろに置く）
  jar-<id>-front.webp  瓶の手前半分とハイライト（形の前に重ねる）
  jar.json            物理の壁（内側の線）・外形（アプリの座標系 320x470）→ src/config/jar.json にコピーする

座標：アプリの瓶の座標系（幅 320・高さ 470、底の中心が (160, 450)）と 1 単位 = 0.01 BU で対応させる。
カメラは正投影で、少しだけ上から見下ろす（口の楕円が見えるように）。環境変数 JAR_TILT で角度を変えられる。
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(ARGS[0] if ARGS else "jar-out")
# id: (ガラスの色, かげの色)。かげはインクに近い濃い色で、重く落とす
STYLES = {
    "soda": ("#D8F3F1", "#2C4446"),
    "peach": ("#FFE4EC", "#4A2E38"),
    "lemon": ("#FFF6CF", "#4A4127"),
    "lilac": ("#EEE8FF", "#352E4F"),
    "night": ("#DDE5FF", "#2A3150"),
}
INK = "#1A1A1A"
WANT = ARGS[1:] or list(STYLES)

VW, VH = 320, 470
BASE_Y = 450  # 底の中心のアプリ座標 y
TILT = math.radians(float(os.environ.get("JAR_TILT", "10")))  # 見下ろす角度
S = 0.01  # アプリの 1 単位 → Blender の長さ
RES = 2  # 書き出しの倍率（640 x 940）
LINE_PX = {"toon": 8, "dream": 12}.get(os.environ.get("JAR_LOOK", ""), 5)  # 輪郭線の太さ（書き出し px。アプリではその半分）
SIDE = 0  # 側面の押し出しのうち、かげ色の部分（いまはすべて黒）
EDGE = 9  # 黒い押し出し（重い影）の厚み

SHAPE = os.environ.get("JAR_SHAPE", "jar")
PREFIX = "jar" if SHAPE == "jar" else f"jar-{SHAPE}"
# JAR_LOOK=toon：三渲二のカートゥーン（色つきガラス・3 段の明暗・形の決まったハイライト・太い線）
LOOK = os.environ.get("JAR_LOOK", "")
if LOOK:
    PREFIX += f"-{LOOK}"
# 3 段の色（明るい面・中間・かげ）。かげも黒にせず同じ色の濃いめ
TOON = {
    "soda": ("#C9F2EE", "#8ADBD4", "#3E9C95"),
    "peach": ("#FFD9E4", "#FFADC4", "#D9668A"),
    "lemon": ("#FFF1B8", "#FFDF6B", "#C9A325"),
    "lilac": ("#E6DDFF", "#C5B3FF", "#7E67D6"),
    "night": ("#CCD9FF", "#93AEFF", "#4A63C9"),
}
# JAR_LOOK=dream：輪郭は線、中はマカロン色のグラデーション（明るい面 → 中間 → かげは別の色相のパステル）
DREAM = {
    "soda": ("#F0FFFA", "#B4ECEC", "#B7A6F2"),
    "peach": ("#FFF4F6", "#FFC6D8", "#C7A4F2"),
    "lemon": ("#FFFDEB", "#FFE7A3", "#FFAFA0"),
    "lilac": ("#F7F2FF", "#D7C6FF", "#9FC2FF"),
    "night": ("#EEF2FF", "#B9C8FF", "#D9A6F2"),
}

# ---- 形（ころんとした広口瓶） ----
R = 128  # 胴の半径
NECK = 100  # 首の半径
T = 6  # ガラスの厚み
BOTTOM_CORNER = 64  # 底の丸み（大きめにして、四角く見えないように）
SHOULDER_CORNER = 46  # 肩の丸み
SHOULDER_Z = 268  # 胴のまっすぐな部分の上端
LIP = 10  # 口のふちの丸みの半径


def arc(cx, cz, rad, a0, a1, n=12):
    return [(cx + rad * math.cos(math.radians(a0 + (a1 - a0) * k / n)),
             cz + rad * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


def profile():
    bc, sc = BOTTOM_CORNER, SHOULDER_CORNER
    outer = [(0, 0)]
    outer += arc(R - bc, bc, bc, -90, 0, 16)  # 底の角（大きな丸み）
    outer += arc(R - sc, SHOULDER_Z, sc, 0, 60)  # 肩（60° で止めて首へ）
    neck_z = SHOULDER_Z + sc * math.sin(math.radians(60)) + 8
    outer += [(NECK, neck_z)]
    lip_c = neck_z + 6 + LIP
    outer += arc(NECK + 2, lip_c, LIP, -90, 180, 16)  # 口のふち（ちくわのような丸）
    inner_r = NECK + 2 - LIP
    inner = [(inner_r, lip_c - 2), (inner_r, neck_z - 4)]
    inner += arc(R - sc, SHOULDER_Z, sc - T, 60, 0)
    inner += arc(R - bc, bc, bc - T, 0, -90, 16)
    inner += [(0, T)]
    return outer, inner


LIP_RINGS = []  # 口のドーナツ（中心の半径, 高さ, 太さ）。胴とは別の輪にする（つなぎ目に線の切れ端が出ないように）


def lip_and_inner(outer_side, top_r, top_z, inner_side, lip=8):
    """外側の線（下→上）の上に、ドーナツの口を「のせる」。胴は口の輪の中までのばして、内側の線（上→下）へ折り返す"""
    lip_c = top_z + lip
    cr = top_r + 2  # ドーナツの断面の中心の半径
    LIP_RINGS.append((cr, lip_c, lip))
    # 胴の上はドーナツの下側（-55°あたり）にむかって広げてつなぐ。口の裏の巻き込み（線の切れ端に見える）を胴で隠す
    a = math.radians(-55)
    meet = (cr + lip * math.cos(a), lip_c + lip * math.sin(a))
    # 首の段差（折れ角）は捨てて、胴から口の下までを角のない線でつなぐ
    body = [p for p in outer_side if p[1] < meet[1] - lip * 0.9]
    tail = smooth([body[-1], ((body[-1][0] + meet[0]) / 2 + 4, (body[-1][1] + meet[1]) / 2), meet], 4)
    outer = [(0, 0)] + body[:-1] + tail + [(cr, lip_c)]
    inner = [(top_r - T, lip_c)] + inner_side + [(0, T)]
    return outer, inner


def smooth(pts, n=6):
    """折れ線の角を少しだけ丸める（Chaikin）"""
    for _ in range(n):
        out = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            out += [(a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75)]
        out.append(pts[-1])
        pts = out
    return pts


def profile_maru():
    """まる瓶：ころんとした丸い胴に、広めの短い首"""
    Rb, cz = 140, 150  # 胴の球の半径と中心の高さ
    a0 = -math.degrees(math.acos(70 / Rb))  # 底の平らなところ（半径 70）から
    body = arc(0, cz, Rb, a0, 62, 28)  # 下から肩まで
    neck_r = 78
    body = [(70, 4)] + [p for p in body if p[0] >= neck_r - 2] + [(neck_r, 315)]
    inner = [(neck_r - 8, 310)] + [(x - T * x / Rb, z) for x, z in reversed(body[1:-1])] + [(64, T + 4)]
    return lip_and_inner(body, neck_r, 322, inner)


def profile_beaker():
    """ビーカー：まっすぐな筒。口が少し外へ開く"""
    Rr = 118
    side = arc(Rr - 22, 22, 22, -90, 0, 8) + [(Rr, 330), (Rr + 8, 352)]
    inner = [(Rr - T, 345), (Rr - T, 30)] + arc(Rr - 22, 22, 22 - T, 0, -90, 8)[1:]
    return lip_and_inner(side, Rr + 8, 352, inner, lip=6)


def profile_glass():
    """グラス：底がすぼまり、口が広いコップ。底は厚いガラス"""
    side = smooth([(88, 0), (92, 40), (112, 200), (132, 350)], 3)
    inner = [(125, 348), (106, 200), (86, 58), (80, 50)]
    outer, inn = lip_and_inner(side, 132, 352, inner, lip=5)
    inn[-1] = (0, 50)  # 底の内側は高い位置（厚い底）
    return outer, inn


def profile_vase():
    """花瓶：大きな胴、細い首、ひらいた口"""
    side = smooth([(72, 0), (118, 40), (142, 130), (118, 240), (70, 300), (66, 340), (92, 380)], 4)
    inner = [(x - T, z) for x, z in reversed(side[1:-1])]
    return lip_and_inner(side, 92, 382, [(84, 376)] + inner)


def profile_tube():
    """試験管：細い筒、丸い底"""
    Rr = 66
    side = arc(0, Rr, Rr, -90, 0, 16)[1:] + [(Rr, 380)]
    inner = [(Rr - T, 376)] + arc(0, Rr, Rr - T, 0, -90, 16)[:-1]
    return lip_and_inner(side, Rr, 384, inner, lip=6)


def profile_puni():
    """ぷに瓶（広口瓶の Q 版）：低くて太い胴、大きな丸み、ドーナツのような厚い口"""
    R2, H2 = 146, 236  # 胴の半径と、肩の上端の高さ
    bc, sc = 96, 74
    neck_r, lip = 104, 22
    side = arc(R2 - bc, bc, bc, -90, 0, 20)[1:] + arc(R2 - sc, H2 - sc, sc, 0, 70, 16)
    side += [(neck_r + 6, side[-1][1] + 8), (neck_r, side[-1][1] + 16)]
    top = side[-1][1]
    inner = [(neck_r - 8, top - 2)] + [(x - T * 1.2, z) for x, z in reversed(side[:-2])]
    return lip_and_inner(side, neck_r, top, inner, lip=lip)


def profile_pumaru():
    """ぷにまる（まる瓶の Q 版）：ほぼ球の胴に、太く短い首と厚い口"""
    Rb, cz = 150, 150
    a0 = -math.degrees(math.acos(86 / Rb))
    body = arc(0, cz, Rb, a0, 58, 30)
    neck_r = 84
    body = [(86, 4)] + [p for p in body if p[0] >= neck_r + 4] + [(neck_r, body[-1][1] + 22)]
    top = body[-1][1]
    inner = [(neck_r - 8, top - 4)] + [(x - T * x / Rb, z) for x, z in reversed(body[1:-1])] + [(80, T + 4)]
    return lip_and_inner(body, neck_r, top, inner, lip=22)


def profile_pubase():
    """ぷに花瓶（花瓶の Q 版）：ずんぐりした胴、短い首、厚い口"""
    side = smooth([(86, 0), (138, 34), (150, 118), (128, 200), (86, 246), (80, 268)], 4)
    inner = [(x - T * 1.2, z) for x, z in reversed(side[1:-1])]
    return lip_and_inner(side, 80, 270, [(72, 266)] + inner, lip=24)


PROFILES = {"puni": profile_puni, "pumaru": profile_pumaru, "pubase": profile_pubase, "jar": profile, "maru": profile_maru, "beaker": profile_beaker, "glass": profile_glass, "vase": profile_vase, "tube": profile_tube}

# ---- 星の瓶（回転体ではなく、星形を前後に押し出した平たい瓶。上のとがりは首にする） ----
STAR_R, STAR_r, STAR_CZ, STAR_DEPTH, STAR_NECK = 168, 86, 190, 110, 52


def star_outline(shrink=0.0):
    """正面から見た星（x, z）。上のとがりは首に置きかえる。shrink で内側へ"""
    R, r = STAR_R - shrink, STAR_r - shrink * 0.6
    pts = []
    for k in range(10):
        a = math.radians(90 + 36 * k)
        rad = R if k % 2 == 0 else r
        pts.append((rad * math.cos(a), STAR_CZ + rad * math.sin(a)))
    # 上のとがり（k=0）の両どなり（k=9, k=1）の辺が x=±NECK と交わる点で切る
    nk = STAR_NECK - shrink
    tip = pts[0]
    left_in, right_in = pts[1], pts[9]
    # 辺の上で |x| = nk になる点（直線の補間）
    def on_edge(a, b):
        t = (abs(a[0]) - nk) / (abs(a[0]) - abs(b[0]))
        return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    l, rr = on_edge(left_in, tip), on_edge(right_in, tip)
    return [rr, l] + pts[1:10]


def star_neck_base():
    """首をつける高さ（星の上の切り口）"""
    return star_outline()[0][1]


IS_STAR = SHAPE == "star"
if IS_STAR:
    OUTER, INNER = [], []
    TOP_Z = 0  # 下で首の高さから決める
else:
    OUTER, INNER = PROFILES[SHAPE]()
    TOP_Z = max([z for _, z in OUTER] + [cz + rad for _, cz, rad in LIP_RINGS])
if IS_STAR:
    TOP_Z = star_neck_base() - 14 + 46 + 14
WALL_INNER = [(r, z) for r, z in INNER if r > 0]  # 物理の壁（内側の線）
MID_Z = TOP_Z * 0.45  # 明暗を決める中心の高さ


def hex_rgb(h):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def spin_profile(name, prof, steps=256, rings=()):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    verts = [bm.verts.new((r * S, 0, z * S)) for r, z in prof]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(0, 0, 1),
                   angle=math.radians(360), steps=steps, use_duplicate=False)
    # 口のドーナツ（断面は円）：胴とはつながっていない別の輪
    for cr, cz, rad in rings:
        circ = [(cr + rad * math.cos(2 * math.pi * k / 32), cz + rad * math.sin(2 * math.pi * k / 32)) for k in range(32)]
        rv = [bm.verts.new((x * S, 0, z * S)) for x, z in circ]
        re = [bm.edges.new((rv[i], rv[(i + 1) % len(rv)])) for i in range(len(rv))]
        bmesh.ops.spin(bm, geom=rv + re, cent=(0, 0, 0), axis=(0, 0, 1), angle=math.radians(360), steps=steps, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    return obj


def star_mesh(name):
    """星形を前後に押し出して、角を丸めた平たい瓶"""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    ring = star_outline()
    vs = [bm.verts.new((x * S, -STAR_DEPTH / 2 * S, z * S)) for x, z in ring]
    face = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(0, STAR_DEPTH * S, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=16 * S, segments=4, affect="EDGES", profile=0.5)
    # 首：ほかの瓶と同じ丸い首と口（回転体）を、星の上の切り口に立てる
    z0 = star_neck_base() - 14
    neck_side = [(STAR_NECK - 4, z0), (STAR_NECK - 4, z0 + 46)]
    lip_c = z0 + 46 + 7
    neck_side += arc(STAR_NECK - 2, lip_c, 7, -90, 180, 12)
    neck_side += [(STAR_NECK - 9, lip_c - 2), (STAR_NECK - 9, z0)]
    nv = [bm.verts.new((r * S, 0, z * S)) for r, z in neck_side]
    ne = [bm.edges.new((nv[i], nv[i + 1])) for i in range(len(nv) - 1)]
    bmesh.ops.spin(bm, geom=nv + ne, cent=(0, 0, 0), axis=(0, 0, 1), angle=math.radians(360), steps=96, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    return obj


def link(nt, a, b):
    nt.links.new(a, b)


def set_blend(m, cull=False):
    if hasattr(m, "surface_render_method"):
        m.surface_render_method = "BLENDED"
    elif hasattr(m, "blend_method"):
        m.blend_method = "BLEND"
    if hasattr(m, "use_backface_culling"):
        m.use_backface_culling = cull


def two_step(nt, value_socket, threshold, low, high):
    """値をしきい値で 2 段にする（くっきり。グラデーションなし）"""
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = low
    ramp.color_ramp.elements[1].position = threshold
    ramp.color_ramp.elements[1].color = high
    link(nt, value_socket, ramp.inputs["Fac"])
    return ramp


def shade_value(nt, bsdf_type, roughness=None):
    """BSDF の明るさを 0〜1 の値にする（Shader to RGB → 白黒）"""
    try:
        b = nt.nodes.new(bsdf_type)
    except RuntimeError:
        b = nt.nodes.new("ShaderNodeBsdfAnisotropic")
    if roughness is not None:
        b.inputs["Roughness"].default_value = roughness
    s2r = nt.nodes.new("ShaderNodeShaderToRGB")
    link(nt, b.outputs[0], s2r.inputs[0])
    bw = nt.nodes.new("ShaderNodeRGBToBW")
    link(nt, s2r.outputs["Color"], bw.inputs[0])
    return bw.outputs[0]


def glass_material(name, glass_hex, shade_hex, alpha_lit, alpha_shade, highlight):
    """2 段のガラス：光の当たる面は淡い色、かげの面は濃いめの色。ハイライトは白い硬いかたち"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")

    # 明暗は左右の位置で決める：光は左から来るので、右のふちに一定の幅のかげの帯。
    # （面の向きで決めると、奥半分は内側の面が見えているので左右が逆になってしまう。ライトの影はノイズの縞が出る）
    # 「瓶の中心から外へ向かう向き」で明暗を決める。内側の面でも外側の面でも同じ向きになるので、
    # かげは右のふちに沿った三日月形になる（底の角や肩でも輪郭に沿って曲がる）
    tc = nt.nodes.new("ShaderNodeTexCoord")
    center = nt.nodes.new("ShaderNodeVectorMath")
    center.operation = "SUBTRACT"
    center.inputs[1].default_value = (0, 0, MID_Z * S)
    link(nt, tc.outputs["Object"], center.inputs[0])
    squash = nt.nodes.new("ShaderNodeVectorMath")  # 縦方向は弱める（胴の側面はほぼ真横を向く）
    squash.operation = "MULTIPLY"
    squash.inputs[1].default_value = (1, 0.12, 0.45) if IS_STAR else (1, 1, 0.55)
    link(nt, center.outputs["Vector"], squash.inputs[0])
    norm = nt.nodes.new("ShaderNodeVectorMath")
    norm.operation = "NORMALIZE"
    link(nt, squash.outputs["Vector"], norm.inputs[0])
    dot = nt.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = Vector((-1.0, 0.0, 0.25)).normalized()  # 光：ほぼ真左から
    link(nt, norm.outputs["Vector"], dot.inputs[0])
    lit_map = nt.nodes.new("ShaderNodeMapRange")  # -1〜1 → 0〜1
    lit_map.inputs["From Min"].default_value = -1.0
    link(nt, dot.outputs["Value"], lit_map.inputs["Value"])
    lit = lit_map.outputs["Result"]
    SHADE_EDGE = 0.13  # これより暗い向きがかげ（右のふちの帯）
    color = two_step(nt, lit, SHADE_EDGE, (*hex_rgb(shade_hex), 1), (*hex_rgb(glass_hex), 1))
    alpha = two_step(nt, lit, SHADE_EDGE, (alpha_shade,) * 3 + (1,), (alpha_lit,) * 3 + (1,))

    spec = shade_value(nt, "ShaderNodeBsdfGlossy", roughness=0.07)
    hl = two_step(nt, spec, 0.33, (0, 0, 0, 1), (highlight, highlight, highlight, 1))
    hl_raw = nt.nodes.new("ShaderNodeRGBToBW")
    link(nt, hl.outputs["Color"], hl_raw.inputs[0])
    # ハイライトは明るい面にだけ（かげの上には出さない）
    lit_mask = two_step(nt, lit, SHADE_EDGE, (0, 0, 0, 1), (1, 1, 1, 1))
    lit_bw = nt.nodes.new("ShaderNodeRGBToBW")
    link(nt, lit_mask.outputs["Color"], lit_bw.inputs[0])
    hl_bw = nt.nodes.new("ShaderNodeMath")
    hl_bw.operation = "MULTIPLY"
    link(nt, hl_raw.outputs[0], hl_bw.inputs[0])
    link(nt, lit_bw.outputs[0], hl_bw.inputs[1])

    white = nt.nodes.new("ShaderNodeMix")
    white.data_type = "RGBA"
    white.inputs["B"].default_value = (1, 1, 1, 1)
    link(nt, hl_bw.outputs[0], white.inputs["Factor"])
    link(nt, color.outputs["Color"], white.inputs["A"])
    a_bw = nt.nodes.new("ShaderNodeRGBToBW")
    link(nt, alpha.outputs["Color"], a_bw.inputs[0])
    a_max = nt.nodes.new("ShaderNodeMath")
    a_max.operation = "MAXIMUM"
    link(nt, a_bw.outputs[0], a_max.inputs[0])
    link(nt, hl_bw.outputs[0], a_max.inputs[1])

    em = nt.nodes.new("ShaderNodeEmission")
    link(nt, white.outputs["Result"], em.inputs["Color"])
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    link(nt, a_max.outputs[0], mix.inputs[0])
    link(nt, tr.outputs[0], mix.inputs[1])
    link(nt, em.outputs[0], mix.inputs[2])
    link(nt, mix.outputs[0], out.inputs["Surface"])
    # ガラスの厚みの裏側の面は描かない（縁が二重にならないように）。星は中が詰まった板なので、奥の面も描く
    set_blend(m, cull=not IS_STAR)
    return m


def toon_material(name, sid, a_tones, highlight):
    """三渲二のガラス：色つき・3 段の明暗（くっきり）・ハイライトは縦長の帯 2 本（瓶の丸みに沿って曲がる）"""
    dream = LOOK == "dream"
    light, mid, dark = (DREAM if dream else TOON)[sid]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    # 明暗：瓶の中心から外への向きと、左上からの光（glass_material と同じ考え方）
    center = nt.nodes.new("ShaderNodeVectorMath"); center.operation = "SUBTRACT"
    center.inputs[1].default_value = (0, 0, MID_Z * S)
    link(nt, tc.outputs["Object"], center.inputs[0])
    squash = nt.nodes.new("ShaderNodeVectorMath"); squash.operation = "MULTIPLY"
    squash.inputs[1].default_value = (1, 0.12, 0.45) if IS_STAR else (1, 1, 0.55)
    link(nt, center.outputs["Vector"], squash.inputs[0])
    norm = nt.nodes.new("ShaderNodeVectorMath"); norm.operation = "NORMALIZE"
    link(nt, squash.outputs["Vector"], norm.inputs[0])
    dot = nt.nodes.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = Vector((-1.0, 0.0, 0.3)).normalized()
    link(nt, norm.outputs["Vector"], dot.inputs[0])
    lit_map = nt.nodes.new("ShaderNodeMapRange"); lit_map.inputs["From Min"].default_value = -1.0
    link(nt, dot.outputs["Value"], lit_map.inputs["Value"])
    lit = lit_map.outputs["Result"]

    def ramp3(sock, c0, c1, c2):
        r = nt.nodes.new("ShaderNodeValToRGB")
        cr = r.color_ramp
        if dream:
            # なめらかに：かげ（右）→ 中間 → 明るい面（左）
            cr.interpolation = "EASE"
            cr.elements[0].position = 0.05; cr.elements[0].color = c0
            cr.elements[1].position = 0.42; cr.elements[1].color = c1
            e = cr.elements.new(0.78); e.color = c2
        else:
            cr.interpolation = "CONSTANT"
            cr.elements[0].position = 0.0; cr.elements[0].color = c0
            cr.elements[1].position = 0.2; cr.elements[1].color = c1
            e = cr.elements.new(0.48); e.color = c2
        link(nt, sock, r.inputs["Fac"])
        return r
    tone = ramp3(lit, (*hex_rgb(dark), 1), (*hex_rgb(mid), 1), (*hex_rgb(light), 1))
    a0, a1, a2 = a_tones
    alpha = ramp3(lit, (a0, a0, a0, 1), (a1, a1, a1, 1), (a2, a2, a2, 1))
    a_bw = nt.nodes.new("ShaderNodeRGBToBW"); link(nt, alpha.outputs["Color"], a_bw.inputs[0])

    # ハイライト：瓶の軸のまわりの角度（カメラ正面が 0、左がマイナス）で帯を決める
    sep = nt.nodes.new("ShaderNodeSeparateXYZ"); link(nt, tc.outputs["Object"], sep.inputs[0])
    neg_y = nt.nodes.new("ShaderNodeMath"); neg_y.operation = "MULTIPLY"; neg_y.inputs[1].default_value = -1
    link(nt, sep.outputs["Y"], neg_y.inputs[0])
    ang = nt.nodes.new("ShaderNodeMath"); ang.operation = "ARCTAN2"
    link(nt, sep.outputs["X"], ang.inputs[0]); link(nt, neg_y.outputs[0], ang.inputs[1])
    def band(sock, lo, hi):
        g = nt.nodes.new("ShaderNodeMath"); g.operation = "GREATER_THAN"; g.inputs[1].default_value = lo
        l = nt.nodes.new("ShaderNodeMath"); l.operation = "LESS_THAN"; l.inputs[1].default_value = hi
        link(nt, sock, g.inputs[0]); link(nt, sock, l.inputs[0])
        mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
        link(nt, g.outputs[0], mul.inputs[0]); link(nt, l.outputs[0], mul.inputs[1])
        return mul.outputs[0]
    if IS_STAR:
        # 星は平たいので、左の上半分に斜めの帯（x で決める）
        s1 = band(sep.outputs["X"], -1.25, -0.95)
        s2 = band(sep.outputs["X"], -0.80, -0.70)
    else:
        s1 = band(ang.outputs[0], -1.02, -0.70)
        s2 = band(ang.outputs[0], -0.56, -0.47)
    hz = band(sep.outputs["Z"], TOP_Z * 0.16 * S, TOP_Z * 0.80 * S)
    hz2 = band(sep.outputs["Z"], TOP_Z * 0.44 * S, TOP_Z * 0.74 * S)
    m1 = nt.nodes.new("ShaderNodeMath"); m1.operation = "MULTIPLY"; link(nt, s1, m1.inputs[0]); link(nt, hz, m1.inputs[1])
    m2 = nt.nodes.new("ShaderNodeMath"); m2.operation = "MULTIPLY"; link(nt, s2, m2.inputs[0]); link(nt, hz2, m2.inputs[1])
    hl = nt.nodes.new("ShaderNodeMath"); hl.operation = "MAXIMUM"; link(nt, m1.outputs[0], hl.inputs[0]); link(nt, m2.outputs[0], hl.inputs[1])
    hl_k = nt.nodes.new("ShaderNodeMath"); hl_k.operation = "MULTIPLY"; hl_k.inputs[1].default_value = highlight
    link(nt, hl.outputs[0], hl_k.inputs[0])

    base_col = tone.outputs["Color"]
    if dream:
        # 底のほうは少し濃く（中間の色をまぜて、体積が出るように）
        zf = nt.nodes.new("ShaderNodeMapRange")
        zf.inputs["From Min"].default_value = 0.0
        zf.inputs["From Max"].default_value = TOP_Z * 0.6 * S
        zf.inputs["To Min"].default_value = 0.45
        zf.inputs["To Max"].default_value = 0.0
        link(nt, sep.outputs["Z"], zf.inputs["Value"])
        bottom = nt.nodes.new("ShaderNodeMix"); bottom.data_type = "RGBA"
        bottom.inputs["B"].default_value = (*hex_rgb(mid), 1)
        link(nt, zf.outputs["Result"], bottom.inputs["Factor"]); link(nt, base_col, bottom.inputs["A"])
        base_col = bottom.outputs["Result"]
    white = nt.nodes.new("ShaderNodeMix"); white.data_type = "RGBA"
    white.inputs["B"].default_value = (1, 1, 1, 1)
    link(nt, hl_k.outputs[0], white.inputs["Factor"]); link(nt, base_col, white.inputs["A"])
    a_max = nt.nodes.new("ShaderNodeMath"); a_max.operation = "MAXIMUM"
    link(nt, a_bw.outputs[0], a_max.inputs[0]); link(nt, hl_k.outputs[0], a_max.inputs[1])
    em = nt.nodes.new("ShaderNodeEmission"); link(nt, white.outputs["Result"], em.inputs["Color"])
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    link(nt, a_max.outputs[0], mix.inputs[0]); link(nt, tr.outputs[0], mix.inputs[1]); link(nt, em.outputs[0], mix.inputs[2])
    link(nt, mix.outputs[0], out.inputs["Surface"])
    set_blend(m, cull=not IS_STAR)
    return m


def solid_material(name):
    """側面・影用のべた塗り（色はあとで差し替える）"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    link(nt, em.outputs[0], out.inputs["Surface"])
    return m, em


def look_at(obj, target):
    t = bpy.data.objects.new(obj.name + "-target", None)
    t.location = target
    bpy.context.collection.objects.link(t)
    c = obj.constraints.new("TRACK_TO")
    c.target = t
    c.track_axis = "TRACK_NEGATIVE_Z"
    c.up_axis = "UP_Y"


def area_light(name, loc, size, size_y, energy, target=(0, 0, 1.7)):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.size = size
    data.size_y = size_y
    data.energy = energy
    obj = bpy.data.objects.new(name, data)
    obj.location = loc
    bpy.context.collection.objects.link(obj)
    look_at(obj, target)


def setup_scene():
    sc = bpy.context.scene
    for engine in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            sc.render.engine = engine
            break
        except TypeError:
            continue
    sc.render.film_transparent = True
    sc.render.resolution_x = VW * RES
    sc.render.resolution_y = VH * RES
    sc.render.image_settings.file_format = "WEBP"  # 透過つきで PNG よりずっと軽い
    sc.render.image_settings.quality = 90
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "Standard"
    sc.world = bpy.data.worlds.new("w")  # 真っ黒

    # 明暗を決める光：左上手前から（かげは右側にできる＝側面の押し出しと同じ向き）
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.0
    sun.location = (-5, -6, 7)
    bpy.context.collection.objects.link(sun)
    look_at(sun, (0, 0, 1.5))
    # ハイライト用：左に縦の帯、右に細い帯、上に横の帯
    area_light("key", (-4.6, 0.6, 1.8), 0.16, 7.0, 900)
    # area_light("rim", (4.8, 1.0, 1.4), 0.10, 5.0, 500)
    area_light("top", (-0.8, -2.6, 6.0), 2.4, 0.35, 700, target=(0, 0, 3.0))

    # 輪郭線：外形（シルエット）だけ。切り口のふち（border）は引かない
    sc.render.use_freestyle = True
    sc.render.line_thickness_mode = "ABSOLUTE"
    sc.render.line_thickness = 1.0
    vl = sc.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    ls = fs.linesets[0] if len(fs.linesets) else fs.linesets.new("lines")
    ls.select_by_visibility = True
    ls.visibility = "VISIBLE"
    ls.select_silhouette = True
    ls.select_border = False
    ls.select_crease = False
    lines_col = bpy.data.collections.new("lines")
    sc.collection.children.link(lines_col)
    ls.select_by_collection = True
    ls.collection = lines_col
    if ls.linestyle is None:
        ls.linestyle = bpy.data.linestyles.new("ink")
    ls.linestyle.thickness = LINE_PX
    ls.linestyle.caps = "ROUND"
    # 口と胴のつなぎ目などに出る短い切れ端（線頭）は描かない
    # 口と胴のつなぎ目の短い切れ端は、形のほうで出ないようにする（lip_and_inner）
    ls.linestyle.color = hex_rgb(INK)

    # カメラ：正投影・少し見下ろし。アプリ座標 (160, 235) が画面の中心
    cam_data = bpy.data.cameras.new("cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = VH * S
    cam = bpy.data.objects.new("cam", cam_data)
    bpy.context.collection.objects.link(cam)
    up = Vector((0, math.sin(TILT), math.cos(TILT)))
    view = Vector((0, math.cos(TILT), -math.sin(TILT)))
    center = up * ((BASE_Y - VH / 2) * S)
    cam.location = center - view * 20
    cam.rotation_euler = (math.pi / 2 - TILT, 0, 0)
    cam_data.clip_end = 100
    sc.camera = cam
    return up, view


def keep_half(obj, front):
    """手前半分（カメラ側 = -y）か奥半分だけ残したコピーを作る"""
    dup = obj.copy()
    dup.hide_render = False
    dup.data = obj.data.copy()
    bpy.context.collection.objects.link(dup)  # 半分には線を引かない（線は瓶全体で別に描く）
    bm = bmesh.new()
    bm.from_mesh(dup.data)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, 0), plane_no=(0, 1, 0),
                           clear_inner=front is False, clear_outer=front is True)
    bm.to_mesh(dup.data)
    bm.free()
    return dup


def make_extrusion(jar, up, view):
    """瓶の外形を画面の右下にずらして重ねた「側面」。手前は同じ色の濃いめ、いちばん外は黒"""
    side_mat, side_em = solid_material("side")
    ink_mat, ink_em = solid_material("ink")
    ink_em.inputs["Color"].default_value = (*hex_rgb(INK), 1)
    copies = []
    total = SIDE + EDGE
    for k in range(total, 0, -1):
        d = jar.copy()
        d.data = jar.data
        d.hide_render = False
        bpy.context.collection.objects.link(d)
        # 画面で右に k、下に k（アプリ単位）。奥行きは瓶の厚みより大きく離して、前後が混ざらないように
        d.location = Vector((k * S, 0, 0)) - up * (k * S) + view * (4.0 + k * 3.0)
        d.data = jar.data.copy()
        d.data.materials.clear()
        d.data.materials.append(ink_mat if k > SIDE else side_mat)
        copies.append(d)
    # 瓶そのものの位置に、紙の色で塗りつぶし（側面が透けて見えないように）
    fill = jar.copy()
    fill.data = jar.data.copy()
    fill.hide_render = False
    bpy.context.collection.objects.link(fill)
    fill.location = view * 3.0  # 瓶（奥行き約 2.6）より完全に後ろ、側面より前
    paper_mat, paper_em = solid_material("paper")
    paper_em.inputs["Color"].default_value = (*hex_rgb("#FFFDF6"), 1)
    fill.data.materials.clear()
    fill.data.materials.append(paper_mat)
    copies.append(fill)
    return copies, side_em


def project(x, y, z):
    """Blender 座標（アプリ単位）→ アプリの画面座標"""
    v = y * math.sin(TILT) + z * math.cos(TILT)
    return [round(160 + x, 2), round(BASE_Y - v, 2)]


def convex_hull(pts):
    pts = sorted(set(map(tuple, pts)))

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower, upper = [], []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    return [list(p) for p in lower[:-1] + upper[:-1]]


def densify(pts, step=1.0):
    out = []
    for (r0, z0), (r1, z1) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(r1 - r0, z1 - z0) / step))
        out += [(r0 + (r1 - r0) * k / n, z0 + (z1 - z0) * k / n) for k in range(n)]
    out.append(pts[-1])
    return out


def svg_lines(path):
    """
    輪郭線を計算で SVG にする（Freestyle だと口と胴のつなぎ目に切れ端が出るため）。
    回転体の表面の点をたくさん画面に投影し、行ごとの左右の端をつないで外形にする。
    ＋ 口の穴（楕円）と、ドーナツの口の下の線（手前半分）。太さはどこも同じ。
    """
    pts = densify([p for p in OUTER if p[0] > 0])
    for cr, cz, rad in LIP_RINGS:
        pts += [(cr + rad * math.cos(2 * math.pi * k / 96), cz + rad * math.sin(2 * math.pi * k / 96)) for k in range(96)]
    rows = {}
    for r, z in pts:
        for k in range(720):
            a = 2 * math.pi * k / 720
            x, y = project(r * math.cos(a), r * math.sin(a), z)
            key = round(y * 2)
            lo, hi = rows.get(key, (x, x))
            rows[key] = (min(lo, x), max(hi, x))
    keys = sorted(rows)
    left = [(rows[k][0], k / 2) for k in keys]
    right = [(rows[k][1], k / 2) for k in reversed(keys)]

    def soften(line, n=3):
        out = []
        for i in range(len(line)):
            seg = line[max(0, i - n): i + n + 1]
            out.append((sum(p[0] for p in seg) / len(seg), line[i][1]))
        return out
    ring = soften(left) + soften(right)
    d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in ring[::2]) + " Z"
    extra = []
    for cr, cz, rad in LIP_RINGS:
        # 口の穴：ドーナツの上の内側の楕円（全部）
        ri, zi = cr - rad * 0.55, cz + rad * 0.82
        cx, cy = project(0, 0, zi)
        extra.append(f'<ellipse cx="{cx:.1f}" cy="{cy:.1f}" rx="{ri:.1f}" ry="{ri * math.sin(TILT):.1f}"/>')
        # ドーナツの下の線：手前半分の弧（左端 → 手前 → 右端）
        ro, zo = cr + rad * 0.86, cz - rad * 0.5
        arc_pts = [project(ro * math.cos(a), -ro * abs(math.sin(a)), zo) for a in [math.pi * k / 60 for k in range(61)]]
        extra.append('<path d="M' + " L".join(f"{x:.1f},{y:.1f}" for x, y in arc_pts) + '"/>')
    sw = LINE_PX / RES
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {VW} {VH}">'
           f'<g fill="none" stroke="{INK}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round">'
           f'<path d="{d}"/>{"".join(extra)}</g></svg>')
    with open(path, "w") as f:
        f.write(svg)


def main():
    os.makedirs(OUT, exist_ok=True)
    clear_scene()
    up, view = setup_scene()
    jar = star_mesh("jar") if IS_STAR else spin_profile("jar", OUTER + INNER, rings=LIP_RINGS)
    jar.hide_render = True
    extrusion, side_em = make_extrusion(jar, up, view)
    sc = bpy.context.scene
    for sid in WANT:
        glass_hex, shade_hex = STYLES[sid]
        side_em.inputs["Color"].default_value = (*hex_rgb(shade_hex), 1)
        for part, front, a_lit, a_shade, highlight in (
            ("back", False, 0.22, 1.0, 0.0),  # 奥：明るい面はほぼ白、かげは重く
            ("front", True, 0.06, 0.06, 1.0),  # 手前：薄いまま。かげは奥のレイヤーだけで描く（縁が二重にならないように）
        ):
            for e in extrusion:
                e.hide_render = front  # 側面と塗りつぶしは奥のレイヤーだけ
            half = keep_half(jar, front)
            half.data.materials.clear()
            if LOOK in ("toon", "dream"):
                # 奥：色つきの 3 段（かげは濃く）。手前：うすく、ハイライトだけはっきり
                tones = ((0.92, 0.75, 0.55) if LOOK == "dream" else (0.95, 0.72, 0.5)) if not front else (0.1, 0.1, 0.1)
                mat = toon_material(f"toon-{sid}-{part}", sid, tones, 1.0 if front else 0.0)
            else:
                mat = glass_material(f"glass-{sid}-{part}", glass_hex, shade_hex, a_lit, a_shade, highlight)
            half.data.materials.append(mat)
            sc.render.filepath = os.path.join(OUT, f"{PREFIX}-{sid}-{part}.webp")
            bpy.ops.render.render(write_still=True)
            bpy.data.objects.remove(half, do_unlink=True)
        print("rendered", sid)

    # 輪郭線だけのレイヤー（全スタイル共通）：瓶全体を見えない材質にして、Freestyle の線だけ描く
    for e in extrusion:
        e.hide_render = True
    outline = jar.copy()
    outline.data = jar.data.copy()
    outline.hide_render = False
    bpy.data.collections["lines"].objects.link(outline)
    clear_mat = bpy.data.materials.new("clear")
    clear_mat.use_nodes = True
    cnt = clear_mat.node_tree
    cnt.nodes.clear()
    link(cnt, cnt.nodes.new("ShaderNodeBsdfTransparent").outputs[0], cnt.nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
    set_blend(clear_mat)
    outline.data.materials.clear()
    outline.data.materials.append(clear_mat)
    if LIP_RINGS and not IS_STAR:
        # 厚い口の瓶：輪郭線は計算で SVG に（Freestyle の切れ端が出ないように）
        svg_lines(os.path.join(OUT, f"{PREFIX}-lines.svg"))
    else:
        sc.render.filepath = os.path.join(OUT, f"{PREFIX}-lines.webp")
        bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(outline, do_unlink=True)

    if IS_STAR:
        print("done (star: 物理の線はあとで)", OUT)
        return
    left = [project(-r, 0, z) for r, z in WALL_INNER]
    right = [project(r, 0, z) for r, z in reversed(WALL_INNER)]
    ring = []
    for r, z in OUTER:
        for k in range(72):
            a = 2 * math.pi * k / 72
            ring.append(project(r * math.cos(a), r * math.sin(a), z))
    with open(os.path.join(OUT, f"{PREFIX}.json"), "w") as f:
        json.dump({
            "viewBox": [VW, VH],
            "wallLeft": left,
            "wallRight": right,
            "rimY": project(0, 0, TOP_Z)[1],
            "silhouette": convex_hull(ring),
            "styles": {k: {"glass": v[0], "shade": v[1]} for k, v in STYLES.items()},
        }, f)
    print("done", OUT)


main()
