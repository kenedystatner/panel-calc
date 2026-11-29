"use strict";
const APP_VERSION='0.9.1 · Nov 28 2026';
/* ============================================================
   Panel layout: per-window-size profiles, panel swapping, init
   ============================================================ */
const app=$('#app');
const PANELS=['calc','graph','tools'],PNAME={calc:'Calculator',graph:'Graph',tools:'Tools'};
let profKey='split-row';
const panelEl=n=>document.querySelector(`.panel[data-p=${n}]`);

/* ---------- resize panels: drag the handle between two panels ----------
   Sizes are saved per window-size profile as shares of the space (p.sizes). Double-tap a handle to reset. */
const GUTTERS=[0,1].map(i=>{const g=document.createElement('div');g.className='gutter';g.dataset.i=i;g.tabIndex=0;g.setAttribute('role','separator');
  g.setAttribute('aria-label','Resize panels (drag, or use arrow keys; double-tap to reset)');g.innerHTML='<span></span>';$('#main').append(g);return g;});
let gutterOrder=[];
function applySizes(p,order){
  gutterOrder=order;const row=app.dataset.dir==='row';
  GUTTERS.forEach((g,i)=>{const on=i<order.length-1;g.classList.toggle('off',!on);if(on){g.style.order=i*2+1;g.setAttribute('aria-orientation',row?'vertical':'horizontal');}});
  app.classList.toggle('gutters',order.length>1);
  PANELS.forEach(n=>{const e=panelEl(n),v=p.sizes&&p.sizes[n];e.style.flex=order.includes(n)&&v&&Object.keys(p.sizes).length?`${v} 1 0px`:'';});
}
function panelMin(e){const cs=getComputedStyle(e);return Math.max(80,parseFloat(app.dataset.dir==='row'?cs.minWidth:cs.minHeight)||0);}
function measure(){const row=app.dataset.dir==='row';const m={};gutterOrder.forEach(n=>{const r=panelEl(n).getBoundingClientRect();m[n]=row?r.width:r.height;});return m;}
function setShares(px){const tot=Object.values(px).reduce((a,b)=>a+b,0)||1;gutterOrder.forEach(n=>panelEl(n).style.flex=`${px[n]/tot*gutterOrder.length} 1 0px`);return Object.fromEntries(gutterOrder.map(n=>[n,+(px[n]/tot*gutterOrder.length).toFixed(4)]));}
function nudge(i,delta,start){   // move gutter i by delta px from the sizes in start
  const a=gutterOrder[i],b=gutterOrder[i+1];if(!a||!b)return null;
  const px=Object.assign({},start),sum=start[a]+start[b],ma=panelMin(panelEl(a)),mb=panelMin(panelEl(b));
  px[a]=Math.max(ma,Math.min(sum-mb,start[a]+delta));px[b]=sum-px[a];return setShares(px);
}
let gdrag=null,gutterTap={t:0,i:-1};
GUTTERS.forEach(g=>{
  g.addEventListener('pointerdown',e=>{if(e.button>0)return;e.preventDefault();g.setPointerCapture(e.pointerId);
    gdrag={i:+g.dataset.i,id:e.pointerId,x:e.clientX,y:e.clientY,start:measure(),moved:false,shares:null};g.classList.add('active');app.classList.add('resizing');});
  g.addEventListener('pointermove',e=>{if(!gdrag||e.pointerId!==gdrag.id)return;
    const d=app.dataset.dir==='row'?e.clientX-gdrag.x:e.clientY-gdrag.y;if(Math.abs(d)>3)gdrag.moved=true;
    if(gdrag.moved){const sh=nudge(gdrag.i,d,gdrag.start);if(sh)gdrag.shares=sh;}});
  const end=e=>{if(!gdrag||e.pointerId!==gdrag.id)return;const d=gdrag;gdrag=null;g.classList.remove('active');app.classList.remove('resizing');
    if(d.moved&&d.shares){profSet({sizes:d.shares});return;}
    const now=performance.now();if(now-gutterTap.t<380&&gutterTap.i===d.i){gutterTap={t:0,i:-1};profSet({sizes:{}});toast('Panel sizes reset');}else gutterTap={t:now,i:d.i};};
  g.addEventListener('pointerup',end);g.addEventListener('pointercancel',end);
  g.addEventListener('keydown',e=>{const k=e.key,row=app.dataset.dir==='row';const dir=(row?{ArrowLeft:-1,ArrowRight:1}:{ArrowUp:-1,ArrowDown:1})[k];
    if(dir){e.preventDefault();const sh=nudge(+g.dataset.i,dir*(e.shiftKey?60:20),measure());if(sh)profSet({sizes:sh});}
    else if(k==='Enter'||k==='Home'){e.preventDefault();profSet({sizes:{}});toast('Panel sizes reset');}});
});
function defaultProf(key){return{order:['calc','graph','tools'],hidden:key.startsWith('split')?{tools:true}:{},pad:'sci',flip:false,hist:!key.startsWith('compact'),view:'calc'};}
function getProf(){const d=defaultProf(profKey),s=objOf(store.get('prof_'+profKey,{}));const p=Object.assign({},d,s);
  if(!Array.isArray(p.order)||p.order.length!==3||!PANELS.every(x=>p.order.includes(x)))p.order=d.order;
  p.hidden=Object.assign({},objOf(p.hidden));if(!PADS[p.pad])p.pad='sci';if(!PANELS.includes(p.view))p.view='calc';p.flip=p.flip===true;p.hist=p.hist!==false;
  const sz=objOf(p.sizes);p.sizes={};PANELS.forEach(n=>{const v=+sz[n];if(Number.isFinite(v)&&v>0.02&&v<50)p.sizes[n]=v;});return p;}
