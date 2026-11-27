import os,shutil,json,io
from PIL import Image,ImageDraw
SRC=os.path.dirname(os.path.abspath(__file__));OUT=os.path.join(SRC,'dist','calc')
shutil.rmtree(OUT,ignore_errors=True);os.makedirs(OUT)
def icon(sz):
    s=sz/180;im=Image.new('RGB',(sz,sz),'#121417');d=ImageDraw.Draw(im)
    d.rounded_rectangle((24*s,24*s,156*s,156*s),radius=26*s,fill='#1a1d22',outline='#2c3139',width=max(2,int(3*s)))
    for r in range(3):
        for c in range(3):
            x=(40+c*36)*s;y=(40+r*36)*s
            d.rounded_rectangle((x,y,x+28*s,y+28*s),radius=7*s,fill='#f2a33a' if (r,c)==(2,2) else ('#323e4b' if c==2 else '#30353e'))
    im.save(f'{OUT}/icon-{sz}.png')
for z in (180,192,512):icon(z)
html=open(f'{SRC}/index.html').read()
html=html.replace('<link rel="stylesheet" href="style.css">','<link rel="apple-touch-icon" href="icon-180.png">\n<link rel="manifest" href="manifest.webmanifest">\n<style>\n'+open(f'{SRC}/style.css').read()+'\n</style>')
for f in ['core.js','calc.js','graph.js','tools.js','layout.js']:
    html=html.replace(f'<script src="{f}"></script>','<script>\n'+open(f'{SRC}/{f}').read()+'\n</script>')
open(f'{OUT}/index.html','w').write(html)
json.dump({"name":"Panel Calc","short_name":"Panel Calc","start_url":"./","scope":"./","display":"standalone","background_color":"#121417","theme_color":"#121417",
  "icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"}]},open(f'{OUT}/manifest.webmanifest','w'),indent=1)
ver=[l for l in open(f'{SRC}/layout.js') if 'APP_VERSION=' in l][0].split("'")[1]
for extra in ['privacy.html','support.html']:
    shutil.copy(f'{SRC}/{extra}',f'{OUT}/{extra}')
open(f'{OUT}/sw.js','w').write("""// Panel Calc offline cache
const CACHE='panel-calc-%s';
const FILES=['./','index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','privacy.html','support.html'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()));});
// serve the saved copy instantly, refresh it in the background (new versions show on the next launch)
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true}).then(hit=>{
    const net=fetch(e.request).then(r=>{if(r&&r.ok)c.put(e.request,r.clone());return r;}).catch(()=>hit||c.match('index.html'));
    if(hit){e.waitUntil(net.catch(()=>{}));return hit;}return net;})));});
""" % ver.replace(' ','').replace('·','-'))
open(f'{OUT}/README.txt','w').write("""PANEL CALC — testing build v%s

Put this whole folder online once, then both iPads install it from the same address.

1. Go to https://app.netlify.com/drop on a Mac or PC and create a free account
   (sites uploaded without an account are deleted after about an hour).
2. Drag this "panel-calc" folder onto the page. Netlify gives you an address
   like https://something.netlify.app  — you can rename it in Site settings.
3. On each iPad: open that address in Safari, tap Share, then "Add to Home Screen".
4. Always open Panel Calc from the Home Screen icon. It then runs full screen,
   works offline, and keeps its worksheets (Safari can clear data for sites
   you only visit in a tab).

Updating: drag the new folder onto the same site in Netlify (Deploys tab).
The iPads pick up the new version the next time the app opens while online.
Check the version in Settings (gear) > About.

Bug reports: Settings > "Copy info for a bug report", then paste it with a
description of what happened.

Each iPad keeps its own worksheets. To share something, copy a result or
expression from the history (the ⋯ menu) and send it.
""" % ver)
print(ver, sorted(os.listdir(OUT)))
