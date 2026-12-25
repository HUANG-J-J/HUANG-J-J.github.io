"""把 _content/posts/*.md 生成文章页，并更新首页列表、/posts/、feed.xml、sitemap.xml。

  .tools/venv/Scripts/python.exe tools/build_posts.py

源稿开头几行是 title / title_en / date / source，空一行后是正文。写法：
  ## 1 | 小标题     - 列表     > 引文或提示词     $ 公式     ![说明](图片名)     **加粗**     ---
图片放 _content/img/。每篇文章只打包自己用到的字，首页字体不会跟着变大。
"""
import html
import re
from pathlib import Path

from fontTools import subset
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://jjbond.space"
SRC = ROOT / "_content/posts"
IMG = ROOT / "_content/img"
OUT = ROOT / "posts"
HOME_COUNT = 5
ASCII = "".join(chr(c) for c in range(0x20, 0x7F))
X_ICON = re.search(r'aria-label="X @JJBondBuilds">(<svg.*?</svg>)', (ROOT / "index.html").read_text(encoding="utf-8"), re.S)[1]
GH_ICON = re.search(r'aria-label="GitHub Huang-J-J">(<svg.*?</svg>)', (ROOT / "index.html").read_text(encoding="utf-8"), re.S)[1]


def inline(s):
    s = html.escape(s, quote=False)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    return re.sub(r"https?://[^\s<，。）]+", lambda m: f'<a href="{m[0]}">{re.sub(r"^https?://", "", m[0])}</a>', s)


def picture(name, alt, dest):
    im = Image.open(IMG / name).convert("RGB")
    if im.width > 1600:
        im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)
    out = Path(name).stem + ".webp"
    im.save(dest / out, quality=86, method=6)
    tall = ' class="tall"' if im.height > im.width else ""
    return (f'<figure{tall}><a href="{out}"><img src="{out}" alt="{html.escape(alt)}" '
            f'width="{im.width}" height="{im.height}" loading="lazy" decoding="async"></a></figure>')


def body(text, dest):
    out, items, eq = [], [], []

    def flush():
        if items:
            out.append("<ul>" + "".join(f"<li>{i}</li>" for i in items) + "</ul>")
            items.clear()
        if eq:
            out.append('<p class="eq">' + "<br>".join(eq) + "</p>")
            eq.clear()

    for line in text.split("\n"):
        line = line.strip()
        if line.startswith("- "):
            items.append(inline(line[2:]))
            continue
        if line.startswith("$ "):
            eq.append(html.escape(line[2:], quote=False))
            continue
        flush()
        if not line:
            continue
        if m := re.match(r"## (?:(\d+) \| )?(.+)", line):
            num = f"<span>{m[1]}</span>" if m[1] else ""
            out.append(f"<h2>{num}{inline(m[2])}</h2>")
        elif m := re.match(r"!\[(.*?)\]\((.+?)\)", line):
            out.append(picture(m[2], m[1], dest))
        elif line.startswith("> "):
            out.append(f"<blockquote><p>{inline(line[2:])}</p></blockquote>")
        elif line == "---":
            out.append("<hr>")
        else:
            out.append(f"<p>{inline(line)}</p>")
    flush()
    return "\n".join(out)


def font(text, dest):
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.notdef_outline = True
    f = subset.load_font(str(ROOT / ".tools/src/NotoSansSC.ttf"), opts)
    s = subset.Subsetter(opts)
    s.populate(text=text + ASCII)
    s.subset(f)
    subset.save_font(f, str(dest / "font.woff2"), opts)


def page(title, desc, path, main, og, dest, kind="article", extra=""):
    doc = f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{html.escape(title)} · JJBond</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{SITE}{path}">
<meta property="og:type" content="{kind}">
<meta property="og:site_name" content="JJBond">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:image" content="{SITE}{og}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@JJBondBuilds">
<meta name="theme-color" content="#ECEDEE" media="(prefers-color-scheme:light)">
<meta name="theme-color" content="#121316" media="(prefers-color-scheme:dark)">{extra}
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icon-180.png">
<link rel="alternate" type="application/rss+xml" title="JJBond" href="/feed.xml">
<link rel="preload" href="{path}font.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/post.css">
<style>@font-face{{font-family:"JJ Text";src:url("{path}font.woff2") format("woff2");font-weight:100 900;font-display:swap}}</style>
</head>
<body class="read">
<a class="skip" href="#main">跳到正文</a>
<div class="wrap">
  <header class="top">
    <a class="mark" href="/" translate="no">JJBond</a>
    <nav aria-label="主导航">
      <a href="/posts/" aria-current="{'page' if path == '/posts/' else 'true'}">文章</a>
      <a href="/#work">作品</a>
      <a href="/#research">研究</a>
      <a href="/#about">关于</a>
      <a class="ico" href="https://x.com/JJBondBuilds" aria-label="X @JJBondBuilds">{X_ICON}</a>
      <a class="ico" href="https://github.com/HUANG-J-J" aria-label="GitHub Huang-J-J">{GH_ICON}</a>
    </nav>
  </header>
  <main id="main">
{main}
  </main>
  <footer class="foot"><span>© 2026 JJBond</span></footer>