function profSet(patch){store.set('prof_'+profKey,Object.assign(getProf(),patch));applyProf();}
const maxPanels=()=>app.dataset.layout==='split'&&(app.dataset.dir==='col'||window.innerWidth<1000)?2:3;
function visPanels(){const p=getProf();let v=p.order.filter(x=>!p.hidden[x]);if(!v.length)v=['calc'];
  while(v.length>maxPanels()){const drop=v.filter(x=>x!=='calc').pop();v=v.filter(x=>x!==drop);}return v;}
function togglePanel(n,on){const p=getProf();
  if(on){const vis=visPanels();if(vis.length>=maxPanels()){const drop=vis.filter(x=>x!==n&&x!=='calc').pop()||vis.filter(x=>x!==n).pop();p.hidden[drop]=true;toast('This window fits two panels — swapped '+PNAME[drop]+' for '+PNAME[n]);}}
  p.hidden[n]=!on;if(!p.order.some(x=>!p.hidden[x]))p.hidden[n]=false;profSet({hidden:p.hidden});}
function setView(v){profSet({view:v});}
const SIZE_LABEL={'split-row':'full / large, landscape','split-col':'full / large, portrait','medium-port':'half or third, portrait','medium-land':'half, landscape','compact-port':'small, portrait (¼ / Slide Over)','compact-land':'small, landscape (¼)'};
function applyProf(){
  const p=getProf(),split=app.dataset.layout==='split';
  app.dataset.flip=p.flip;app.dataset.hist=p.hist;
  if(curPad!==p.pad)setPad(p.pad,false);
  const vis=visPanels(),order=p.flip?vis.slice().reverse():vis;
  if(split){PANELS.forEach(n=>{const e=panelEl(n);e.classList.toggle('off',!vis.includes(n));e.style.order=order.indexOf(n)*2;});app.dataset.vis=vis.join(' ');}
  else{const v=PANELS.includes(p.view)?p.view:'calc';PANELS.forEach(n=>{panelEl(n).classList.toggle('off',n!==v);panelEl(n).style.order=0;});app.dataset.vis=v;}
  applySizes(p,split?order:[]);
  $$('#viewseg button').forEach(b=>b.classList.toggle('on',split?vis.includes(b.dataset.v):b.dataset.v===p.view));
  $('#flipBtn').classList.toggle('on',p.flip);
  $$('#flist input').forEach(i=>i.inputMode=split?'none':'text');
  if((vis.includes('tools')||p.view==='tools')&&!tb.childElementCount)renderTools(true);
  requestAnimationFrame(()=>{sizeCanvas();placeCaret();});
}
$$('#viewseg button').forEach(b=>b.onclick=()=>{const v=b.dataset.v;if(app.dataset.layout==='split')togglePanel(v,!visPanels().includes(v));else setView(v);});
$('#flipBtn').onclick=()=>profSet({flip:!getProf().flip});

