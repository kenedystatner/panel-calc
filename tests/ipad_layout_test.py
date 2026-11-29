import asyncio,json,sys
from playwright.async_api import async_playwright
URL='http://localhost:8765/'
SIZES={ # name: (w,h)  CSS px
 'full-L 13in':(1376,1032),'full-P 13in':(1032,1376),'full-L 11in':(1180,820),'full-P mini':(744,1133),
 'half-L':(683,1032),'twothirds-L':(904,1032),'third-L':(464,1032),'slideover':(375,980),
 'split-P 2/3':(640,1376),'split-P 1/3':(384,1376),'stage-sm':(560,420),'stage-tiny':(420,330),'quarter':(688,516)}
CHECK=r'''() => {
 const vw=innerWidth,vh=innerHeight,out={off:[],clip:[],tiny:[],errs:[]};
 const vis=e=>{const r=e.getBoundingClientRect();if(r.width<1||r.height<1)return null;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none')return null;
   let p=e;while(p){const s=getComputedStyle(p);if(s.display==='none')return null;p=p.parentElement;}return r;};
 const name=e=>(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'?'.'+e.className.split(' ').slice(0,2).join('.'):'')+'['+(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,18)+']';
 document.querySelectorAll('button,input,select,.key,[role=button],.tab').forEach(e=>{const r=vis(e);if(!r)return;
   // clipped by a scroll container is fine; only flag if outside viewport AND no scrolling ancestor
   let sc=false,p=e.parentElement;while(p&&p!==document.body){const s=getComputedStyle(p);if(/(auto|scroll)/.test(s.overflowX+s.overflowY)){sc=true;break;}p=p.parentElement;}
   if(!sc&&(r.right>vw+1||r.bottom>vh+1||r.left<-1||r.top<-1))out.off.push(name(e)+` ${r.left|0},${r.top|0},${r.width|0}x${r.height|0}`);
   if(!sc&&(r.width<22||r.height<22)&&!e.classList.contains('gutter'))out.tiny.push(name(e)+` ${r.width|0}x${r.height|0}`);
   if(e.classList.contains('key')){const l=e.querySelector('span,b')||e;if(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2)out.clip.push(name(e)+` ${e.clientWidth}x${e.clientHeight} needs ${e.scrollWidth}x${e.scrollHeight}`);}
 });
 if(document.documentElement.scrollWidth>vw+1||document.documentElement.scrollHeight>vh+1)out.errs.push('page scrolls '+document.documentElement.scrollWidth+'x'+document.documentElement.scrollHeight);
 return {layout:app.dataset.layout,prof:profKey,panels:[...document.querySelectorAll('.panel')].filter(p=>getComputedStyle(p).display!=='none'&&p.getBoundingClientRect().width>0).map(p=>p.dataset.p+':'+(p.getBoundingClientRect().width|0)+'x'+(p.getBoundingClientRect().height|0)),...out};
}'''
async def main():
  res={}
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for nm,(w,h) in SIZES.items():
      ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=True,is_mobile=False,
        user_agent='Mozilla/5.0 (iPad; CPU OS 27_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',screen={'width':1376,'height':1032} if w>h else {'width':1032,'height':1376})
      pg=await ctx.new_page();errs=[]
      pg.on('pageerror',lambda e,errs=errs:errs.append(str(e)));pg.on('console',lambda m,errs=errs:m.type=='error' and errs.append(m.text))
      await pg.goto(URL);await pg.wait_for_timeout(900)
      r=await pg.evaluate(CHECK);r['pageerrors']=errs[:5]
      await pg.screenshot(path=f'shot-{nm.replace(" ","_").replace("/","-")}.png')
      # single layout: also check graph & tools views
      if r['layout']=='single':
        for v in ['graph','tools']:
          await pg.evaluate(f"setView('{v}')");await pg.wait_for_timeout(400)
          rv=await pg.evaluate(CHECK);r['view-'+v]={k:rv[k] for k in ('off','clip','tiny','errs')}
          await pg.screenshot(path=f'shot-{nm.replace(" ","_").replace("/","-")}-{v}.png')
        await pg.evaluate("setView('calc')")
      res[nm]=r;await ctx.close()
    await b.close()
  print(json.dumps(res,indent=1,ensure_ascii=False))
asyncio.run(main())
