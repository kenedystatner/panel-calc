"use strict";
/* ============================================================
   Graph panel: 2D, 3D, data plots, sliders, analysis
   ============================================================ */
const COLORS=['#f2a33a','#4fb3d9','#8fd16a','#e86a8a','#b48cf2','#e8d36a'];
const cv=$('#cv'),ctx=cv.getContext('2d');let W=1,H=1,DPR=1;
const MONO=getComputedStyle(document.documentElement).getPropertyValue('--mono')||'monospace';
const SHOW_EXPR='3·sin(1.8·√(x²+y²) − k)·e^(−0.06(x²+y²))';
const DEFAULT_ROWS=[{e:SHOW_EXPR,on:true},{e:'a·sin(b·x)',on:true}];
const DEFAULT_SL=()=>({a:{v:1,min:-5,max:5},b:{v:1,min:-5,max:5},k:{v:0,min:0,max:6.2832}});
const G={
  rows:[],sl:{},mode:['2d','3d','data'].includes(store.get('gmode'))?store.get('gmode'):'3d',show:false,dmode:['hist','box','scatter'].includes(store.get('dmode'))?store.get('dmode'):'hist',
  v2:{cx:0,cy:0,s:40},v3:{yaw:-0.75,pitch:0.55,zoom:1,R:5},
  trace:null,pts:store.get('gpts',true),shadeOn:false,shade:null,selMark:null,marks:[],
  contour:store.get('gcont',true),slice:{on:false,k:0},anim:null,
};
let surf=null;
const FAM2=new Set(['2d','pc2','pts2']),FAM3=new Set(['3d','psurf','pc3','pts3']);
const TAG={'2d':'2D','3d':'3D','pc2':'P2','pc3':'P3','psurf':'S3','pts2':'•2','pts3':'•3'};
const PARAM_EXCL=new Set(['x','y','t','u','v','e','i','j']);
function topComma(s){let d=0;for(const ch of s){if('({['.includes(ch))d++;else if(')}]'.includes(ch))d--;else if(ch===','&&d===0)return true;}return false;}
function prepRow(r){
  r.c=null;r.err=null;r.params=[];
  let src=(r.e||'').trim();if(!src)return;
  let dom=null;const bar=src.indexOf('|');if(bar>=0){dom=src.slice(bar+1);src=src.slice(0,bar);}
  let kind=null;const m=src.match(/^\s*(?:([yz])|f\s*\(\s*x\s*(,\s*y\s*)?\))\s*=(?!=)/);
  if(m){kind=(m[1]==='z'||m[2])?'3d':'2d';src=src.slice(m[0].length);}
  src=src.trim();
  if(src.startsWith('(')&&src.endsWith(')')&&topComma(src.slice(1,-1)))src='{'+src.slice(1,-1)+'}';
  try{
    const ast=parse(src,{params:true,extra:['x','y','t','u','v']});
    if(ast.k==='asg')throw Error('Use an expression in x (and y), not an assignment');
    const used=usedVars(ast);
    r.params=[...used].filter(n=>/^[a-zA-Z]$/.test(n)&&!PARAM_EXCL.has(n)&&!(n in state.vars));
    const f=compile(ast);
    let d=null;if(dom)d=dom.split(',').map(s=>num(compile(parse(s.trim()))(env())));
    if(ast.k==='L'){
      const n=ast.a.length;
      if(used.has('u')||used.has('v')){if(n!==3)throw Error('Surface needs (x(u,v), y(u,v), z(u,v))');kind='psurf';}
      else if(used.has('t')){if(n===2)kind='pc2';else if(n===3)kind='pc3';else throw Error('Parametric curve needs 2 or 3 parts');}
      else if(n===2||n===3)kind=n===2?'pts2':'pts3';
      else throw Error('Lists plot as points: {xs, ys} or {xs, ys, zs}');
    }else if(!kind)kind=used.has('y')?'3d':'2d';
    r.c={f,kind,dom:d};
  }catch(e){r.err=e.message;}
}
function genv(){const E=env();E.deg=false;for(const k in G.sl)E.vars[k]=G.sl[k].v;Object.assign(E.vars,{x:0,y:0,t:0,u:0,v:0});return E;}
function evalNum(f,E){try{const v=f(E);return typeof v==='number'?v:isQ(v)?v.v:NaN;}catch(e){return NaN;}}
function evalList(f,E){try{const v=f(E);return Array.isArray(v)?v.map(x=>Array.isArray(x)?flat(x).map(y=>isQ(y)?y.v:typeof y==='number'?y:NaN):isQ(x)?x.v:typeof x==='number'?x:NaN):null;}catch(e){return null;}}
function graphLoad(rows,sl){const rr=arrOf(rows).filter(r=>r&&typeof r.e==='string');G.rows=(rows===undefined||rows===null?DEFAULT_ROWS:rr).map(r=>({e:r.e,on:r.on!==false}));
  G.sl={};const ss=sl===undefined||sl===null?DEFAULT_SL():objOf(sl);for(const k in ss){const o=ss[k];if(/^[a-zA-Z]$/.test(k)&&o&&[o.v,o.min,o.max].every(Number.isFinite)&&o.min<o.max)G.sl[k]={v:o.v,min:o.min,max:o.max};}G.rows.forEach(prepRow);renderRows();surf=null;draw();}
function saveRows(){wsSave();}
function graphDirty(){G.rows.forEach(prepRow);renderRows();surf=null;draw();}

/* ---------- showcase: animated ripple surface on the 3D tab ---------- */
let showRAF=null;
const reduceMotion=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){return false;}};
function showRow(){return G.rows.find(r=>r.e===SHOW_EXPR);}
function startShowcase(add){
  let r=showRow();
  if(!r&&add){r={e:SHOW_EXPR,on:true};G.rows.unshift(r);prepRow(r);renderRows();wsSave();}
  if(!r)return;r.on=true;if(!G.sl.k)G.sl.k={v:0,min:0,max:6.2832};
  if(G.mode!=='3d')setMode('3d');
  G.v3={yaw:-0.75,pitch:0.62,zoom:1.05,R:6};surf=null;
  if(reduceMotion()){G.show=false;draw();return;}
  G.show=true;renderRows();setMode('3d');if(!showRAF)showRAF=requestAnimationFrame(showLoop);
}
function stopShowcase(){if(!G.show)return;G.show=false;surf=null;setFast(false);setMode(G.mode);}
let showLast=0;
function showLoop(t){
  if(!G.show||G.mode!=='3d'){showRAF=null;setFast(false);return;}
  if(t-showLast<31){showRAF=requestAnimationFrame(showLoop);return;}showLast=t;setFast(true);
  if(W>2&&document.visibilityState!=='hidden'){
    const s=G.sl.k;if(s){s.v=(s.v+0.04)%(2*Math.PI);const row=[...$$('#sliders .srow')].find(x=>x.querySelector('b').textContent==='k');if(row){row.querySelector('input[type=range]').value=s.v;row.querySelector('.val').textContent=fmtNum(+s.v.toPrecision(3));}}
    G.v3.yaw+=0.0035;surf=null;render();
  }
  showRAF=requestAnimationFrame(showLoop);
}

