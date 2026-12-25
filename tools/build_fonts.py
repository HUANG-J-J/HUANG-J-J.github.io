"""按页面实际用到的字生成字体子集（woff2，保留可变字重轴）。

改了页面文字后重跑：
  .tools/venv/Scripts/python.exe tools/build_fonts.py
源字体放在 .tools/src/（不进仓库）：
  NotoSansSC.ttf   https://github.com/google/fonts/raw/main/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf
  Bricolage.ttf    https://github.com/google/fonts/raw/main/ofl/bricolagegrotesque/BricolageGrotesque%5Bopsz%2Cwdth%2Cwght%5D.ttf
"""
from pathlib import Path
from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
PAGES = ["index.html", "404.html", "assets/home.js", "assets/research3d.js"]
ASCII = "".join(chr(c) for c in range(0x20, 0x7F))
EXTRA = "，。、：；？！“”‘’（）《》—…·▶←→×＊％"

def build(src, out, text):
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    font = subset.load_font(str(ROOT / ".tools/src" / src), opts)
    s = subset.Subsetter(opts)
    s.populate(text=text)
    s.subset(font)
    subset.save_font(font, str(ROOT / "assets/fonts" / out), opts)
    print(out, (ROOT / "assets/fonts" / out).stat().st_size // 1024, "KB,", len(set(text)), "chars")

text = "".join((ROOT / p).read_text(encoding="utf-8") for p in PAGES)
cjk = {ch for ch in text if ord(ch) > 0x7F}
build("NotoSansSC.ttf", "sans.woff2", "".join(sorted(cjk)) + ASCII + EXTRA)
build("Bricolage.ttf", "display.woff2", ASCII + "’“”—…")
