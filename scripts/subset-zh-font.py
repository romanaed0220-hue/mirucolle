# -*- coding: utf-8 -*-
"""源柔黒体（Resource Han Rounded CN）をアプリで使う字だけに削る。
使い方: pip install fonttools brotli; python3 scripts/subset-zh-font.py <RHR-CN の ttf があるフォルダ>
字表＝src の全ファイルに出てくる字＋GB2312 一級＋ASCII。中国語の文言を足したら実行し直す。"""
import glob, subprocess, sys, tempfile
chars = set(chr(c) for c in range(0x20, 0x7f))
chars |= set("，。、！？：；“”‘’（）《》【】…—～·「」『』〜・％＋－×÷＝0123456789")
for f in glob.glob('src/**/*.ts*', recursive=True):
    chars |= set(open(f, encoding='utf-8').read())
for hi in range(0xB0, 0xD8):
    for lo in range(0xA1, 0xFF):
        try: chars.add(bytes([hi, lo]).decode('gb2312'))
        except Exception: pass
chars = {c for c in chars if c.isprintable()}
src_dir = sys.argv[1]
with tempfile.NamedTemporaryFile("w", encoding="utf-8", suffix=".txt", delete=False) as f:
    f.write("".join(sorted(chars)))
for w in ("Regular", "Bold", "Heavy"):
    subprocess.run(["pyftsubset", f"{src_dir}/ResourceHanRoundedCN-{w}.ttf", f"--text-file={f.name}", "--flavor=woff2",
                    "--layout-features=*", f"--output-file=src/assets/fonts/rhr-cn-{w}.woff2"], check=True)
print(len(chars), "chars")