/* ---------- function list & sliders ---------- */
function renderRows(){
  const L=$('#flist');L.innerHTML='';
  G.rows.forEach((r,i)=>{
    const wrap=document.createElement('div');
    const row=document.createElement('div');row.className='frow'+(r.err?' err':'');
    const chip=document.createElement('button');chip.className='chip';chip.style.borderColor=COLORS[i%6];chip.style.background=r.on?COLORS[i%6]:'transparent';chip.title='Show / hide';
    chip.onclick=()=>{stopShowcase();r.on=!r.on;saveRows();renderRows();surf=null;draw();};
    const tag=document.createElement('span');tag.className='tag';tag.textContent=r.c?TAG[r.c.kind]:'—';
    const ip=document.createElement('input');ip.value=r.e;ip.dataset.kp='1';
    ip.placeholder=i===0?'e.g. x^2, sin(x)·cos(y), (cos t, sin t)':'ƒ(x), ƒ(x,y), (x(t),y(t)), {L1,L2}';
    ip.autocomplete='off';ip.spellcheck=false;ip.setAttribute('autocapitalize','off');ip.setAttribute('autocorrect','off');
    ip.inputMode=app.dataset.layout==='split'?'none':'text';
    const er=document.createElement('div');er.className='ferr';er.textContent=r.err||'';
    ip.addEventListener('blur',()=>{if(app.dataset.layout==='split')ip.inputMode='none';});
    ip.addEventListener('input',()=>{stopShowcase();r.e=ip.value;prepRow(r);row.classList.toggle('err',!!r.err);er.textContent=r.err||'';tag.textContent=r.c?TAG[r.c.kind]:'—';
      if(r.c){const fam=FAM3.has(r.c.kind)?'3d':'2d';if(G.mode!=='data'&&fam!==G.mode)setMode(fam);}
      renderSliders();saveRows();surf=null;draw();});
    const del=document.createElement('button');del.className='del';del.textContent='×';del.title='Remove';
    del.onclick=()=>{G.rows.splice(i,1);saveRows();renderRows();surf=null;draw();};
    row.append(chip,tag,ip,del);wrap.append(row,er);L.append(wrap);
  });
  renderSliders();
}
function graphAddRow(s,fit){
  const empty=G.rows.find(r=>!r.e.trim());const r=empty||{e:'',on:true};r.e=s;r.on=true;if(!empty)G.rows.push(r);
  prepRow(r);renderRows();saveRows();if(r.c)setMode(FAM3.has(r.c.kind)?'3d':'2d');surf=null;
  if(fit&&r.c&&r.c.kind==='2d')requestAnimationFrame(()=>{fitView(r);draw();});
  draw();
}
$('#gadd').onclick=()=>{G.rows.push({e:'',on:true});renderRows();const ins=$$('#flist input');const last=ins[ins.length-1];field=last;if(app.dataset.layout!=='split')last.focus();};
function renderSliders(){
  const box=$('#sliders');box.innerHTML='';
  const fam=G.mode==='3d'?FAM3:FAM2;
  const ps=G.mode==='data'?[]:[...new Set(G.rows.filter(r=>r.on&&(!r.c||fam.has(r.c.kind))).flatMap(r=>r.params||[]))].sort();
  ps.forEach(p=>{
    if(!G.sl[p])G.sl[p]={v:1,min:-5,max:5};const s=G.sl[p];
    const row=document.createElement('div');row.className='srow';
    const b=document.createElement('b');b.textContent=p;
    const lo=document.createElement('input');lo.className='lim';lo.value=s.min;lo.inputMode='decimal';
    const rg=document.createElement('input');rg.type='range';rg.min=s.min;rg.max=s.max;rg.step=(s.max-s.min)/400;rg.value=s.v;
    const hi=document.createElement('input');hi.className='lim';hi.value=s.max;hi.inputMode='decimal';
    const val=document.createElement('span');val.className='val';val.textContent=fmtNum(+s.v.toPrecision(4));
    const play=document.createElement('button');play.textContent=G.anim===p?'❚❚':'▶';play.title='Animate';
    rg.oninput=()=>{stopShowcase();s.v=+rg.value;val.textContent=fmtNum(+s.v.toPrecision(4));surf=null;draw();wsSave();};
    const lim=()=>{const a=parseFloat(lo.value),c=parseFloat(hi.value);if(isFinite(a)&&isFinite(c)&&a<c){s.min=a;s.max=c;s.v=Math.min(c,Math.max(a,s.v));renderSliders();surf=null;draw();wsSave();}};
    lo.onchange=lim;hi.onchange=lim;
    play.onclick=()=>{G.anim=G.anim===p?null:p;renderSliders();if(G.anim)animate();};
    row.append(b,lo,rg,hi,val,play);box.append(row);
  });
  if(G.mode==='3d'&&G.slice.on){
    const row=document.createElement('div');row.className='srow';
    const b=document.createElement('b');b.textContent='y';b.title='Slice position';
    const rg=document.createElement('input');rg.type='range';rg.min=-1;rg.max=1;rg.step=0.005;rg.value=G.slice.k;
    const val=document.createElement('span');val.className='val';val.textContent=fmtNum(+(G.slice.k*G.v3.R).toPrecision(3));
    rg.oninput=()=>{G.slice.k=+rg.value;val.textContent=fmtNum(+(G.slice.k*G.v3.R).toPrecision(3));draw();};
    const lab=document.createElement('span');lab.style.cssText='color:var(--dim);font-size:11px';lab.textContent='slice';
    row.append(lab,b,rg,val);box.append(row);
  }
}
let animDir=1;
function animate(){
  if(!G.anim||!G.sl[G.anim])return;const s=G.sl[G.anim];
  s.v+=animDir*(s.max-s.min)/240;if(s.v>=s.max){s.v=s.max;animDir=-1;}if(s.v<=s.min){s.v=s.min;animDir=1;}
  const rg=[...$$('#sliders .srow')].find(r=>r.querySelector('b').textContent===G.anim);
  if(rg){rg.querySelector('input[type=range]').value=s.v;rg.querySelector('.val').textContent=fmtNum(+s.v.toPrecision(4));}
  surf=null;render();requestAnimationFrame(animate);
}

/* ---------- mode & options ---------- */
function setMode(m){
  G.mode=m;store.set('gmode',m);$$('#gmode button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
  $('#flist').style.display=m==='data'?'none':'';
  const o=$('#gopts');o.innerHTML='';
  const tb=(label,on,fn,title)=>{const b=document.createElement('button');b.className='tbtn'+(on?' on':'');b.textContent=label;if(title)b.title=title;b.onclick=()=>{fn();setMode(G.mode);draw();};o.append(b);};
  if(m==='2d'){
    tb('Points',G.pts,()=>{G.pts=!G.pts;store.set('gpts',G.pts);G.selMark=null;},'Zeros, extrema and intersections');
    tb('∫ Area',G.shadeOn,()=>{G.shadeOn=!G.shadeOn;G.shade=null;},'Tap two x-positions to shade and integrate, or type the bounds');
    if(G.shadeOn){const mk=(ph,val)=>{const i=document.createElement('input');i.className='bnd';i.placeholder=ph;i.dataset.kp='1';i.inputMode='decimal';i.autocomplete='off';i.setAttribute('aria-label',ph==='a'?'Lower bound':'Upper bound');if(val!=null)i.value=tick(+(+val).toPrecision(6));return i;};
      const a=mk('a',G.shade?G.shade.a:null),b=mk('b',G.shade?G.shade.b:null);
      const go=()=>{const ev=s=>{const t=s.trim();if(!t)return NaN;try{return num(compile(parse(t))(genv()));}catch(e){return NaN;}};const A=ev(a.value),B=ev(b.value);if(Number.isFinite(A)&&Number.isFinite(B)&&A!==B)shadeFromInputs(A,B);};
      [a,b].forEach(i=>{i.addEventListener('change',go);i.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go();i.blur();}});});
      const sp=document.createElement('span');sp.className='bnds';sp.append('from ',a,' to ',b);o.append(sp);}
  }else if(m==='3d'){
    tb('Contours',G.contour,()=>{G.contour=!G.contour;store.set('gcont',G.contour);});
    tb('Slice',G.slice.on,()=>{G.slice.on=!G.slice.on;});
    tb('✦ Showcase',G.show,()=>{if(G.show)stopShowcase();else startShowcase(true);},'Animated ripple surface');
  }else{
    const s=document.createElement('div');s.className='seg';
    [['hist','Hist'],['box','Box'],['scatter','Scatter']].forEach(([k,l])=>{const b=document.createElement('button');b.textContent=l;b.classList.toggle('on',G.dmode===k);b.onclick=()=>{G.dmode=k;store.set('dmode',k);setMode('data');draw();};s.append(b);});
    o.append(s);
  }
  renderSliders();draw();
}
$$('#gmode button').forEach(b=>b.onclick=()=>{if(b.dataset.m!=='3d')stopShowcase();setMode(b.dataset.m);});
$('#greset').onclick=()=>{if(G.mode==='2d'){G.v2={cx:0,cy:0,s:40};G.trace=null;G.shade=null;G.selMark=null;}else{G.v3={yaw:-0.75,pitch:0.55,zoom:1,R:5};surf=null;}draw();};
$('#gplus').onclick=()=>zoomBtn(1.4);$('#gminus').onclick=()=>zoomBtn(1/1.4);
function zoomBtn(k){if(G.mode==='2d'){G.v2.s=Math.min(5e4,Math.max(0.02,G.v2.s*k));}else if(G.mode==='3d'){G.v3.R=Math.max(0.2,Math.min(500,G.v3.R/k));surf=null;}draw();}

