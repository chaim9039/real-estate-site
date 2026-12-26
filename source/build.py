import json,base64
r=lambda p:open(p,encoding='utf8').read()
b=lambda p:base64.b64encode(open(p,'rb').read()).decode()
B=lambda i:'media/'+i
MED={'city':B('city.jpg'),'campus':B('campus.jpg'),'ariel':B('ariel.jpg'),'logo':B('logo.png'),'anim':B('logo-anim.webp')}
HEAD='<meta charset="utf-8"><title>ישראל ישראלי נדל"ן</title><meta name="claude:search" content="Draft Hebrew website for a real estate broker in Kiryat Malachi. Apartment listings for sale, for rent and sold, client testimonials, area pages for the community, the new neighbourhoods and the city, a WhatsApp request form, press, contact, accessibility and privacy texts, and a management page where editors add apartments, photos, videos and press items and publish them."><meta name="viewport" content="width=device-width,initial-scale=1">'
face=lambda f,u:'@font-face{font-family:OS;src:url(data:font/woff2;base64,%s) format("woff2");font-weight:300 800;font-stretch:75%% 100%%;font-display:swap;unicode-range:%s}\n'%(b(f),u)
css=face('fonts/he.woff2','U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F')+face('fonts/ls.woff2','U+0020-007E,U+00A0,U+00AB,U+00B2,U+00BB,U+00D7,U+2013-2014,U+2018-201D,U+2026')+r('style.css')
app=r('app.js').replace('@MED@',json.dumps(MED)).replace('@HEAD@',json.dumps(HEAD,ensure_ascii=False))
data=json.dumps(json.loads(r('data.json')),ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
open('../index.html','w',encoding='utf8').write('<!doctype html>\n<html lang="he" dir="rtl"><head>'+HEAD+'<style id="css">'+css+'</style></head><body><div id="root"></div><script type="application/json" id="data">'+data+'</script><script id="app">'+app+'</script><script type="module" id="hot">'+r('hot.js')+'</script></body></html>\n')
s=r('local-admin.js');h=r('../index.html');t='<script id="app">'
open('../admin.html','w',encoding='utf8').write(h.replace(t,'<script id="local">'+s+'</script>'+t,1))