function layout(){
  const w=window.innerWidth,h=window.innerHeight;
  const split=(w>=820&&h>=480)||(h>=900&&w>=640);
  const size=split?'large':(w<460||h<560)?'compact':'medium';
  const orient=w>h*1.1?'land':'port';
  app.dataset.layout=split?'split':'single';app.dataset.dir=w>h?'row':'col';app.dataset.size=size;app.dataset.orient=orient;
  profKey=split?'split-'+(w>h?'row':'col'):size+'-'+orient;
  const sw=screen.width||w,sh=screen.height||h,SW=w>h?Math.max(sw,sh):Math.min(sw,sh),SH=w>h?Math.min(sw,sh):Math.max(sw,sh),f=(w*h)/(SW*SH);
  $('#badge').textContent=(f>0.88?'Full':f>0.58?'⅔':f>0.4?'½':f>0.27?'⅓':'¼')+' · '+Math.round(w)+'×'+Math.round(h);
  applyProf();
}
window.addEventListener('resize',layout);
if(window.ResizeObserver)new ResizeObserver(()=>{const k=profKey;const w=window.innerWidth,h=window.innerHeight;if(app._wh!==w+'x'+h){app._wh=w+'x'+h;layout();}}).observe(document.body);

/* help / privacy pages: a new tab on the web; an in-app sheet in the iPad app (it has no tabs, and works offline) */
const isNative=()=>!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
function openDoc(path,title){
  if(!isNative()){window.open(path,'_blank');return;}
  const o=document.createElement('div');o.className='docsheet';o.setAttribute('role','dialog');o.setAttribute('aria-label',title);
  o.innerHTML='<div class="dbox"><div class="dhead"><b></b><button type="button">Done</button></div><iframe></iframe></div>';
  o.querySelector('b').textContent=title;o.querySelector('iframe').src=path;
  const close=()=>o.remove();o.querySelector('button').onclick=close;o.addEventListener('pointerdown',e=>{if(e.target===o)close();});
  document.body.append(o);
}

/* settings → layout section */
function layoutSettings(el){
  const p=getProf();
  el.append(h5('Layout · '+(SIZE_LABEL[profKey]||profKey)+' · '+innerWidth+'×'+innerHeight));
  const note=document.createElement('div');note.style.cssText='padding:0 8px 6px;color:var(--dim);font-size:11px';
  note.textContent='Every window size remembers its own layout. In large windows, drag a ⠿ handle onto another panel to swap them.';el.append(note);
  const split=app.dataset.layout==='split';
  const box=document.createElement('div');
  const draw=()=>{box.innerHTML='';const q=getProf();q.order.forEach((n,i)=>{
    const r=document.createElement('div');r.className='lrow';
    if(split){const cb=document.createElement('input');cb.type='checkbox';cb.checked=!q.hidden[n];cb.onchange=()=>{togglePanel(n,cb.checked);draw();};r.append(cb);}
    const s=document.createElement('span');s.textContent=PNAME[n];r.append(s);
    const up=document.createElement('button');up.textContent='↑';up.disabled=i===0;up.onclick=()=>{const o=q.order.slice();[o[i-1],o[i]]=[o[i],o[i-1]];profSet({order:o});draw();};
    const dn=document.createElement('button');dn.textContent='↓';dn.disabled=i===q.order.length-1;dn.onclick=()=>{const o=q.order.slice();[o[i+1],o[i]]=[o[i],o[i+1]];profSet({order:o});draw();};
    r.append(up,dn);box.append(r);});};
  draw();el.append(box);
  el.append(segCtl([[true,'Show history'],[false,'Hide history']],p.hist,v=>profSet({hist:v})));
  el.append(mi('Reset layout for this size',()=>{store.del('prof_'+profKey);applyProf();closePop();}));
  el.append(h5('About'));
  const v=document.createElement('div');v.style.cssText='padding:0 8px 4px;color:var(--dim);font-size:11px';v.textContent='Raven\'s Calculator v'+APP_VERSION;el.append(v);
  const cr=document.createElement('div');cr.style.cssText='padding:0 8px 6px;color:var(--dim);font-size:11px';cr.textContent='Created by Kenedy Statner · Co-creator Raven Perez, who inspired it';el.append(cr);
  el.append(mi('Help & support',()=>{closePop();openDoc('support.html','Help & support');}),mi('Privacy policy',()=>{closePop();openDoc('privacy.html','Privacy policy');}));
  el.append(mi('Copy info for a bug report',()=>{copyText(['Raven\'s Calculator v'+APP_VERSION,navigator.userAgent,'window '+innerWidth+'×'+innerHeight+' ('+profKey+')','screen '+screen.width+'×'+screen.height,'standalone: '+(navigator.standalone||matchMedia('(display-mode: standalone)').matches)].join('\n'));closePop();}));
}