/* ---------- canvas plumbing ---------- */
/* while a 3D view is moving, draw at 1× resolution (sharp again as soon as it stops) */
let fastMode=false;
const fullDPR=()=>Math.min(window.devicePixelRatio||1,2);
function setFast(on){if(fastMode===on)return;fastMode=on;const t=on?1:fullDPR();if(t!==DPR&&W>1){DPR=t;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);}if(!on)draw();}
function sizeCanvas(){const r=cv.parentElement.getBoundingClientRect();if(r.width<2||r.height<2)return;DPR=fastMode?1:fullDPR();W=r.width;H=r.height;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);surf=null;render();}
let pend=false;function draw(){if(pend)return;pend=true;requestAnimationFrame(()=>{pend=false;render();});}
function render(){if(W<2)return;ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);ctx.font='11px '+MONO;if(G.mode==='3d')render3D();else if(G.mode==='data')renderData();else render2D();}
// fit the 2D view to a function: find its zeros and turning points over a wide range, then frame them
function fitView(r){
  if(W<10||H<10)return;const E=genv(),f=x=>{E.vars.x=x;const y=evalNum(r.c.f,E);return Number.isFinite(y)?y:NaN;};
  const feats=[];const R=1e4,N=4000;let px=null,py=NaN,pd=NaN;
  for(let i=0;i<=N;i++){const t=-1+2*i/N,x=R*Math.sign(t)*Math.pow(Math.abs(t),3),y=f(x);
    if(Number.isFinite(y)&&Number.isFinite(py)){if((y===0&&py!==0)||(y!==0&&py!==0&&(py<0)!==(y<0)))feats.push(x);const d=y-py;if(Number.isFinite(pd)&&(d<0)!==(pd<0)&&d!==0&&pd!==0)feats.push(px);pd=d;}
    px=x;py=y;}
  let x0,x1;
  // repeating functions (sin x) have features everywhere: frame the dozen nearest the origin
  if(feats.length>12){feats.sort((p,q)=>Math.abs(p)-Math.abs(q));feats.length=12;}
  if(feats.length){x0=Math.min(...feats);x1=Math.max(...feats);if(x0>0&&x0<0.3*x1)x0=0;if(x1<0&&x1>0.3*x0)x1=0;}
  else return;
  let span=x1-x0;if(span<1e-9){span=Math.max(2,Math.abs(x0));x0-=span/2;x1+=span/2;}
  x0-=span*0.12;x1+=span*0.12;
  const ys=[];for(let i=0;i<=400;i++){const y=f(x0+(x1-x0)*i/400);if(Number.isFinite(y))ys.push(y);}
  if(!ys.length)return;ys.sort((a,b)=>a-b);let y0=ys[Math.floor(ys.length*0.02)],y1=ys[Math.ceil(ys.length*0.98)-1];
  y0=Math.min(y0,0);y1=Math.max(y1,0);const yr=(y1-y0)||1;y0-=yr*0.1;y1+=yr*0.12;
  const s=Math.min(W/(x1-x0),H/(y1-y0));if(!Number.isFinite(s)||s<=0)return;
  G.v2={cx:(x0+x1)/2,cy:(y0+y1)/2,s:Math.max(0.02,Math.min(5e4,s))};G.trace=null;G.shade=null;G.selMark=null;
}
function niceStep(r){const p=Math.pow(10,Math.floor(Math.log10(r))),n=r/p;return(n<1.5?1:n<3.5?2:n<7.5?5:10)*p;}
const tick=v=>{const a=Math.abs(v);if(a!==0&&(a>=1e5||a<1e-3))return v.toExponential(1).replace('e','ᴇ');return String(+v.toPrecision(6));};
function axes2D(x0,x1,y0,y1,X,Y,s,sy){
  sy=sy||s;const stx=niceStep(90/s),sty=niceStep(70/sy);
  ctx.lineWidth=1;
  const ms=stx/5;if(ms*s>7){ctx.strokeStyle='#ffffff07';ctx.beginPath();for(let g=Math.ceil(x0/ms)*ms;g<=x1;g+=ms){ctx.moveTo(Math.round(X(g))+.5,0);ctx.lineTo(Math.round(X(g))+.5,H);}const msy=sty/5;for(let g=Math.ceil(y0/msy)*msy;g<=y1;g+=msy){ctx.moveTo(0,Math.round(Y(g))+.5);ctx.lineTo(W,Math.round(Y(g))+.5);}ctx.stroke();}
  ctx.strokeStyle='#ffffff14';ctx.beginPath();for(let g=Math.ceil(x0/stx)*stx;g<=x1;g+=stx){ctx.moveTo(Math.round(X(g))+.5,0);ctx.lineTo(Math.round(X(g))+.5,H);}for(let g=Math.ceil(y0/sty)*sty;g<=y1;g+=sty){ctx.moveTo(0,Math.round(Y(g))+.5);ctx.lineTo(W,Math.round(Y(g))+.5);}ctx.stroke();
  ctx.strokeStyle='#ffffff50';ctx.beginPath();ctx.moveTo(0,Math.round(Y(0))+.5);ctx.lineTo(W,Math.round(Y(0))+.5);ctx.moveTo(Math.round(X(0))+.5,0);ctx.lineTo(Math.round(X(0))+.5,H);ctx.stroke();
  ctx.fillStyle='#8b919b';const ay=Math.max(4,Math.min(H-18,Y(0))),ax=Math.max(4,Math.min(W-44,X(0)));
  for(let g=Math.ceil(x0/stx)*stx;g<=x1;g+=stx){if(Math.abs(g)<stx/2)continue;ctx.fillText(tick(g),X(g)+3,ay+13);}
  for(let g=Math.ceil(y0/sty)*sty;g<=y1;g+=sty){if(Math.abs(g)<sty/2)continue;ctx.fillText(tick(g),ax+4,Y(g)-3);}
}
function label(t,x,y,col){const tw=ctx.measureText(t).width+12;let bx=x+8,by=y-24;if(bx+tw>W)bx=x-tw-8;if(by<2)by=y+8;ctx.fillStyle='#000000b0';ctx.fillRect(bx,by,tw,18);ctx.fillStyle=col||'#ece9e2';ctx.fillText(t,bx+6,by+13);}

