# 슬라이드 파일에서 치수 측정용 미리보기와 대본.md를 다시 만든다.
import io, json, re

root = "deck/project/"
idx = json.load(io.open(root + "deck.json", encoding="utf-8"))
css = io.open(root + "deck.css", encoding="utf-8").read()
base = """* { margin: 0 } body { font: 32px/1.2 sans-serif; background:#888; }
.wrap{width:1920px;height:1080px;margin:0 0 40px 0;}
.wrap > section { width: 1920px !important; height: 1080px !important; overflow: hidden !important; box-sizing: border-box !important; position: relative; isolation: isolate }
aside{display:none!important}
p, li, h1, h2, h3 { overflow-wrap: break-word; }
x-shape{display:block;border-radius:50%}
img{display:block}
"""
PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="
body = ""
out = ["# 당근 안심 스캐너 발표 대본\n"]
for n, i in enumerate(idx["order"], 1):
    h = io.open(root + "slides/%s.html" % i, encoding="utf-8").read()
    body += '<div class="wrap">' + re.sub(r'src="/_blob/[0-9a-f]{32}" alt="[^"]*"', 'src="%s"' % PIXEL, h) + "</div>\n"
    t = re.search(r"<h[12][^>]*>(.*?)</h[12]>", h, re.S).group(1).replace("<br>", " ")
    a = re.search(r"<aside>(.*?)</aside>", h, re.S).group(1).strip()
    out.append("## %d. %s\n\n%s\n" % (n, t, a))
html = '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="%s"><style>%s</style><style>%s</style>%s' % (
    idx["faces"]["ibm-plex-sans-kr"]["href"], base, css, body)
io.open("preview_all.html", "w", encoding="utf-8").write(html)
io.open("대본.md", "w", encoding="utf-8").write("\n".join(out))
print("built")
