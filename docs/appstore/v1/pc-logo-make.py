import base64,asyncio,json,sys
from playwright.async_api import async_playwright
from PIL import Image
cfg=json.load(open('/home/claude/store/pc-logo3/paths.json'))
paths=cfg['P']+cfg['C'];W,h,g,r=cfg['w'],cfg['hair'],cfg['gap'],cfg['rain']
BG='#121418'
def S(width,color): return ''.join(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>' for d in paths)
tf=cfg.get('tf','')
wrap=lambda body:f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><g transform="{tf}">{body}</g></svg>'
mask=wrap(S(W+2*(h+g+r),'#000'))
inner=wrap(S(W+2*(h+g),BG)+S(W+2*h,'#d9dce2')+S(W,'#050506'))
b64=lambda s:'data:image/svg+xml;base64,'+base64.b64encode(s.encode()).decode()
grad=cfg['grad']
html=f'''<!DOCTYPE html><html><head><style>html,body{{margin:0;width:1024px;height:1024px;background:{BG};overflow:hidden}}
.l{{position:absolute;inset:0;width:1024px;height:1024px}}
#rb{{background:{grad};-webkit-mask:url("{b64(mask)}") 0 0/1024px 1024px no-repeat}}</style></head>
<body><div class="l" id="rb"></div><img class="l" src="{b64(inner)}"></body></html>'''
open('/home/claude/store/pc-logo3/pc.html','w').write(html)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch();pg=await (await b.new_context(viewport={'width':1024,'height':1024})).new_page()
    await pg.goto('file:///home/claude/store/pc-logo3/pc.html');await pg.wait_for_timeout(700)
    await pg.screenshot(path='/home/claude/store/pc-logo3/pc-1024.png');await b.close()
asyncio.run(main())
im=Image.open('/home/claude/store/pc-logo3/pc-1024.png').convert('RGB');im.save('/home/claude/store/pc-logo3/pc-1024.png')
ks=Image.open('/tmp/ks_big.png');H=560;k=ks.resize((ks.width*H//ks.height,H))
c=Image.new('RGB',(k.width+20+H,H),'white');c.paste(k,(0,0));c.paste(im.resize((H,H),Image.LANCZOS),(k.width+20,0));c.save('/tmp/pc3_cmp.png')