/* ---------- 2D ---------- */
function goldenX(f,a,b,max){const r=(Math.sqrt(5)-1)/2,g=max?x=>-f(x):f;let c=b-r*(b-a),d=a+r*(b-a);for(let i=0;i<60;i++){if(g(c)<g(d))b=d;else a=c;c=b-r*(b-a);d=a+r*(b-a);}return(a+b)/2;}
function analyze(x0,x1,E){
  const fs=G.rows.map((r,i)=>({r,i})).filter(o=>o.r.on&&o.r.c&&o.r.c.kind==='2d').slice(0,5);
  const N=480,xs=[...Array(N+1)].map((_,k)=>x0+(x1-x0)*k/N),marks=[];
  const F=o=>x=>{E.vars.x=x;return evalNum(o.r.c.f,E);};
  const funcs=fs.map(o=>({o,f:F(o)}));funcs.forEach(q=>q.ys=xs.map(q.f));
  const tol=(a,b)=>1e-6*(1+Math.abs(a)+Math.abs(b));
  funcs.forEach(({o,f,ys})=>{
    for(let k=0;k<N;k++){const a=ys[k],b=ys[k+1];if(!isFinite(a)||!isFinite(b))continue;
      if(a===0)marks.push({x:xs[k],y:0,t:'zero',c:o.i});
      else if(a*b<0){const x=bisect(f,xs[k],xs[k+1],60);if(Math.abs(f(x))<tol(a,b)*10)marks.push({x,y:0,t:'zero',c:o.i});}
      if(k>0){const p=ys[k-1];if(isFinite(p)&&(a-p)*(b-a)<0){const mx=a>p;const x=goldenX(f,xs[k-1],xs[k+1],mx);const y=f(x);if(isFinite(y))marks.push({x,y,t:mx?'max':'min',c:o.i});}}}
  });
  for(let i=0;i<funcs.length;i++)for(let j=i+1;j<funcs.length;j++){
    const A=funcs[i],B=funcs[j],g=x=>A.f(x)-B.f(x);
    for(let k=0;k<N;k++){const a=A.ys[k]-B.ys[k],b=A.ys[k+1]-B.ys[k+1];if(!isFinite(a)||!isFinite(b)||a*b>0)continue;if(a===0&&k>0)continue;
      const x=a===0?xs[k]:bisect(g,xs[k],xs[k+1],60);if(Math.abs(g(x))<tol(A.ys[k],B.ys[k])*10)marks.push({x,y:A.f(x),t:'∩',c:A.o.i,c2:B.o.i});}
  }
  return marks;
}
function render2D(){
  const{cx,cy,s}=G.v2,x0=cx-W/2/s,x1=cx+W/2/s,y0=cy-H/2/s,y1=cy+H/2/s;
  const X=x=>(x-cx)*s+W/2,Y=y=>H/2-(y-cy)*s;
  axes2D(x0,x1,y0,y1,X,Y,s);
  const E=genv();let n2=0;
  // shading under the curve
  if(G.shade&&G.shade.b!=null){const r=G.rows[G.shade.row];if(r&&r.c&&r.c.kind==='2d'){
    const a=Math.min(G.shade.a,G.shade.b),b=Math.max(G.shade.a,G.shade.b);ctx.fillStyle=COLORS[G.shade.row%6]+'40';ctx.beginPath();ctx.moveTo(X(a),Y(0));
    for(let k=0;k<=300;k++){const x=a+(b-a)*k/300;E.vars.x=x;const y=evalNum(r.c.f,E);ctx.lineTo(X(x),isFinite(y)?Math.max(-1e4,Math.min(1e4,Y(y))):Y(0));}
    ctx.lineTo(X(b),Y(0));ctx.closePath();ctx.fill();}}
  G.rows.forEach((r,i)=>{
    if(!r.on||!r.c||!FAM2.has(r.c.kind))return;n2++;const col=COLORS[i%6];
    ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineWidth=2.2;ctx.lineJoin='round';
    if(r.c.kind==='2d'){
      ctx.beginPath();let pen=false,py=0;
      for(let px=0;px<=W;px+=1){E.vars.x=x0+px/s;const y=evalNum(r.c.f,E);
        if(!isFinite(y)){pen=false;continue;}let sy=Math.max(-2e4,Math.min(2e4,Y(y)));
        if(pen&&Math.abs(sy-py)>H*1.5&&(sy<0||sy>H||py<0||py>H))pen=false;
        if(!pen){ctx.moveTo(px,sy);pen=true;}else ctx.lineTo(px,sy);py=sy;}
      ctx.stroke();
    }else if(r.c.kind==='pc2'){
      const[t0,t1]=r.c.dom||[0,2*Math.PI];ctx.beginPath();let pen=false;
      for(let k=0;k<=900;k++){E.vars.t=t0+(t1-t0)*k/900;const v=evalList(r.c.f,E);if(!v||!isFinite(v[0])||!isFinite(v[1])){pen=false;continue;}
        const px=X(v[0]),py=Y(v[1]);if(!pen){ctx.moveTo(px,py);pen=true;}else ctx.lineTo(px,py);}
      ctx.stroke();
    }else{
      const v=evalList(r.c.f,E);if(!v)return;const xs=flat(v[0]),ys=flat(v[1]);
      for(let k=0;k<Math.min(xs.length,ys.length);k++){if(!isFinite(xs[k])||!isFinite(ys[k]))continue;ctx.beginPath();ctx.arc(X(xs[k]),Y(ys[k]),3.5,0,7);ctx.fill();}
    }
  });
  // analysis points
  G.marks=G.pts?analyze(x0,x1,E):[];
  G.marks.forEach(m=>{const px=X(m.x),py=Y(m.y);if(px<-5||px>W+5||py<-5||py>H+5)return;ctx.beginPath();ctx.arc(px,py,4,0,7);ctx.fillStyle='#121417';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=COLORS[m.c%6];ctx.stroke();});
  if(G.selMark){const m=G.selMark;const nm={zero:'zero',max:'max',min:'min','∩':'intersection'}[m.t];label(`${nm}  (${tick(+m.x.toPrecision(6))}, ${tick(+m.y.toPrecision(6))})`,X(m.x),Y(m.y),COLORS[m.c%6]);}
  if(G.shade&&G.shade.b!=null&&G.shade.val!=null){const t=`∫ from ${tick(+Math.min(G.shade.a,G.shade.b).toPrecision(4))} to ${tick(+Math.max(G.shade.a,G.shade.b).toPrecision(4))} = ${fmtNum(G.shade.val)}`;ctx.fillStyle='#000000b0';const tw=ctx.measureText(t).width+14;ctx.fillRect(W-tw-10,10,tw,20);ctx.fillStyle=COLORS[G.shade.row%6];ctx.fillText(t,W-tw-3,24);}
  if(G.shade&&G.shade.b==null){ctx.setLineDash([3,4]);ctx.strokeStyle='#ffffff70';ctx.beginPath();ctx.moveTo(X(G.shade.a),0);ctx.lineTo(X(G.shade.a),H);ctx.stroke();ctx.setLineDash([]);}
  if(G.trace!==null){
    const tx=G.trace;ctx.setLineDash([4,4]);ctx.strokeStyle='#ffffff55';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(X(tx),0);ctx.lineTo(X(tx),H);ctx.stroke();ctx.setLineDash([]);
    let ly=14;G.rows.forEach((r,i)=>{if(!r.on||!r.c||r.c.kind!=='2d')return;E.vars.x=tx;const y=evalNum(r.c.f,E);if(!isFinite(y))return;
      ctx.fillStyle=COLORS[i%6];ctx.beginPath();ctx.arc(X(tx),Y(y),4.5,0,7);ctx.fill();
      const t=`x=${tick(tx)}  y=${tick(y)}`,tw=ctx.measureText(t).width+12;let bx=X(tx)+8;if(bx+tw>W)bx=X(tx)-tw-8;
      ctx.fillStyle='#000000aa';ctx.fillRect(bx,ly,tw,18);ctx.fillStyle=COLORS[i%6];ctx.fillText(t,bx+6,ly+13);ly+=22;});
  }
  $('#ghint').textContent=G.shadeOn?(G.shade&&G.shade.b==null?'Now tap the end of the interval':'Tap the start of the interval to integrate'):n2?'drag pan · pinch zoom · tap: trace / point info · radians':'Add ƒ(x) above — or press Plot on the keypad';
}

