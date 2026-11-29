import base64,asyncio,json,sys
from playwright.async_api import async_playwright
from PIL import Image
# usage: make.py cfg.json out.png [bg]   bg="none" -> transparent
cfg=json.load(open(sys.argv[1])); out=sys.argv[2]; BG=sys.argv[3] if len(sys.argv)>3 else '#121418'
paths=[d for k in cfg['order'] for d in cfg[k]];W,h,g,r=cfg['w'],cfg['hair'],cfg['gap'],cfg['rain']
def S(width,color): return ''.join(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>' for d in paths)
tf=cfg.get('tf','')
wrap=lambda body:f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><g transform="{tf}">{body}</g></svg>'
mask=wrap(S(W+2*(h+g+r),'#000'))
gapc = '#000' if BG=='none' else BG
inner=wrap((S(W+2*(h+g),BG) if BG!='none' else '')+S(W+2*h,'#d9dce2')+S(W,'#050506'))
b64=lambda s:'data:image/svg+xml;base64,'+base64.b64encode(s.encode()).decode()
# transparent mode: cut gap out of rainbow with mask-composite
if BG=='none':
  gapmask=wrap(S(W+2*(h+g),'#000'))
  rbcss=f'-webkit-mask:url("{b64(mask)}") 0 0/1024px 1024px no-repeat,url("{b64(gapmask)}") 0 0/1024px 1024px no-repeat;-webkit-mask-composite:xor;mask-composite:exclude'
  bodybg='transparent'
else:
  rbcss=f'-webkit-mask:url("{b64(mask)}") 0 0/1024px 1024px no-repeat'; bodybg=BG
html=f'''<!DOCTYPE html><html><head><style>html,body{{margin:0;width:1024px;height:1024px;background:{bodybg};overflow:hidden}}
.l{{position:absolute;inset:0;width:1024px;height:1024px}}
#rb{{background:{cfg['grad']};{rbcss}}}</style></head>
<body><div class="l" id="rb"></div><img class="l" src="{b64(inner)}"></body></html>'''
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch();pg=await (await b.new_context(viewport={'width':1024,'height':1024})).new_page()
    await pg.set_content(html);await pg.wait_for_timeout(500)
    await pg.screenshot(path=out,omit_background=(BG=='none'));await b.close()
asyncio.run(main())
if BG!='none': Image.open(out).convert('RGB').save(out)
