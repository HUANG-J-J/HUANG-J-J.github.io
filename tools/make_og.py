"""生成分享卡片（X、微信里贴链接时的大图）和 180px 图标。只补缺的；--all 全部重做。

  D:/AI/tools/playwright/venv/Scripts/python.exe tools/make_og.py
"""
import html
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
FONT = (ROOT / ".tools/src/NotoSansSC.ttf").as_uri()
DISP = (ROOT / ".tools/src/Bricolage.ttf").as_uri()
CARD = """<!doctype html><meta charset="utf-8"><style>
@font-face{{font-family:S;src:url({font});font-weight:100 900}}@font-face{{font-family:D;src:url({disp});font-weight:200 800;font-stretch:75% 100%}}
*{{box-sizing:border-box;margin:0}}body{{width:1200px;height:630px;background:#ECEDEE radial-gradient(rgba(23,23,26,.13) 1.3px,transparent 1.8px) 0 0/28px 28px;color:#17171A;font-family:S;padding:72px 80px;display:flex;flex-direction:column;justify-content:space-between}}
h1{{font-size:{size}px;font-weight:900;line-height:1.16;letter-spacing:-.01em;text-wrap:balance;word-break:keep-all;overflow-wrap:anywhere}}
p{{font:800 38px/1 D;font-stretch:80%;display:flex;align-items:center;gap:20px}}p::before{{content:"";width:52px;height:4px;background:#F2542D}}</style>
<h1>{title}</h1><p>JJBond</p>"""
force = "--all" in sys.argv
jobs = [(ROOT / "assets/og.jpg", "我欲穿花寻路，<br>直入白云深处。")]
for f in (ROOT / "_content/posts").glob("*.md"):
    t = re.search(r"^title: (.+)$", f.read_text(encoding="utf-8"), re.M)[1]
    jobs.append((ROOT / "posts" / f.stem / "og.jpg", html.escape(t)))
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    pg = b.new_page(viewport={"width": 1200, "height": 630})
    tmp = ROOT / ".archive/og.html"
    for out, title in jobs:
        if out.exists() and not force:
            continue
        n = len(re.sub("<.*?>", "", title))
        tmp.write_text(CARD.format(font=FONT, disp=DISP, title=title, size=112 if n <= 14 else 100), encoding="utf-8")
        pg.goto(tmp.as_uri())
        pg.evaluate("document.fonts.ready")
        pg.screenshot(path=str(out), type="jpeg", quality=88)
        print(out.relative_to(ROOT))
    icon = ROOT / "assets/icon-180.png"
    if force or not icon.exists():
        pg.set_viewport_size({"width": 180, "height": 180})
        svg = (ROOT / "assets/icon.svg").read_text().replace('rx="15"', "")
        pg.set_content(f"<style>body{{margin:0}}svg{{display:block;width:180px}}</style>{svg}")
        pg.screenshot(path=str(icon))
    b.close()