/* ---------- 3D ---------- */
function grad(t){const S=[[38,70,160],[34,160,170],[150,205,90],[242,163,58],[226,84,62]];t=Math.max(0,Math.min(1,t))*(S.length-1);const i=Math.min(S.length-2,Math.floor(t)),f=t-i;return S[i].map((v,k)=>v+(S[i+1][k]-v)*f);}
const hex2=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
function buildSurf(){
  const E=genv(),R=G.v3.R,N=W<420?28:40,n1=N+1;
  const grids=[],curves=[],points=[];
  G.rows.forEach((r,idx)=>{
    if(!r.on||!r.c||!FAM3.has(r.c.kind))return;const k=r.c.kind;
    if(k==='3d'){const P=new Float64Array(3*n1*n1);for(let j=0;j<=N;j++){const y=-R+2*R*j/N;E.vars.y=y;for(let i=0;i<=N;i++){const x=-R+2*R*i/N;E.vars.x=x;const o=3*(j*n1+i);P[o]=x;P[o+1]=y;P[o+2]=evalNum(r.c.f,E);}}grids.push({idx,P,kind:k,f:r.c.f});}
    else if(k==='psurf'){const[u0,u1,v0,v1]=r.c.dom||[0,2*Math.PI,0,Math.PI];const P=new Float64Array(3*n1*n1);for(let j=0;j<=N;j++){E.vars.v=v0+(v1-v0)*j/N;for(let i=0;i<=N;i++){E.vars.u=u0+(u1-u0)*i/N;const v=evalList(r.c.f,E)||[NaN,NaN,NaN];const o=3*(j*n1+i);P[o]=v[0];P[o+1]=v[1];P[o+2]=v[2];}}grids.push({idx,P,kind:k});}
    else if(k==='pc3'){const[t0,t1]=r.c.dom||[0,2*Math.PI];const pts=[];for(let s=0;s<=600;s++){E.vars.t=t0+(t1-t0)*s/600;const v=evalList(r.c.f,E);pts.push(v&&v.every(isFinite)?v:null);}curves.push({idx,pts});}
    else{const v=evalList(r.c.f,E);if(!v)return;const xs=flat(v[0]),ys=flat(v[1]),zs=flat(v[2]||[]);const pts=[];for(let s=0;s<Math.min(xs.length,ys.length,zs.length);s++)pts.push([xs[s],ys[s],zs[s]]);points.push({idx,pts});}
  });
  const hasFn=grids.some(g=>g.kind==='3d');
  const allZ=[],ext=[[Infinity,-Infinity],[Infinity,-Infinity],[Infinity,-Infinity]];
  const add=(x,y,z)=>{if(!isFinite(x)||!isFinite(y)||!isFinite(z))return;allZ.push(z);[x,y,z].forEach((v,k)=>{if(v<ext[k][0])ext[k][0]=v;if(v>ext[k][1])ext[k][1]=v;});};
  grids.forEach(g=>{for(let o=0;o<g.P.length;o+=3)add(g.P[o],g.P[o+1],g.P[o+2]);});
  curves.forEach(c=>c.pts.forEach(p=>p&&add(...p)));points.forEach(c=>c.pts.forEach(p=>add(...p)));
  let map,ZS,labels;
  if(hasFn||!allZ.length){
    let lo=-1,hi=1;
    if(G.show){lo=-3.3;hi=3.3;}
    else if(allZ.length){allZ.sort((a,b)=>a-b);const q=p=>allZ[Math.min(allZ.length-1,Math.floor(p*(allZ.length-1)))];let mn=allZ[0],mx=allZ[allZ.length-1];const q2=q(.02),q98=q(.98),sp=q98-q2;
      if(mx-q98>8*sp+1e-12)mx=q98+0.15*sp;if(q2-mn>8*sp+1e-12)mn=q2-0.15*sp;lo=mn;hi=mx;if(hi-lo<1e-9){lo-=1;hi+=1;}}
    ZS=0.72;map=(x,y,z)=>[x/R,y/R,((z-lo)/(hi-lo)*2-1)*ZS];labels={x:[-R,R],y:[-R,R],z:[lo,hi]};
  }else{
    const c=ext.map(e=>(e[0]+e[1])/2),h=Math.max(...ext.map(e=>(e[1]-e[0])/2))*1.05||1;
    ZS=1;map=(x,y,z)=>[(x-c[0])/h,(y-c[1])/h,(z-c[2])/h];labels={x:[c[0]-h,c[0]+h],y:[c[1]-h,c[1]+h],z:[c[2]-h,c[2]+h]};
  }
  surf={N,grids,curves,points,map,ZS,labels,hasFn};
}
function render3D(){
  if(!surf)buildSurf();const{N,grids,curves,points,map,ZS,labels}=surf,v=G.v3,n1=N+1;
  const cyw=Math.cos(v.yaw),syw=Math.sin(v.yaw),cp=Math.cos(v.pitch),sp=Math.sin(v.pitch);
  const sc=Math.min(W,H)*0.27*v.zoom,Dd=3.4,ox=W/2,oy=H/2+Math.min(W,H)*0.03;
  const P=(X,Y,Z)=>{const x1=X*cyw-Y*syw,y1=X*syw+Y*cyw,up=y1*sp+Z*cp,dep=y1*cp-Z*sp,k=Dd/(Dd+dep);return[ox+x1*sc*k,oy-up*sc*k,dep];};
  // floor grid + back box edges
  ctx.lineWidth=1;ctx.strokeStyle='#ffffff10';ctx.beginPath();
  for(let k=0;k<=8;k++){const t=-1+k/4;let a=P(t,-1,-ZS),b=P(t,1,-ZS);ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);a=P(-1,t,-ZS);b=P(1,t,-ZS);ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);}
  ctx.stroke();
  const cs=[];for(const x of[-1,1])for(const y of[-1,1])for(const z of[-ZS,ZS])cs.push([x,y,z]);
  const edges=[];for(let a=0;a<8;a++)for(let b=a+1;b<8;b++){let d=0;for(let k=0;k<3;k++)if(cs[a][k]!==cs[b][k])d++;if(d===1)edges.push([cs[a],cs[b]]);}
  const edge=front=>{ctx.strokeStyle=front?'#ffffff30':'#ffffff18';ctx.lineWidth=1;ctx.beginPath();edges.forEach(([A,B])=>{const m=P((A[0]+B[0])/2,(A[1]+B[1])/2,(A[2]+B[2])/2);if((m[2]<0)!==front)return;const a=P(...A),b=P(...B);ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);});ctx.stroke();};
  edge(false);
  const items=[],LX=-0.35,LY=-0.45,LZ=0.82,LL=Math.hypot(LX,LY,LZ),multi=grids.length>1,LEV=12;
  grids.forEach(g=>{
    const W3=new Float64Array(3*n1*n1),pr=new Array(n1*n1);
    for(let k=0;k<n1*n1;k++){const o=3*k,x=g.P[o],y=g.P[o+1],z=g.P[o+2];if(!isFinite(x)||!isFinite(y)||!isFinite(z)){pr[k]=null;continue;}
      const w=map(x,y,z);if(g.kind==='3d'&&Math.abs(w[2])>ZS*1.02){pr[k]=null;continue;}W3[o]=w[0];W3[o+1]=w[1];W3[o+2]=w[2];pr[k]=P(w[0],w[1],w[2]);}
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const a=j*n1+i,b=a+1,c=a+n1+1,d=a+n1,A=pr[a],B=pr[b],Cc=pr[c],Dq=pr[d];if(!A||!B||!Cc||!Dq)continue;
      const ux=W3[3*b]-W3[3*a],uy=W3[3*b+1]-W3[3*a+1],uz=W3[3*b+2]-W3[3*a+2],vx=W3[3*d]-W3[3*a],vy=W3[3*d+1]-W3[3*a+1],vz=W3[3*d+2]-W3[3*a+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,nl=Math.hypot(nx,ny,nz)||1;
      const sh=Math.abs((nx*LX+ny*LY+nz*LZ)/(nl*LL));
      const zc=[W3[3*a+2],W3[3*b+2],W3[3*c+2],W3[3*d+2]];
      const q={d:(A[2]+B[2]+Cc[2]+Dq[2])/4,t:'q',pts:[A,B,Cc,Dq],h:(zc[0]+zc[1]+zc[2]+zc[3])/4/ZS,sh,idx:g.idx};
      if(G.contour&&g.kind==='3d'){const segs=[];const cr=[A,B,Cc,Dq];
        for(let l=1;l<LEV;l++){const lev=(-1+2*l/LEV)*ZS,pts=[];
          for(let e=0;e<4;e++){const z1=zc[e],z2=zc[(e+1)%4];if((z1-lev)*(z2-lev)<0){const f=(lev-z1)/(z2-z1),p1=cr[e],p2=cr[(e+1)%4];pts.push([p1[0]+(p2[0]-p1[0])*f,p1[1]+(p2[1]-p1[1])*f]);}}
          if(pts.length>=2)segs.push([pts[0],pts[1],l]);if(pts.length===4)segs.push([pts[2],pts[3],l]);}
        if(segs.length)q.segs=segs;}
      items.push(q);
    }
  });
  curves.forEach(c=>{let prevp=null;c.pts.forEach(p=>{if(!p){prevp=null;return;}const w=map(...p),s=P(...w);if(prevp)items.push({d:(s[2]+prevp[2])/2,t:'s',a:prevp,b:s,idx:c.idx});prevp=s;});});
  points.forEach(c=>c.pts.forEach(p=>{if(!p.every(isFinite))return;const w=map(...p);if(w.some(x=>Math.abs(x)>1.3))return;const s=P(...w);items.push({d:s[2],t:'p',a:s,idx:c.idx});}));
  items.sort((p,q)=>q.d-p.d);
  for(const it of items){
    if(it.t==='q'){
      const tt=(it.h+1)/2,k=0.4+0.6*it.sh;let col;
      if(multi||surf.grids[0].kind==='psurf'&&!surf.hasFn){const b=hex2(COLORS[it.idx%6]);col=b.map(c=>c*(0.55+0.45*tt)*k);}else col=grad(tt).map(c=>c*k);
      ctx.fillStyle=`rgb(${col[0]|0},${col[1]|0},${col[2]|0})`;ctx.strokeStyle='rgba(8,10,14,0.32)';ctx.lineWidth=0.6;
      const p=it.pts;ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);ctx.lineTo(p[1][0],p[1][1]);ctx.lineTo(p[2][0],p[2][1]);ctx.lineTo(p[3][0],p[3][1]);ctx.closePath();ctx.fill();if(!fastMode)ctx.stroke();
      if(it.segs){ctx.lineWidth=1.1;ctx.strokeStyle='rgba(255,255,255,0.55)';ctx.beginPath();it.segs.forEach(([a,b])=>{ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);});ctx.stroke();}
    }else if(it.t==='s'){ctx.strokeStyle=COLORS[it.idx%6];ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(it.a[0],it.a[1]);ctx.lineTo(it.b[0],it.b[1]);ctx.stroke();}
    else{ctx.fillStyle=COLORS[it.idx%6];ctx.beginPath();ctx.arc(it.a[0],it.a[1],3.6,0,7);ctx.fill();ctx.strokeStyle='#00000080';ctx.lineWidth=1;ctx.stroke();}
  }
  edge(true);
  // slice
  let sliceInfo=null;
  if(G.slice.on){const g=surf.grids.find(q=>q.kind==='3d');if(g){
    const R=G.v3.R,yk=G.slice.k*R,E=genv();E.vars.y=yk;const pts=[];
    for(let s=0;s<=160;s++){const x=-R+2*R*s/160;E.vars.x=x;const z=evalNum(g.f,E);pts.push([x,z]);}
    ctx.strokeStyle='#ffffff40';ctx.lineWidth=1;ctx.beginPath();[[-1,-ZS],[1,-ZS],[1,ZS],[-1,ZS],[-1,-ZS]].forEach(([x,z],k)=>{const p=P(x,G.slice.k,z);k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);});ctx.stroke();
    ctx.strokeStyle='#ffffff';ctx.lineWidth=2.4;ctx.beginPath();let pen=false;
    pts.forEach(([x,z])=>{if(!isFinite(z)){pen=false;return;}const w=map(x,yk,z);if(Math.abs(w[2])>ZS*1.02){pen=false;return;}const p=P(w[0],w[1],w[2]);if(!pen){ctx.moveTo(p[0],p[1]);pen=true;}else ctx.lineTo(p[0],p[1]);});ctx.stroke();
    sliceInfo={pts,yk};}}
  // labels
  ctx.font='12px '+MONO;ctx.fillStyle='#c9c6bf';
  const lab=(t,X,Y,Z)=>{const p=P(X,Y,Z);ctx.fillText(t,p[0]-ctx.measureText(t).width/2,p[1]+4);};
  lab('x',1.22,-1,-ZS);lab('y',-1,1.22,-ZS);lab('z',-1,-1,ZS+0.16);
  ctx.fillStyle='#8b919b';ctx.font='10.5px '+MONO;
  lab(tick(labels.x[1]),1,-1.14,-ZS);lab(tick(labels.x[0]),-1,-1.14,-ZS);lab(tick(labels.y[1]),-1.14,1,-ZS);
  lab(tick(labels.z[1]),-1.12,-1.12,ZS);lab(tick(labels.z[0]),-1.12,-1.12,-ZS);
  if(sliceInfo){ // inset 2D cross-section
    const iw=Math.min(240,W*0.42),ih=Math.min(150,H*0.34),ix=W-iw-10,iy=H-ih-28;
    ctx.fillStyle='#0d0f12e6';ctx.strokeStyle='#ffffff30';ctx.lineWidth=1;ctx.fillRect(ix,iy,iw,ih);ctx.strokeRect(ix+.5,iy+.5,iw,ih);
    const zs=sliceInfo.pts.map(p=>p[1]).filter(isFinite);if(zs.length){let lo=Math.min(...zs),hi=Math.max(...zs);if(hi-lo<1e-9){lo-=1;hi+=1;}
      const R=G.v3.R,X=x=>ix+8+(x+R)/(2*R)*(iw-16),Y=z=>iy+ih-14-(z-lo)/(hi-lo)*(ih-28);
      if(lo<0&&hi>0){ctx.strokeStyle='#ffffff25';ctx.beginPath();ctx.moveTo(ix+4,Y(0));ctx.lineTo(ix+iw-4,Y(0));ctx.stroke();}
      ctx.strokeStyle='#fff';ctx.lineWidth=1.8;ctx.beginPath();let pen=false;sliceInfo.pts.forEach(([x,z])=>{if(!isFinite(z)){pen=false;return;}if(!pen){ctx.moveTo(X(x),Y(z));pen=true;}else ctx.lineTo(X(x),Y(z));});ctx.stroke();
      ctx.fillStyle='#8b919b';ctx.fillText('z(x) at y = '+tick(+sliceInfo.yk.toPrecision(3)),ix+8,iy+13);ctx.fillText(tick(+hi.toPrecision(3)),ix+iw-ctx.measureText(tick(+hi.toPrecision(3))).width-6,iy+13);}
  }
  if(G.show){ctx.font='600 13px '+MONO;ctx.fillStyle='#f2a33a';ctx.fillText('✦ Showcase',12,22);ctx.font='11px '+MONO;ctx.fillStyle='#8b919b';ctx.fillText('ripple  z = 3·sin(1.8r − k)·e^(−0.06r²)',12,38);}
  $('#ghint').textContent=G.show?'touch to take over · drag rotate · pinch zoom · ✦ Showcase replays it':items.length?`z ∈ [${tick(labels.z[0])}, ${tick(labels.z[1])}] · drag rotate · pinch zoom · double-tap reset`:'Add ƒ(x,y), (x(u,v),y(u,v),z(u,v)), (x(t),y(t),z(t)) or {L1,L2,L3}';
}

