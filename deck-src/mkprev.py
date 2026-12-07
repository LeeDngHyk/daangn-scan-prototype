import io,json,re,sys
root='deck/project/'
idx=json.load(io.open(root+'deck.json',encoding='utf-8'))
css=io.open(root+'deck.css',encoding='utf-8').read()
blob={'97627b70ed477d3da0389cd9effd0430':'home','e3be59df7b882d3cc0d541b91b0c7e41':'detail','76e2213576a7e3dc88b43daf25ccb36e':'scanning','31e666a270af40323a938d7f5209f0df':'scan','5645647ee8d745ae1a19ac03a8326bad':'result','52f68a14b2195eb3f7220ef660c25def':'result2'}
import base64
def img(m):
    b=base64.b64encode(open('shots/%s.jpg'%blob[m.group(1)],'rb').read()).decode()
    return 'data:image/jpeg;base64,'+b
base='''* { margin: 0 } body { font: 32px/1.2 sans-serif; background:#888; }
.wrap{width:1920px;height:1080px;margin:0 0 40px 0;}
.wrap > section { width: 1920px !important; height: 1080px !important; overflow: hidden !important; box-sizing: border-box !important; position: relative; isolation: isolate }
aside{display:none!important}
p, li, h1, h2, h3 { overflow-wrap: break-word; }
x-shape{display:block;border-radius:50%}
body{zoom:0.42}
'''
order=idx['order']
for n,(a,b) in enumerate([(0,3),(3,6),(6,9),(9,11)]):
    body=''
    for i in order[a:b]:
        h=io.open(root+'slides/%s.html'%i,encoding='utf-8').read()
        h=re.sub(r'/_blob/([0-9a-f]{32})',img,h)
        body+='<div class="wrap">'+h+'</div>\n'
    html='<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="%s"><style>%s</style><style>%s</style>%s'%(idx['faces']['ibm-plex-sans-kr']['href'],base,css,body)
    io.open('preview_%d.html'%n,'w',encoding='utf-8').write(html)