</div>
</body>
</html>
"""
    (dest / "index.html").write_text(doc, encoding="utf-8", newline="\n")
    font("".join(sorted({c for c in re.sub(r"<(style|svg).*?</\1>|<[^>]+>", "", doc, flags=re.S) if ord(c) > 0x7F})), dest)


def dot(d):
    return d.replace("-", ".")


def row(p, en=False):
    t = html.escape(p["title"])
    if en:
        t = f'<span class="zh-only">{t}</span><span class="en-only">{html.escape(p["title_en"])}</span>'
    return (f'<li><a href="/posts/{p["slug"]}/"><time datetime="{p["date"]}">{dot(p["date"])}</time>'
            f'<span class="t" style="view-transition-name:p-{p["slug"]}">{t}</span></a></li>')


def main():
    posts = []
    for f in SRC.glob("*.md"):
        head, text = f.read_text(encoding="utf-8").split("\n\n", 1)
        p = dict(l.split(":", 1) for l in head.splitlines())
        p = {k: v.strip() for k, v in p.items()}
        p.update(slug=f.stem, text=text)
        lines = [l for l in text.split("\n") if l and l[0] not in "#->!$"]
        p["desc"] = " ".join(lines[:3])[:110]
        posts.append(p)
    posts.sort(key=lambda p: p["date"], reverse=True)

    for i, p in enumerate(posts):
        dest = OUT / p["slug"]
        dest.mkdir(parents=True, exist_ok=True)
        src = f'<a class="src" href="{p["source"]}">{X_ICON}原帖</a>' if p["source"] else ""
        near = "".join(f'<a class="{c}" href="/posts/{q["slug"]}/"><small>{n}</small><span>{html.escape(q["title"])}</span></a>'
                       for c, n, q in (("newer", "更新", posts[i - 1] if i else None),
                                       ("older", "更早", posts[i + 1] if i + 1 < len(posts) else None)) if q)
        art = f"""<article class="post">
<header><h1 style="view-transition-name:p-{p['slug']}">{html.escape(p['title'])}</h1>
<p class="meta"><time datetime="{p['date']}">{dot(p['date'])}</time>{src}</p></header>
<div class="prose">
{body(p['text'], dest)}
</div>
</article>
<nav class="near" aria-label="相邻文章">{near}</nav>"""
        page(p["title"], p["desc"], f"/posts/{p['slug']}/", art, f"/posts/{p['slug']}/og.jpg", dest,
             extra=f'\n<meta property="article:published_time" content="{p["date"]}">')

    page("文章", "JJBond 写的东西", "/posts/",
         '<section class="all"><h1>文章</h1><ul class="posts">' + "\n".join(map(row, posts)) + "</ul></section>",
         "/assets/og.jpg", OUT, "website")

    home = ROOT / "index.html"
    s = home.read_text(encoding="utf-8")
    rows = "\n".join("      " + row(p, True) for p in posts[:HOME_COUNT])
    more = ('\n      <li class="more"><a href="/posts/"><span class="zh-only">全部</span><span class="en-only">All</span></a></li>'
            if len(posts) > HOME_COUNT else "")
    s, n = re.subn(r"(<!-- posts -->).*?(\s*<!-- /posts -->)", lambda m: m[1] + "\n" + rows + more + m[2], s, flags=re.S)
    assert n == 1, "首页缺少 <!-- posts --> 标记"
    home.write_text(s, encoding="utf-8", newline="\n")

    items = "".join(f"<item><title>{html.escape(p['title'])}</title><link>{SITE}/posts/{p['slug']}/</link>"
                    f"<guid>{SITE}/posts/{p['slug']}/</guid><pubDate>{rfc(p['date'])}</pubDate>"
                    f"<description>{html.escape(p['desc'])}</description></item>\n" for p in posts)
    (ROOT / "feed.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>JJBond</title><link>{SITE}/</link>'
        f"<description>一个人的 AI 工作室</description><language>zh-CN</language>\n{items}</channel></rss>\n", encoding="utf-8", newline="\n")
    urls = ["/", "/posts/"] + [f"/posts/{p['slug']}/" for p in posts]
    (ROOT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"<url><loc>{SITE}{u}</loc></url>\n" for u in urls) + "</urlset>\n", encoding="utf-8", newline="\n")
    for p in posts:
        d = OUT / p["slug"]
        print(p["date"], p["slug"], (d / "font.woff2").stat().st_size // 1024, "KB 字体", "" if (d / "og.jpg").exists() else "（缺 og.jpg，跑 tools/make_og.py）")


def rfc(d):
    from datetime import datetime, timezone
    from email.utils import format_datetime
    return format_datetime(datetime.fromisoformat(d).replace(tzinfo=timezone.utc))


if __name__ == "__main__":
    main()
