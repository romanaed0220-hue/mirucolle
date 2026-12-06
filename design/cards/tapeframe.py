import random, sys
from PIL import Image
S, P = sys.argv[1], sys.argv[2]
random.seed(7)
L = 200  # 画像のテープの長さ（px、CSS では --tu * 1.25）
imgs = {}
for i in range(6):
    t = Image.open(f'{S}/cards/tapeprev{i}.png'); t = t.resize((L, round(L * t.height / t.width)), Image.LANCZOS)
    for o in 'hv':
        ang = random.uniform(-6, 6) + (90 if o == 'v' else 0)
        r = t.rotate(ang, expand=True, resample=Image.BICUBIC); r = r.crop(r.getbbox())
        r.save(f'{P}/src/assets/cards/tp{i}{o}.webp', quality=86)
        imgs[f'{i}{o}'] = r.size
# 並べ方：上下 3 本、左右 6 本。となりが同じ柄にならないように
order = [0, 1, 2, 3, 4, 5]
def seq(n, start):
    return [order[(start + k * 5) % 6] for k in range(n)]  # 5 とびで 6 色を回す
layers = []
def add(i, o, x, y):
    w, h = imgs[f'{i}{o}']
    k = 1.25 / L  # 画像 px → --tu
    layers.append((f'url(../assets/cards/tp{i}{o}.webp)', f'{x} {y}', f'calc(var(--tu) * {w * k:.3f}) auto'))
j = lambda: random.uniform(-0.05, 0.05)
def off(v):  # --tu 単位のずれ
    return f'calc(var(--tu) * {v:.3f})'
for side, n, st in (('top', 3, 0), ('bottom', 3, 3), ('left', 6, 1), ('right', 6, 4)):
    for k, i in enumerate(seq(n, st)):
        p = f'{k / (n - 1) * 100:.1f}%'
        d = off(random.uniform(-0.04, 0.06))
        if side == 'top': add(i, 'h', f'left {p}', f'top {d}')
        if side == 'bottom': add(i, 'h', f'left {p}', f'bottom {d}')
        if side == 'left': add(i, 'v', f'left {d}', f'top {p}')
        if side == 'right': add(i, 'v', f'right {d}', f'top {p}')
random.shuffle(layers)  # 重なりの順番もばらばらに
css = '.cs-tape::after { inset: 0;\n  background-image: ' + ',\n    '.join(l[0] for l in layers) + ';\n  background-position: ' + ', '.join(l[1] for l in layers) + ';\n  background-size: ' + ', '.join(l[2] for l in layers) + ';\n  background-repeat: no-repeat; }\n'
open(f'{S}/cards/tapeframe.css', 'w').write(css)
print(len(layers), 'layers')