/* drag a panel's ⠿ grip onto another panel to swap them */
let pdrag=null;
document.addEventListener('pointerdown',e=>{
  const g=e.target.closest&&e.target.closest('.grip');if(!g||app.dataset.layout!=='split')return;
  e.preventDefault();pdrag={from:g.closest('.panel').dataset.p,over:null};app.classList.add('dragging');g.setPointerCapture&&g.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove',e=>{
  if(!pdrag)return;const t=document.elementFromPoint(e.clientX,e.clientY);const pnl=t&&t.closest('.panel');
  $$('.panel').forEach(x=>x.classList.toggle('droptarget',x===pnl&&pnl.dataset.p!==pdrag.from));pdrag.over=pnl?pnl.dataset.p:null;
});
document.addEventListener('pointerup',()=>{
  if(!pdrag)return;const{from,over}=pdrag;pdrag=null;app.classList.remove('dragging');$$('.panel').forEach(x=>x.classList.remove('droptarget'));
  if(over&&over!==from){const p=getProf();let o=p.order.slice();if(p.flip)o.reverse();const a=o.indexOf(from),b=o.indexOf(over);[o[a],o[b]]=[o[b],o[a]];if(p.flip)o.reverse();profSet({order:o});toast('Swapped '+PNAME[from]+' and '+PNAME[over]);}
});

/* ---------- init ---------- */
buildNavs();buildPad($('#core'),CORE);buildToolTabs();syncToggles();
wsLoad(WS.cur);
layout();
setMode(G.mode);
if(G.mode==='3d'&&showRow()&&showRow().on)startShowcase(false);
/* offline support when hosted on the web (not inside the Claude viewer or a local file) */
try{if('serviceWorker' in navigator&&location.protocol==='https:'&&!/claude\.ai|claudeusercontent/.test(location.hostname)){
  const hadController=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg=>{
    reg.addEventListener('updatefound',()=>{const w=reg.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='activated'&&hadController)showUpdateBar();});});
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{});});
    setInterval(()=>reg.update().catch(()=>{}),30*60*1000);
  }).catch(()=>{});
}}catch(e){}
function showUpdateBar(){
  if(document.getElementById('updbar'))return;
  const d=document.createElement('div');d.id='updbar';d.setAttribute('role','status');
  d.innerHTML='<span>A new version of Raven\'s Calculator is ready.</span>';
  const go=document.createElement('button');go.textContent='Reload';go.onclick=()=>{wsSave(true);location.reload();};
  const x=document.createElement('button');x.textContent='Later';x.className='later';x.onclick=()=>d.remove();
  d.append(go,x);document.body.append(d);
}

/* ---------- drag to scroll (mouse) + wheel-to-sideways on tab rows + edge fades ----------
   Touch already scrolls natively; this adds click-and-drag for mouse/trackpad users and
   makes sure a drag never also "taps" the button it started on. */