/* ---------- Data mode ---------- */
function renderData(){
  const L=k=>(state.data[k]||[]).filter(isFinite);const d1=L('L1'),d2=L('L2');
  const pad={l:46,r:14,t:16,b:48},pw=W-pad.l-pad.r,ph=H-pad.t-pad.b;
  const frame=(x0,x1,y0,y1,noY)=>{const X=x=>pad.l+(x-x0)/(x1-x0)*pw,Y=y=>pad.t+ph-(y-y0)/(y1-y0)*ph;
    ctx.strokeStyle='#ffffff30';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(pad.l,pad.t);ctx.lineTo(pad.l,pad.t+ph);ctx.lineTo(pad.l+pw,pad.t+ph);ctx.stroke();
    ctx.fillStyle='#8b919b';const sx=niceStep((x1-x0)/6),sy=niceStep((y1-y0)/5);
    for(let g=Math.ceil(x0/sx)*sx;g<=x1+1e-9;g+=sx){ctx.fillText(tick(+g.toPrecision(8)),X(g)-8,pad.t+ph+16);}
    if(!noY)for(let g=Math.ceil(y0/sy)*sy;g<=y1+1e-9;g+=sy){ctx.strokeStyle='#ffffff10';ctx.beginPath();ctx.moveTo(pad.l,Y(g));ctx.lineTo(pad.l+pw,Y(g));ctx.stroke();ctx.fillText(tick(+g.toPrecision(8)),4,Y(g)+4);}
    return{X,Y};};
  if(G.dmode==='scatter'){
    if(d1.length<2||d2.length<2){$('#ghint').textContent='Scatter needs L1 (x) and L2 (y) — add data in Tools → Data';return;}
    const n=Math.min(d1.length,d2.length),xs=d1.slice(0,n),ys=d2.slice(0,n);
    let x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);const mx=(x1-x0)*0.08||1,my=(y1-y0)*0.08||1;x0-=mx;x1+=mx;y0-=my;y1+=my;
    const{X,Y}=frame(x0,x1,y0,y1);const r=linreg(xs,ys);
    ctx.save();ctx.beginPath();ctx.rect(pad.l,pad.t,pw,ph);ctx.clip();ctx.strokeStyle=COLORS[1];ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(X(x0),Y(r.m*x0+r.b));ctx.lineTo(X(x1),Y(r.m*x1+r.b));ctx.stroke();ctx.restore();
    ctx.fillStyle=COLORS[0];xs.forEach((x,i)=>{ctx.beginPath();ctx.arc(X(x),Y(ys[i]),4,0,7);ctx.fill();});
    $('#ghint').textContent=`y = ${fmtNum(+r.m.toPrecision(5))}·x ${r.b<0?'−':'+'} ${fmtNum(+Math.abs(r.b).toPrecision(5))}   r = ${fmtNum(+r.r.toPrecision(4))}   r² = ${fmtNum(+(r.r*r.r).toPrecision(4))}   n = ${n}`;return;
  }
  if(G.dmode==='box'){
    const sets=['L1','L2','L3','L4'].map(k=>[k,L(k)]).filter(([,d])=>d.length);
    if(!sets.length){$('#ghint').textContent='Add data in Tools → Data';return;}
    const all=sets.flatMap(([,d])=>d);let x0=Math.min(...all),x1=Math.max(...all);const m=(x1-x0)*0.08||1;x0-=m;x1+=m;
    const{X}=frame(x0,x1,0,1,true);const bh=Math.min(46,ph/sets.length*0.5);
    sets.forEach(([k,d],i)=>{
      const q1=pctl(d,.25),q2=pctl(d,.5),q3=pctl(d,.75),iqr=q3-q1,lo=Math.min(...d.filter(v=>v>=q1-1.5*iqr)),hi=Math.max(...d.filter(v=>v<=q3+1.5*iqr));
      const cy=pad.t+ph*(i+0.5)/sets.length,col=COLORS[i%6];
      ctx.strokeStyle=col;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(X(lo),cy);ctx.lineTo(X(q1),cy);ctx.moveTo(X(q3),cy);ctx.lineTo(X(hi),cy);ctx.moveTo(X(lo),cy-bh/4);ctx.lineTo(X(lo),cy+bh/4);ctx.moveTo(X(hi),cy-bh/4);ctx.lineTo(X(hi),cy+bh/4);ctx.stroke();
      ctx.fillStyle=col+'33';ctx.fillRect(X(q1),cy-bh/2,X(q3)-X(q1),bh);ctx.strokeRect(X(q1),cy-bh/2,X(q3)-X(q1),bh);
      ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(X(q2),cy-bh/2);ctx.lineTo(X(q2),cy+bh/2);ctx.stroke();
      ctx.fillStyle=col;d.filter(v=>v<lo||v>hi).forEach(v=>{ctx.beginPath();ctx.arc(X(v),cy,3,0,7);ctx.fill();});
      ctx.fillText(k,6,cy+4);
    });
    $('#ghint').textContent='Box = Q1–Q3, line = median, whiskers = 1.5·IQR, dots = outliers';return;
  }
  if(d1.length<2){$('#ghint').textContent='Histogram of L1 — add data in Tools → Data';return;}
  const n=d1.length,k=Math.max(3,Math.ceil(Math.log2(n)+1));let lo=Math.min(...d1),hi=Math.max(...d1);if(hi===lo){lo-=0.5;hi+=0.5;}
  const bw=(hi-lo)/k,cnt=Array(k).fill(0);d1.forEach(v=>cnt[Math.min(k-1,Math.floor((v-lo)/bw))]++);
  const top=Math.max(...cnt)*1.15;const{X,Y}=frame(lo,hi,0,top);
  cnt.forEach((c,i)=>{ctx.fillStyle=COLORS[1]+'99';ctx.strokeStyle=COLORS[1];const x=X(lo+i*bw),w=X(lo+(i+1)*bw)-x;ctx.fillRect(x+1,Y(c),w-2,Y(0)-Y(c));ctx.strokeRect(x+1,Y(c),w-2,Y(0)-Y(c));});
  const m=mean(d1),s=Math.sqrt(variance(d1));
  ctx.strokeStyle=COLORS[0];ctx.lineWidth=2;ctx.beginPath();for(let i=0;i<=200;i++){const x=lo+(hi-lo)*i/200,y=n*bw*Math.exp(-0.5*((x-m)/s)**2)/(s*Math.sqrt(2*Math.PI));i?ctx.lineTo(X(x),Y(y)):ctx.moveTo(X(x),Y(y));}ctx.stroke();
  $('#ghint').textContent=`L1: n = ${n}, x̄ = ${fmtNum(+m.toPrecision(5))}, s = ${fmtNum(+s.toPrecision(5))} · ${k} bins · orange = normal fit`;
}

