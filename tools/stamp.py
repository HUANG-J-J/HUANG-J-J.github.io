"""给页面里引用的 CSS/JS 加版本号（?v=时间戳），避免浏览器用缓存里的旧文件配新页面。
每次改完、提交前跑一次：
  .tools/venv/Scripts/python.exe tools/stamp.py
"""
import re
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
v = time.strftime("%Y%m%d%H%M")
for p in [ROOT / "index.html", ROOT / "404.html", *sorted((ROOT / "posts").rglob("index.html"))]:
    page = p.relative_to(ROOT).as_posix()
    s = p.read_text(encoding="utf-8")
    s2 = re.sub(r'((?:href|src)="/?assets/(?!vendor/)[^"?]+\.(?:css|js))(?:\?v=\d+)?"', rf'\1?v={v}"', s)
    p.write_text(s2, encoding="utf-8", newline="\n")
    print(page, len(re.findall(r"\?v=" + v, s2)), "refs ->", v)