(function(){
  const scrollable=el=>{
    for(let n=el;n&&n!==document.body;n=n.parentElement){
      if(n.closest&&n.closest('.pad'))return null;            // keypads type on press; never drag them
      const cs=getComputedStyle(n);
      const sx=/(auto|scroll)/.test(cs.overflowX)&&n.scrollWidth>n.clientWidth+1;
      const sy=/(auto|scroll)/.test(cs.overflowY)&&n.scrollHeight>n.clientHeight+1;
      if(sx||sy)return n;
    }
    return null;
  };
  let st=null;
  document.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='mouse'||e.button!==0)return;
    if(e.target.closest('input,textarea,select,canvas,.grip,input[type=range],.tabscroll'))return;
    const n=scrollable(e.target);if(!n)return;
    st={n,x:e.clientX,y:e.clientY,sl:n.scrollLeft,stp:n.scrollTop,moved:false,id:e.pointerId};
  },true);
  window.addEventListener('pointermove',e=>{
    if(!st||e.pointerId!==st.id)return;
    const dx=e.clientX-st.x,dy=e.clientY-st.y;
    if(!st.moved){if(Math.hypot(dx,dy)<6)return;st.moved=true;document.documentElement.classList.add('dragscroll');}
    st.n.scrollLeft=st.sl-dx;st.n.scrollTop=st.stp-dy;e.preventDefault();
  },{passive:false});
  window.addEventListener('pointerup',()=>{
    if(!st)return;
    if(st.moved){const kill=ev=>{ev.stopPropagation();ev.preventDefault();};window.addEventListener('click',kill,{capture:true,once:true});setTimeout(()=>window.removeEventListener('click',kill,true),60);}
    document.documentElement.classList.remove('dragscroll');st=null;
  });
  // tab rows: drag sideways with any pointer (finger, Pencil, mouse), with a little momentum.
  // A drag never counts as a tap on the tab it started on; a plain tap still selects it.
  let tr=null,glide=0;
  const rows=['#tabs','#ttabs'].map(s=>$(s)).filter(Boolean);
  rows.forEach(row=>row.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0)return;
    cancelAnimationFrame(glide);
    tr={row,id:e.pointerId,x:e.clientX,sl:row.scrollLeft,moved:false,lx:e.clientX,lt:e.timeStamp,v:0};
  }));
  window.addEventListener('pointermove',e=>{
    if(!tr||e.pointerId!==tr.id)return;
    const dx=e.clientX-tr.x;
    if(!tr.moved){if(Math.abs(dx)<7)return;tr.moved=true;tr.x=e.clientX;tr.sl=tr.row.scrollLeft;document.documentElement.classList.add('dragscroll');}
    tr.row.scrollLeft=tr.sl-(e.clientX-tr.x);
    const dt=Math.max(1,e.timeStamp-tr.lt);tr.v=0.8*((tr.lx-e.clientX)/dt)+0.2*tr.v;tr.lx=e.clientX;tr.lt=e.timeStamp;
    e.preventDefault();
  },{passive:false});
  const endRow=e=>{
    if(!tr||e.pointerId!==tr.id)return;
    const t=tr;tr=null;document.documentElement.classList.remove('dragscroll');
    if(!t.moved)return;
    const kill=ev=>{ev.stopPropagation();ev.preventDefault();};
    window.addEventListener('click',kill,{capture:true,once:true});setTimeout(()=>window.removeEventListener('click',kill,true),80);
    let v=e.timeStamp-t.lt>90?0:t.v*16,last=performance.now();   // px per frame
    const step=now=>{const f=Math.min(3,(now-last)/16);last=now;t.row.scrollLeft+=v*f;v*=Math.pow(0.93,f);if(Math.abs(v)>0.4)glide=requestAnimationFrame(step);};
    if(Math.abs(v)>0.4)glide=requestAnimationFrame(step);
  };
  window.addEventListener('pointerup',endRow);window.addEventListener('pointercancel',endRow);
  // mouse wheel scrolls tab rows sideways
  const sideways=el=>el.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&el.scrollWidth>el.clientWidth){el.scrollLeft+=e.deltaY;e.preventDefault();}},{passive:false});
  // fade the edge of a tab row when more tabs are hidden that way
  const fades=el=>{const upd=()=>{el.classList.toggle('more-l',el.scrollLeft>2);el.classList.toggle('more-r',el.scrollLeft+el.clientWidth<el.scrollWidth-2);};
    el.addEventListener('scroll',upd,{passive:true});new ResizeObserver(upd).observe(el);new MutationObserver(upd).observe(el,{childList:true});upd();};
  ['#tabs','#ttabs'].forEach(s=>{const el=$(s);if(el){sideways(el);fades(el);}});
})();

