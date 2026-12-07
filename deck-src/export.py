# 슬라이드와 대본을 인쇄용 HTML 두 개로 만든다. (Edge로 각각 PDF로 찍는다)
import base64, io, json, re

root = "deck/project/"
idx = json.load(io.open(root + "deck.json", encoding="utf-8"))
css = io.open(root + "deck.css", encoding="utf-8").read()
font = idx["faces"]["ibm-plex-sans-kr"]["href"]
blob = {
    "97627b70ed477d3da0389cd9effd0430": "home",
    "e3be59df7b882d3cc0d541b91b0c7e41": "detail",
    "76e2213576a7e3dc88b43daf25ccb36e": "scanning",
    "31e666a270af40323a938d7f5209f0df": "scan",
    "5645647ee8d745ae1a19ac03a8326bad": "result",
    "52f68a14b2195eb3f7220ef660c25def": "result2",
}


def img(m):
    data = open("shots/%s.jpg" % blob[m.group(1)], "rb").read()
    return "data:image/jpeg;base64," + base64.b64encode(data).decode()


slides, notes = "", []
for n, i in enumerate(idx["order"], 1):
    h = io.open(root + "slides/%s.html" % i, encoding="utf-8").read()
    title = re.search(r"<h[12][^>]*>(.*?)</h[12]>", h, re.S).group(1).replace("<br>", " ")
    note = re.search(r"<aside>(.*?)</aside>", h, re.S).group(1).strip()
    notes.append((n, title, note))
    slides += '<div class="wrap">' + re.sub(r"/_blob/([0-9a-f]{32})", img, h) + "</div>\n"

deck_css = """
@page { size: 1920px 1080px; margin: 0 }
* { margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact }
html, body { width: 1920px }
body { font: 32px/1.2 sans-serif }
.wrap { width: 1920px; height: 1080px; overflow: hidden; page-break-after: always; break-after: page }
.wrap > section { width: 1920px; height: 1080px; overflow: hidden; box-sizing: border-box; position: relative; isolation: isolate }
aside { display: none }
p, li, h1, h2, h3 { overflow-wrap: break-word }
x-shape { display: block; border-radius: 50% }
img { display: block }
"""
io.open("deck_print.html", "w", encoding="utf-8").write(
    '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="%s"><style>%s</style><style>%s</style>%s'
    % (font, deck_css, css, slides)
)

# 대본: 휴대폰 화면 비율의 쪽에 한 장씩, 한 문장을 한 줄 단락으로.
script_css = """
@page { size: 90mm 160mm; margin: 9mm 8mm 10mm }
* { margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact }
body { font-family: 'IBM Plex Sans KR', sans-serif; color: #1A1C20; word-break: keep-all }
.page { page-break-after: always; break-after: page }
.no { font-size: 10pt; font-weight: 600; color: #B84A00 }
.title { font-size: 12.5pt; font-weight: 700; line-height: 1.35; margin-top: 1.5mm; padding-bottom: 3.5mm; border-bottom: 0.5mm solid #1A1C20 }
.line { font-size: 14.5pt; line-height: 1.62; margin-top: 4mm }
"""
pages = ""
for n, title, note in notes:
    lines = re.split(r"(?<=[.?!])\s+", note)
    pages += '<div class="page"><p class="no">%d / %d</p><p class="title">%s</p>%s</div>\n' % (
        n, len(notes), title, "".join('<p class="line">%s</p>' % l for l in lines))
io.open("script_print.html", "w", encoding="utf-8").write(
    '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="%s"><style>%s</style>%s' % (font, script_css, pages)
)
print("built")
