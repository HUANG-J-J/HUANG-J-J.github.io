"""把一条 X 长帖变成文章源稿，再手动看一眼、改标题，然后生成。

  python tools/add_post.py https://x.com/JJBondBuilds/status/123 my-slug "文章标题" "English title"
"""
import json
import re
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
url, slug, title = sys.argv[1:4]
title_en = sys.argv[4] if len(sys.argv) > 4 else title
out = ROOT / "_content/posts" / f"{slug}.md"
if out.exists():
    sys.exit(f"{out} 已存在，不覆盖")


def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read()


tid = re.search(r"status/(\d+)", url)[1]
t = json.loads(get(f"https://api.fxtwitter.com/JJBondBuilds/status/{tid}"))["tweet"]
day = parsedate_to_datetime(t["created_at"]).astimezone(timezone(timedelta(hours=8)))
bold = {chr(0x1D7EC + i): str(i) for i in range(10)}
blocks, prev = [], ""
for line in t["text"].split("\n"):
    line = "".join(bold.get(c, c) for c in line.strip())
    if not line:
        continue
    kind = "p"
    if m := re.match(r"^(\d)\ufe0f?\u20e3\s*(.+)", line):
        kind, line = "h", f"## {m[1]} | {m[2]}"
    elif m := re.match(r"^[•·]\s*(.+)", line):
        kind, line = "li", f"- {m[1]}"
    elif re.fullmatch(r"[—-]{3,}", line):
        line = "---"
    if blocks and not (kind == prev == "li"):
        blocks.append("")
    blocks.append(line)
    prev = kind
for i, p in enumerate((t.get("media") or {}).get("photos") or [], 1):
    name = f"{slug}-{i}.jpg"
    (ROOT / "_content/img" / name).write_bytes(get(p["url"]))
    blocks += ["", f"![图 {i}]({name})"]
out.write_text(f"title: {title}\ntitle_en: {title_en}\ndate: {day:%Y-%m-%d}\nsource: https://x.com/JJBondBuilds/status/{tid}\n\n"
               + "\n".join(blocks) + "\n", encoding="utf-8", newline="\n")
print(out)
