# テープどめのカード（.cs-tape）の絵と CSS を作る。
# 使い方: python tapeframe.py <テープ画像のあるフォルダ（tapeprev0-5.png）> <リポジトリ>
# 1 本ずつ別の画像にして、となりどうしで左右反対に 3〜8° 傾ける。出力の CSS は screens.css の .cs-tape::after に貼る
import random, sys
from PIL import Image
SRC, P = sys.argv[1], sys.argv[2]
random.seed(11)
L = 200    # 画像のテープの長さ（px）。CSS では --tu * 1.25
K = 1.25 / L
tapes = []
for i in range(6):
    t = Image.open(f'{SRC}/tapeprev{i}.png')
    tapes.append(t.resize((L, round(L * t.height / t.width)), Image.LANCZOS))

def seq(n, start):  # となりが同じ柄にならないように、5 とびで 6 柄を回す
    return [(start + k * 5) % 6 for k in range(n)]

layers, n_img, sign = [], 0, 1
for side, n, st in (('top', 3, 0), ('right', 6, 4), ('bottom', 3, 3), ('left', 6, 1)):
    for k, i in enumerate(seq(n, st)):
        sign = -sign
        ang = sign * random.uniform(3, 8) + (90 if side in ('left', 'right') else 0)
        r = tapes[i].rotate(ang, expand=True, resample=Image.BICUBIC); r = r.crop(r.getbbox())
        name = f'tp{n_img:02d}.webp'; n_img += 1
        r.save(f'{P}/src/assets/cards/{name}', quality=86)
        p = f'{k / (n - 1) * 100:.1f}%'
        d = f'calc(var(--tu) * {random.uniform(-0.04, 0.06):.3f})'
        pos = {'top': f'left {p} top {d}', 'bottom': f'left {p} bottom {d}', 'left': f'left {d} top {p}', 'right': f'right {d} top {p}'}[side]
        layers.append((f'url(../assets/cards/{name})', pos, f'calc(var(--tu) * {r.width * K:.3f}) auto'))
random.shuffle(layers)  # 重なりの順番もばらばらに
css = ('.cs-tape::after { inset: 0;\n  background-image: ' + ',\n    '.join(l[0] for l in layers)
       + ';\n  background-position: ' + ', '.join(l[1] for l in layers)
       + ';\n  background-size: ' + ', '.join(l[2] for l in layers) + ';\n  background-repeat: no-repeat; }\n')
print(css)