/* ---------- gestures ---------- */
const ptrs=new Map();let gest=null,lastTap=0;
cv.addEventListener('pointerdown',e=>{stopShowcase();cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.offsetX,y:e.offsetY});if(ptrs.size===1)gest={t:Date.now(),moved:false,sx:e.offsetX,sy:e.offsetY,pd:null,pm:null};else if(gest){gest.moved=true;gest.pd=null;}});
cv.addEventListener('pointermove',e=>{
  const p=ptrs.get(e.pointerId);if(!p||!gest||G.mode==='data')return;const nx=e.offsetX,ny=e.offsetY;
  if(ptrs.size===1){const dx=nx-p.x,dy=ny-p.y;if(Math.hypot(nx-gest.sx,ny-gest.sy)>6)gest.moved=true;
    if(gest.moved){if(G.mode==='2d'){G.v2.cx-=dx/G.v2.s;G.v2.cy+=dy/G.v2.s;}else{setFast(true);G.v3.yaw+=dx*0.009;G.v3.pitch=Math.max(-1.3,Math.min(1.55,G.v3.pitch+dy*0.009));}draw();}
    p.x=nx;p.y=ny;}
  else{p.x=nx;p.y=ny;const[a,b]=[...ptrs.values()];const d=Math.hypot(a.x-b.x,a.y-b.y),m={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    if(gest.pd){if(G.mode==='3d')setFast(true);zoomAt(m.x,m.y,d/gest.pd);if(G.mode==='2d'){G.v2.cx-=(m.x-gest.pm.x)/G.v2.s;G.v2.cy+=(m.y-gest.pm.y)/G.v2.s;}draw();}
    gest.pd=d;gest.pm=m;}
});
const pend2=e=>{ptrs.delete(e.pointerId);if(!gest)return;if(ptrs.size===0){if(!G.show)setFast(false);if(!gest.moved&&Date.now()-gest.t<350)tap(e.offsetX,e.offsetY);gest=null;}else gest.pd=null;};
cv.addEventListener('pointerup',pend2);cv.addEventListener('pointercancel',pend2);
cv.addEventListener('wheel',e=>{e.preventDefault();stopShowcase();if(G.mode==='data')return;zoomAt(e.offsetX,e.offsetY,Math.exp(-e.deltaY*0.0015));draw();},{passive:false});
function zoomAt(mx,my,k){
  if(G.mode==='2d'){const v=G.v2,wx=v.cx+(mx-W/2)/v.s,wy=v.cy-(my-H/2)/v.s;v.s=Math.max(0.02,Math.min(5e4,v.s*k));v.cx=wx-(mx-W/2)/v.s;v.cy=wy+(my-H/2)/v.s;}
  else G.v3.zoom=Math.max(0.3,Math.min(4,G.v3.zoom*k));
}
// ∫ Area taps snap to a nearby zero, max, min or intersection, otherwise to a round grid value
function snapAreaX(wx){
  const v=G.v2,tol=16/v.s;let marks=G.marks&&G.marks.length?G.marks:null;
  if(!marks){try{marks=analyze(v.cx-W/2/v.s,v.cx+W/2/v.s,genv());}catch(e){marks=[];}}
  let best=null,bd=tol;marks.forEach(m=>{const d=Math.abs(m.x-wx);if(d<bd){bd=d;best=m;}});
  if(best)return Math.abs(best.x)<1e-12?0:best.x;
  const d=12/v.s,p=Math.pow(10,Math.floor(Math.log10(d))),inc=[1,2,5,10].map(k=>k*p).find(k=>k>=d);
  return +(Math.round(wx/inc)*inc).toPrecision(12);
}
function shadeFromInputs(a,b){
  const E=genv();let row=G.shade&&G.shade.row!=null?G.shade.row:-1;if(row<0)for(let i=G.rows.length-1;i>=0;i--){const r=G.rows[i];if(r.on&&r.c&&r.c.kind==='2d'){row=i;break;}}
  if(row<0||!G.rows[row]||!G.rows[row].c){toast('Add a 2D function first');return;}
  const r=G.rows[row];let val;try{val=integrate(t=>{E.vars.x=t;return evalNum(r.c.f,E);},a,b);}catch(e){val=NaN;toast(e.message);}
  G.shade={a,b,row,val};draw();
}
function tap(x,y){
  const now=Date.now();
  if(G.mode==='3d'){if(now-lastTap<320){G.v3.yaw=-0.75;G.v3.pitch=0.55;G.v3.zoom=1;draw();}}
  else if(G.mode==='2d'){
    const v=G.v2;let wx=v.cx+(x-W/2)/v.s;const X=q=>(q-v.cx)*v.s+W/2,Y=q=>H/2-(q-v.cy)*v.s;
    if(G.shadeOn){
      wx=snapAreaX(wx);
      if(!G.shade||G.shade.b!=null){
        const E=genv();let best=null,bd=Infinity;G.rows.forEach((r,i)=>{if(!r.on||!r.c||r.c.kind!=='2d')return;E.vars.x=wx;const yy=evalNum(r.c.f,E);const dd=Math.abs(Y(yy)-y);if(isFinite(dd)&&dd<bd){bd=dd;best=i;}});
        if(best==null){toast('Add a 2D function first');return;}G.shade={a:wx,b:null,row:best};
      }else{G.shade.b=wx;const r=G.rows[G.shade.row],E=genv();try{G.shade.val=integrate(t=>{E.vars.x=t;return evalNum(r.c.f,E);},G.shade.a,G.shade.b);}catch(e){G.shade.val=NaN;}}
      setMode(G.mode);draw();lastTap=now;return;
    }
    let best=null,bd=16;G.marks.forEach(m=>{const d=Math.hypot(X(m.x)-x,Y(m.y)-y);if(d<bd){bd=d;best=m;}});
    if(best){G.selMark=G.selMark===best?null:best;G.trace=null;}
    else{G.selMark=null;G.trace=(G.trace!==null&&now-lastTap<320)?null:wx;}
    draw();
  }
  lastTap=now;
}
if(window.ResizeObserver)new ResizeObserver(()=>sizeCanvas()).observe(cv.parentElement);
