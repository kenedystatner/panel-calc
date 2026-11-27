"use strict";
/* ============================================================
   Calculator panel: keypads, display, history, worksheets, settings
   ============================================================ */
const inp=$('#inp'),prev=$('#prev'),histEl=$('#hist'),pmEl=$('#pm');
let field=inp;
const kf=()=>(field&&document.body.contains(field))?field:(field=inp);

function env(){
  const vars=Object.assign({},state.vars,{ans:state.ans});
  for(const k in state.data)if(state.data[k]&&state.data[k].length)vars[k]=state.data[k];
  return{vars,deg:state.deg};
}
const plainText=s=>s.replace(/−/g,'-').replace(/×10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g,(m,e)=>'E'+unsup(e));
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),1600);}

/* ---------- popovers ---------- */
let pop=null;
function openPop(anchor,build){
  closePop();const el=document.createElement('div');el.className='pop';build(el);document.body.append(el);
  const r=anchor.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;
  let x=Math.min(window.innerWidth-w-8,Math.max(8,r.right-w)),y=r.bottom+6;
  if(y+h>window.innerHeight-8)y=Math.max(8,r.top-h-6);
  el.style.left=x+'px';el.style.top=y+'px';pop={el,anchor};
  setTimeout(()=>document.addEventListener('pointerdown',outside,true),0);
  return el;
}
function outside(e){if(pop&&!pop.el.contains(e.target)&&!pop.anchor.contains(e.target))closePop();}
function closePop(){if(pop){pop.el.remove();pop=null;document.removeEventListener('pointerdown',outside,true);}}
function mi(label,fn,cls){const b=document.createElement('button');b.className='mi'+(cls?' '+cls:'');b.textContent=label;b.onclick=fn;return b;}
function h5(t){const h=document.createElement('h5');h.textContent=t;return h;}
function segCtl(opts,cur,onPick){const s=document.createElement('div');s.className='seg';opts.forEach(([v,l])=>{const b=document.createElement('button');b.textContent=l;if(String(v)===String(cur))b.classList.add('on');b.onclick=()=>{onPick(v);[...s.children].forEach(c=>c.classList.toggle('on',c===b));};s.append(b);});return s;}
function copyText(t){
  const fallback=()=>{const a=pop&&pop.anchor||$('#setBtn');openPop(a,el=>{el.append(h5('Copy this'));const ta=document.createElement('textarea');ta.value=t;el.append(ta);setTimeout(()=>{ta.focus();ta.select();},30);});};
  try{navigator.clipboard.writeText(t).then(()=>toast('Copied'),fallback);}catch(e){fallback();}
}

/* ---------- typeset preview + live result ---------- */
function fixSrc(s){return(/^[+*/^×÷!%]/.test(s)&&state.hist.length)?'ans'+s:s;}
function currentSig(ast){return state.sig==='auto'?sigOf(ast):(+state.sig||0);}
function preview(){
  placeCaret();const s=inp.value.trim();prev.classList.remove('err');
  if(!s){prev.textContent='';pmEl.innerHTML='';return;}
  let ast;try{ast=parse(fixSrc(s));pmEl.innerHTML=pp(ast);}catch(e){pmEl.innerHTML='';prev.textContent='';return;}
  try{const v=compile(ast)(env());prev.textContent=(ast.k==='asg'?ast.n+' = ':'= ')+fmt(v,currentSig(ast));}catch(e){prev.textContent='';}
}
function evaluate(){
  const s=inp.value.trim();if(!s)return;
  try{
    const ast=parse(fixSrc(s)),E=env(),v=compile(ast)(E);
    if(ast.k==='asg'){state.vars[ast.n]=v;}
    state.ans=v;
    const sf=currentSig(ast);
    let note=noteFor(ast,E);
    if(typeof v==='number'&&Number.isNaN(v)&&!state.cplx&&/sqrt|√|\^|ln|log|asin|acos/.test(s))note='Not a real number. To get complex answers like 2i, turn on complex numbers in ⚙ Settings.';
    state.hist.push({q:s,v:ser(v),a:ast.k==='asg'?ast.n:null,sf,note,sfa:state.sig==='auto'&&sf?sf:0});
    let trimmed=false;if(state.hist.length>200){state.hist.shift();trimmed=true;}
    inp.value='';cpos=null;preview();renderHist(trimmed?'trim':true);wsSave(true);
    if(getComputedStyle(histEl).display==='none'){prev.textContent=s+'  =  '+fmt(v,sf);}
    if(ast.k==='asg'){graphDirty();renderTools();}
  }catch(e){prev.textContent=e.message;prev.classList.add('err');}
}
function resultNode(v,sf){
  const d=document.createElement('span');
  if(isMat(v)&&v.every(r=>r.every(x=>typeof x==='number'))&&v.length<=12){
    d.className='mat';d.style.gridTemplateColumns=`repeat(${v[0].length},auto)`;
    v.forEach(r=>r.forEach(x=>{const c=document.createElement('span');c.textContent=fmtNum(x,sf);d.append(c);}));
  }else d.textContent=fmt(v,sf);
  return d;
}
function renderHist(appendOnly){
  if(appendOnly==='trim'&&histEl.children.length===state.hist.length){histEl.firstElementChild.remove();histItem(state.hist[state.hist.length-1]);histEl.scrollTop=histEl.scrollHeight;return;}
  if(appendOnly===true&&histEl.children.length===state.hist.length-1){histItem(state.hist[state.hist.length-1],state.hist.length-1);histEl.scrollTop=histEl.scrollHeight;return;}
  histEl.innerHTML='';
  state.hist.forEach(histItem);
  histEl.scrollTop=histEl.scrollHeight;
}
function histItem(h,idx){{
    const v=des(h.v),d=document.createElement('div');d.className='hitem';
    const q=document.createElement('div');q.className='q';q.textContent=h.q;q.title='Tap to reuse the expression';q.onclick=()=>{setField(inp);insert(h.q);};
    const row=document.createElement('div');row.className='row';
    const more=document.createElement('button');more.className='more';more.textContent='⋯';more.title='Copy / export';
    const a=document.createElement('div');a.className='a'+(h.a?' v':'');a.draggable=true;a.title='Tap to insert · drag into another app';
    if(h.a){a.append(h.a+' = ');}a.append(resultNode(v,h.sf));
    if(h.sfa){const s=document.createElement('small');s.style.cssText='font-size:10px;color:var(--dim);margin-left:6px';s.textContent=h.sfa+' s.f.';a.append(s);}
    a.onclick=()=>insert(raw(v));
    a.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',plainText(fmt(v,h.sf)));e.dataTransfer.effectAllowed='copy';});
    more.onclick=()=>histMenu(more,h,v);
    row.append(more,a);d.append(q,row);
    if(h.note){const n=document.createElement('div');n.className='note';n.textContent=h.note;d.append(n);}
    histEl.append(d);
  }
}
function histMenu(anchor,h,v){
  openPop(anchor,el=>{
    const res=fmt(v,h.sf);
    el.append(
      mi('Insert result',()=>{closePop();insert(raw(v));}),
      mi('Insert expression',()=>{closePop();insert(h.q);}),
      h5('Copy'),
      mi('Result  ('+plainText(res).slice(0,28)+')',()=>{copyText(plainText(res));closePop();}),
      mi('Expression = result',()=>{copyText(h.q+' = '+plainText(res));closePop();}),
      mi('LaTeX',()=>{try{copyText(tex(parse(fixSrc(h.q)))+' = '+texVal(res));}catch(e){toast(e.message);}closePop();}),
      mi('Excel formula',()=>{try{copyText('='+xl(parse(fixSrc(h.q))));}catch(e){toast(e.message);}closePop();}),
      mi('Delete from history',()=>{const i=state.hist.indexOf(h);if(i>=0)state.hist.splice(i,1);renderHist();wsSave();closePop();},'danger'));
  });
}
$('#clrHist').onclick=()=>{state.hist=[];renderHist();wsSave();};

/* ---------- editing ----------
   The app keeps its own cursor position for the expression box: iPad Safari ignores
   setSelectionRange() on a text box that isn't focused, so we can't rely on the DOM selection. */
let cpos=null; // null = end of the expression
const focused=el=>document.activeElement===el;
function getSel(el){
  if(el===inp&&!focused(inp)){const p=cpos==null?inp.value.length:Math.min(cpos,inp.value.length);return[p,p];}
  const s=el.selectionStart??el.value.length;return[s,el.selectionEnd??s];
}
function setSel(el,p){
  if(el===inp)cpos=p>=inp.value.length?null:p;
  try{el.setSelectionRange(p,p);}catch(_){}
}
function resetCaret(){cpos=null;placeCaret();}
function setField(el){field=el;}
function insert(txt){
  const el=kf();const[s,e]=getSel(el);
  const sel=el.value.slice(s,e),k=txt.indexOf('|');let t,caret;
  if(k>=0){t=txt.slice(0,k)+sel+txt.slice(k+1);caret=sel?s+t.length:s+k;}else{t=txt;caret=s+t.length;}
  el.value=el.value.slice(0,s)+t+el.value.slice(e);
  setSel(el,caret);
  el.dispatchEvent(new Event('input',{bubbles:true}));placeCaret();
}
function backspace(){
  const el=kf();let[s,e]=getSel(el);const v=el.value;
  if(s!==e){el.value=v.slice(0,s)+v.slice(e);}
  else if(s>0){
    const before=v.slice(0,s);const m=before.match(/[A-Za-z_]+\($/)||before.match(/\[[^\]]*\]$/);let n=m?m[0].length:1;
    let after=v.slice(s);
    if(before.endsWith('(')&&after.startsWith(')'))after=after.slice(1);
    else if(before.endsWith('{')&&after.startsWith('}'))after=after.slice(1);
    else if(before.endsWith('[')&&after.startsWith(']'))after=after.slice(1);
    el.value=before.slice(0,s-n)+after;s-=n;
  }
  setSel(el,s);
  el.dispatchEvent(new Event('input',{bubbles:true}));placeCaret();
}
function moveCaret(d){const el=kf();let[s]=getSel(el);s=Math.max(0,Math.min(el.value.length,s+d));setSel(el,s);placeCaret();}
function insideMM(t,pos){const i=t.lastIndexOf('mm(',pos-1);if(i<0)return false;let d=1;for(let j=i+3;j<pos;j++){if(t[j]==='(')d++;else if(t[j]===')'){d--;if(!d)return false;}}return true;}
function element(sym){const el=kf(),t=el.value,[s]=getSel(el);if(insideMM(t,s)||el!==inp&&el.dataset.chem)insert(sym);else insert('mm('+sym+'|)');}
function prefixKey(ex){const el=kf(),t=el.value,[s]=getSel(el),pc=t[s-1];insert(pc&&/[0-9.]/.test(pc)?'E'+ex:'1E'+ex);}

/* ---------- keypads: [label, insert | @action, class, sublabel] ---------- */
const PADS={
  sci:{name:'Sci',cols:5,rows:[
    [['sin','sin(|)','fn'],['cos','cos(|)','fn'],['tan','tan(|)','fn'],['ln','ln(|)','fn'],['log','log(|)','fn']],
    [['sin⁻¹','asin(|)','fn'],['cos⁻¹','acos(|)','fn'],['tan⁻¹','atan(|)','fn'],['eˣ','exp(|)','fn'],['10ˣ','10^(|)','fn']],
    [['x²','^2','fn'],['√','sqrt(|)','fn'],['x⁻¹','^-1','fn'],['ⁿ√x','root(|,)','fn','x,n'],['|x|','abs(|)','fn']],
    [['π','π','fn'],['e','e','fn'],['n!','!','fn'],['y','y','fn'],['Plot','@plot','act','→ graph']]]},
  eng:{name:'Eng',cols:6,rows:[
    [['sinh','sinh(|)','fn'],['cosh','cosh(|)','fn'],['tanh','tanh(|)','fn'],['hypot','hypot(|)','fn'],['R∥R','par(|)','fn','parallel'],['mod','mod(|,)','fn']],
    [['dB','dB(|)','fn','20 log'],['dBp','dBp(|)','fn','10 log'],['→rad','torad(|)','fn'],['→deg','todeg(|)','fn'],['i','i','fn','√−1'],['∠','∠','fn','polar']],
    [['p','@pre-12','pre','10⁻¹²'],['n','@pre-9','pre','10⁻⁹'],['μ','@pre-6','pre','10⁻⁶'],['m','@pre-3','pre','10⁻³'],['k','@pre3','pre','10³'],['M','@pre6','pre','10⁶']],
    [['G','@pre9','pre','10⁹'],['arg','arg(|)','fn'],['conj','conj(|)','fn'],['Re','re(|)','fn'],['Im','im(|)','fn'],['ε₀','eps0','fn']]]},
  unit:{name:'Units',cols:6,rows:[
    [['m','[m]','un'],['mm','[mm]','un'],['km','[km]','un'],['in','[in]','un'],['ft','[ft]','un'],['[ ]','[|]','un','custom']],
    [['kg','[kg]','un'],['g','[g]','un'],['lb','[lb]','un'],['N','[N]','un'],['kN','[kN]','un'],['lbf','[lbf]','un']],
    [['Pa','[Pa]','un'],['kPa','[kPa]','un'],['MPa','[MPa]','un'],['psi','[psi]','un'],['bar','[bar]','un'],['atm','[atm]','un']],
    [['J','[J]','un'],['W','[W]','un'],['kWh','[kWh]','un'],['V','[V]','un'],['A','[A]','un'],['Ω','[Ω]','un']],
    [['s','[s]','un'],['h','[h]','un'],['°C','[°C]','un'],['°F','[°F]','un'],['K','[K]','un'],['→ unit','→ [|]','act','convert']]]},
  solve:{name:'∫ Mat',cols:5,rows:[
    [['solve','solve(|,1)','fn','f(x)=0'],['d/dx','deriv(|,)','fn','f, x₀'],['∫','integ(|,,)','fn','f, a, b'],['Σx','sumx(|,,)','fn','f, a, b'],['=','=','op']],
    [['min','fmin(|,,)','fn','f, a, b'],['max','fmax(|,,)','fn','f, a, b'],['x','x','fn'],['∞','∞','fn'],['{ }','{|}','fn','list']],
    [['[[ ]]','{{|},{}}','fn','matrix'],['det','det(|)','fn'],['A⁻¹','inv(|)','fn'],['Aᵀ','transpose(|)','fn long'],['A·B','mmul(|,)','fn']],
    [['Ax=b','linsolve(|,)','fn long'],['dot','dot(|,)','fn'],['cross','cross(|,)','fn'],['‖v‖','norm(|)','fn'],['I','eye(|)','fn','identity']]]},
  stat:{name:'Stats',cols:6,rows:[
    [['{ }','{|}','fn','list'],['mean','mean(|)','fn'],['median','median(|)','fn long'],['s','sd(|)','fn','sample sd'],['var','var(|)','fn'],['σₙ','psd(|)','fn','pop sd']],
    [['nCr','nCr(|,)','fn'],['nPr','nPr(|,)','fn'],['Σ','sum(|)','fn'],['min','min(|)','fn'],['max','max(|)','fn'],['pctl','pctl(|,0.9)','fn','L,p']],
    [['Φ(x)','normcdf(|)','fn','x,μ,σ'],['φ(x)','normpdf(|)','fn','x,μ,σ'],['Φ⁻¹','invnorm(|)','fn','p,μ,σ'],['Bin','binompdf(|,,)','fn','n,p,k'],['Bin≤','binomcdf(|,,)','fn','n,p,k'],['Pois','poisspdf(|,)','fn','λ,k']],
    [['t cdf','tcdf(|,)','fn','t,df'],['t⁻¹','invt(|,)','fn','p,df'],['χ² cdf','chi2cdf(|,)','fn','x,k'],['F cdf','fcdf(|,,)','fn','x,d₁,d₂'],['z-test','ztest(|,,)','fn long','L,μ₀,σ'],['L2','L2','fn']],
    [['linreg','linreg(|,)','fn long','x,y'],['r','corr(|,)','fn','corr'],['t-test','ttest(|,)','fn long','L,μ₀'],['2-samp','ttest2(|,)','fn long','L₁,L₂'],['CI μ','cimean(|,0.95)','fn','L,conf'],['L1','L1','fn']]]},
  fin:{name:'Fin',cols:5,rows:[
    [['PV','pv(|,,)','fn','r,n,pmt'],['FV','fv(|,,)','fn','r,n,pmt'],['PMT','pmt(|,,)','fn','r,n,pv'],['N','nper(|,,)','fn','r,pmt,pv'],['RATE','rate(|,,)','fn long','n,pmt,pv']],
    [['NPV','npv(|,{})','fn','r,{cf₀…}'],['IRR','irr({|})','fn','{cf₀…}'],['CAGR','cagr(|,,)','fn long','b,e,yrs'],['EAR','ear(|,12)','fn','apr,m'],['%Δ','pctchg(|,)','fn','old,new']],
    [['Comp','comp(|,,,)','fn long','P,r,n,t'],['Elast','elast(|,,,)','fn long','q₁q₂p₁p₂'],['real r','real(|,)','fn','nom,infl'],['infl','infl(|,,)','fn','x,i,n'],['CPI adj','cpiadj(|,,)','fn long','x,from,to']],
    [['{ }','{|}','fn','list'],['÷12','÷12','fn','monthly'],['×12','×12','fn'],['÷100','÷100','fn'],['%','%','fn']]]},
  chem:{name:'Chem',cols:6,rows:[
    [['M( )','mm(|)','act','g/mol'],['H','@el H','el'],['C','@el C','el'],['N','@el N','el'],['O','@el O','el'],['S','@el S','el']],
    [['P','@el P','el'],['Cl','@el Cl','el'],['Na','@el Na','el'],['K','@el K','el'],['Ca','@el Ca','el'],['Fe','@el Fe','el']],
    [['Cu','@el Cu','el'],['Mg','@el Mg','el'],['Br','@el Br','el'],['·','@el ·','el','hydrate'],['pX','p(|)','fn','−log₁₀'],['10⁻ˣ','ip(|)','fn','antilog']],
    [['Nᴀ','NA','fn','6.022e23'],['R','R','fn','8.314'],['P=','gasP(|,,)','fn','n,T,V'],['n=','gasn(|,,)','fn','P,V,T'],['C₁V₁','dil(|,,)','fn','→ V₂'],['F','F','fn','96485']]]},
};
const CORE={cols:5,rows:[
  [['AC','@ac','ac'],['(','(','op'],[')',')','op'],[',',',','op'],['⌫','@bs','op']],
  [['7','7','num'],['8','8','num'],['9','9','num'],['÷','÷','op'],['xʸ','^','op']],
  [['4','4','num'],['5','5','num'],['6','6','num'],['×','×','op'],['ans','ans','fn']],
  [['1','1','num'],['2','2','num'],['3','3','num'],['−','−','op'],['x','x','fn']],
  [['0','0','num'],['.','.','num'],['ᴇ','E','op','×10ⁿ'],['+','+','op'],['=','@eq','eq']]]};
let curPad=null;
const ARIA={'⌫':'Delete','AC':'Clear','◀':'Move cursor left','▶':'Move cursor right','÷':'Divide','×':'Multiply','−':'Minus','+':'Plus','=':'Equals','xʸ':'Power','x²':'Squared','x⁻¹':'Reciprocal','√':'Square root','ⁿ√x':'Nth root','|x|':'Absolute value','ᴇ':'Times ten to the power','π':'Pi','n!':'Factorial','sin⁻¹':'Inverse sine','cos⁻¹':'Inverse cosine','tan⁻¹':'Inverse tangent','eˣ':'e to the power','10ˣ':'Ten to the power','∫':'Integral','d/dx':'Derivative','Σx':'Sum','Σ':'Sum','∠':'Angle (polar)','{ }':'List','[[ ]]':'Matrix','A⁻¹':'Matrix inverse','Aᵀ':'Transpose','‖v‖':'Vector length','R∥R':'Parallel resistance','→ unit':'Convert to unit','[ ]':'Custom unit','·':'Hydrate dot','M( )':'Molar mass'};
function buildPad(el,def){
  el.innerHTML='';el.style.gridTemplateColumns=`repeat(${def.cols},1fr)`;el.style.gridTemplateRows=`repeat(${def.rows.length},minmax(${el.id==='core'?34:30}px,1fr))`;
  if(def.custom&&!def.rows.length){const d=document.createElement('div');d.className='padempty';d.textContent='This keyboard is empty. Tap ✎ in the tab bar to add keys.';el.style.gridTemplateRows='1fr';el.append(d);return;}
  def.rows.flat().forEach(([lab,ins,cls,sub])=>{
    const b=document.createElement('button');b.className='key '+(cls||'');b.dataset.ins=ins;b.setAttribute('aria-label',(ARIA[lab]||lab)+(sub&&!ARIA[lab]?' ('+sub+')':''));
    const l=document.createElement('span');l.className='l';l.textContent=lab;b.append(l);
    if(sub){const s=document.createElement('span');s.className='s';s.textContent=sub;b.append(s);}
    el.append(b);
  });
}
function setPad(k,save=true){const vis=visiblePads();curPad=PADS[k]&&vis.includes(k)?k:(vis[0]||'sci');buildTabs();buildPad($('#subj'),PADS[curPad]);if(save&&typeof profSet==='function')profSet({pad:curPad});}
function unitKey(u){
  const el=kf(),t=el.value,[s]=getSel(el),o=t.lastIndexOf('[',s-1),c=t.lastIndexOf(']',s-1);
  if(o>c&&o>=0)insert(u.slice(1,-1));else insert(u);
}
function doKey(ins){
  if(/^\[[^|\]]+\]$/.test(ins)){unitKey(ins);return;}
  if(ins[0]!=='@'){insert(ins);return;}
  const[a,arg]=ins.slice(1).split(' ');
  if(a==='eq'){if(kf()===inp)evaluate();else{const f=kf();f.dispatchEvent(new Event('change',{bubbles:true}));f.blur();field=inp;}}
  else if(a==='ac'){const f=kf();f.value='';if(f===inp)cpos=null;f.dispatchEvent(new Event('input',{bubbles:true}));}
  else if(a==='bs')backspace();
  else if(a==='plot')plotFromCalc();
  else if(a==='el')element(arg);
  else if(a.startsWith('pre'))prefixKey(a.slice(3));
  else if(a==='left')moveCaret(-1);
  else if(a==='right')moveCaret(1);
}
let rep=null;
function attachKeys(container){
  container.addEventListener('pointerdown',e=>{
    const b=e.target.closest('.key,.nav');if(!b)return;e.preventDefault();
    b.classList.add('down');const ins=b.dataset.ins;if(!ins||ins==='@abc')return;
    doKey(ins);
    if(['@bs','@left','@right'].includes(ins)){clearTimeout(rep);clearInterval(rep);rep=setTimeout(()=>{rep=setInterval(()=>doKey(ins),70);},420);}
  });
  const up=()=>{$$('.down').forEach(k=>k.classList.remove('down'));clearTimeout(rep);clearInterval(rep);};
  ['pointerup','pointercancel','pointerleave'].forEach(t=>container.addEventListener(t,up));
}
function buildTabs(){
  const t=$('#tabs');t.innerHTML='';
  visiblePads().forEach(k=>{const d=PADS[k];const b=document.createElement('button');b.className='t'+(curPad===k?' on':'');b.textContent=d.name;b.onclick=()=>setPad(k);t.append(b);});
  const ed=document.createElement('button');ed.className='t edit';ed.textContent='✎';ed.title='Customize keyboards';ed.setAttribute('aria-label','Customize keyboards');ed.onclick=()=>openKbEditor();t.append(ed);
  const on=t.querySelector('.on');if(on)on.scrollIntoView({block:'nearest',inline:'nearest'});
}
function buildNavs(){
  const n=$('#navs');n.innerHTML='';
  const abc=document.createElement('button');abc.className='nav abc';abc.textContent='ABC';abc.dataset.ins='@abc';abc.title='System keyboard (letters, Apple Pencil Scribble)';
  abc.onclick=()=>{const f=kf();f.inputMode='text';f.blur();setTimeout(()=>f.focus(),0);};n.append(abc);
}
attachKeys($('#subj'));attachKeys($('#core'));attachKeys($('#navs'));
inp.addEventListener('input',preview);
['select','keyup','pointerup','selectionchange'].forEach(t=>inp.addEventListener(t,()=>{if(focused(inp))cpos=inp.selectionStart>=inp.value.length?null:inp.selectionStart;}));
document.addEventListener('selectionchange',()=>{if(focused(inp))cpos=inp.selectionStart>=inp.value.length?null:inp.selectionStart;});
inp.addEventListener('blur',()=>{inp.inputMode='none';});
document.addEventListener('focusin',e=>{const t=e.target;if(t===inp||(t.matches&&t.matches('[data-kp]')))field=t;});
document.addEventListener('keydown',e=>{
  const ae=document.activeElement,typing=ae&&(ae.tagName==='INPUT'||ae.tagName==='TEXTAREA'||ae.isContentEditable);
  if(!typing&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&$('#app').dataset.vis&&!$('.panel[data-p=calc]').classList.contains('off')&&!document.getElementById('sheet')){
    let used=true;setField(inp);
    if(e.key==='Enter'||e.key==='=')evaluate();else if(e.key==='Backspace')backspace();else if(e.key==='ArrowLeft')moveCaret(-1);else if(e.key==='ArrowRight')moveCaret(1);
    else if(e.key==='Escape'){inp.value='';resetCaret();preview();}
    else if(e.key.length===1&&/[0-9A-Za-z.+\-*/^()\[\]{},!%_]/.test(e.key))insert(e.key==='*'?'×':e.key==='/'?'÷':e.key==='-'?'−':e.key);
    else used=false;
    if(used){e.preventDefault();return;}
  }
  if(document.activeElement===inp){
    if(e.key==='Enter'){e.preventDefault();evaluate();}
    else if(e.key==='Escape'){inp.value='';cpos=null;preview();}
    else if(e.key==='ArrowUp'&&!inp.value&&state.hist.length){e.preventDefault();inp.value=state.hist[state.hist.length-1].q;cpos=null;preview();}
  }else if(e.key==='Enter'&&document.activeElement&&document.activeElement.matches('[data-kp]'))document.activeElement.blur();
});
/* drag & drop from other apps: dropped text goes in at the caret; dropped numbers into Data go to lists */
inp.addEventListener('drop',e=>{const t=e.dataTransfer&&e.dataTransfer.getData('text/plain');if(t){e.preventDefault();setField(inp);insert(t.trim().replace(/\s+/g,' '));}});

/* ---------- top-bar toggles ---------- */
const FMTS=['norm','sci','eng'];
function syncToggles(){
  $('#degBtn').textContent=state.deg?'DEG':'RAD';$('#degBtn').classList.toggle('on',state.deg);
  $('#fmtBtn').textContent=state.fmt==='norm'?'NORM':state.fmt.toUpperCase();$('#fmtBtn').classList.toggle('on',state.fmt!=='norm');
}
function setOpt(k,v){state[k]=v;store.set(k,v);syncToggles();preview();renderHist();if(typeof renderTools==='function')renderTools();}
$('#degBtn').onclick=()=>setOpt('deg',!state.deg);
$('#fmtBtn').onclick=()=>setOpt('fmt',FMTS[(FMTS.indexOf(state.fmt)+1)%3]);

/* ---------- settings ---------- */
$('#setBtn').onclick=()=>openPop($('#setBtn'),el=>{
  el.append(h5('Angle'),segCtl([[false,'Radians'],[true,'Degrees']],state.deg,v=>setOpt('deg',v)));
  el.append(h5('Number format'),segCtl([['norm','Normal'],['sci','Scientific'],['eng','Eng / SI']],state.fmt,v=>setOpt('fmt',v)));
  el.append(h5('Significant figures'),segCtl([[0,'Off'],['auto','Auto'],[2,'2'],[3,'3'],[4,'4'],[5,'5'],[6,'6']],state.sig,v=>setOpt('sig',v)));
  const sn=document.createElement('div');sn.className='muted';sn.style.cssText='padding:0 8px 4px;color:var(--dim);font-size:11px';sn.textContent='Auto uses the fewest significant figures among the numbers you typed (× ÷ rule).';el.append(sn);
  el.append(h5('Complex numbers'),segCtl([[false,'Real only'],[true,'Allow √−1 → i']],state.cplx,v=>setOpt('cplx',v)),segCtl([[false,'a + bi'],[true,'r ∠ θ']],state.polar,v=>setOpt('polar',v)));
  layoutSettings(el);
});

/* ---------- worksheets ---------- */
let WS={list:arrOf(store.get('wslist',null)).filter(w=>w&&typeof w.id==='string').map(w=>({id:w.id,name:typeof w.name==='string'&&w.name?w.name:'Worksheet'})),cur:store.get('wscur',null)};
if(!WS.list||!WS.list.length){WS.list=[{id:'w'+Date.now(),name:'Worksheet 1'}];WS.cur=WS.list[0].id;}
if(!WS.list.find(w=>w.id===WS.cur))WS.cur=WS.list[0].id;
let wsTimer=null;
function wsSave(now){
  clearTimeout(wsTimer);
  const doit=()=>{const vars={};for(const k in state.vars)vars[k]=ser(state.vars[k]);
    store.set('ws_'+WS.cur,{hist:state.hist,vars,ans:ser(state.ans),data:state.data,rows:typeof G!=='undefined'?G.rows.map(r=>({e:r.e,on:r.on})):undefined,sl:typeof G!=='undefined'?G.sl:undefined});
    store.set('wslist',WS.list);store.set('wscur',WS.cur);};
  if(now)doit();else wsTimer=setTimeout(doit,250);
}
['pagehide','beforeunload'].forEach(t=>window.addEventListener(t,()=>wsSave(true)));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')wsSave(true);});
function wsLoad(id){
  WS.cur=id;const d=objOf(store.get('ws_'+id,{}));
  state.hist=arrOf(d.hist).filter(h=>h&&typeof h.q==='string').map(h=>Object.assign({},h,{sf:typeof h.sf==='number'?h.sf:0,note:typeof h.note==='string'?h.note:null,a:typeof h.a==='string'?h.a:null}));
  state.vars={};const dv=objOf(d.vars);for(const k in dv)if(/^[A-Za-z_\u0370-\u03FF][\w\u0370-\u03FF₀-₉]*$/.test(k))state.vars[k]=des(dv[k]);
  state.ans=d.ans!=null?des(d.ans):0;const dd=objOf(d.data);state.data={};['L1','L2','L3','L4'].forEach(k=>state.data[k]=arrOf(dd[k]).map(Number).filter(Number.isFinite));
  if(typeof G!=='undefined')graphLoad(d.rows,d.sl);
  $('#wsName').textContent=(WS.list.find(w=>w.id===id)||{}).name||'Worksheet';
  inp.value='';cpos=null;preview();renderHist();if(typeof renderTools==='function')renderTools();
  store.set('wscur',id);
}
$('#wsBtn').onclick=()=>openPop($('#wsBtn'),function build(el){
  el.innerHTML='';el.append(h5('Worksheets'));
  WS.list.forEach(w=>{
    const row=document.createElement('div');row.className='lrow';
    const name=mi(w.name,()=>{wsSave(true);wsLoad(w.id);closePop();},w.id===WS.cur?'cur':'');name.style.flex='1';
    const ren=document.createElement('button');ren.textContent='✎';ren.title='Rename';
    ren.onclick=()=>{const ip=document.createElement('input');ip.className='tin';ip.value=w.name;row.replaceWith(ip);ip.focus();ip.select();
      const done=()=>{w.name=ip.value.trim()||w.name;store.set('wslist',WS.list);if(w.id===WS.cur)$('#wsName').textContent=w.name;build(el);};
      ip.onkeydown=e=>{if(e.key==='Enter')done();};ip.onblur=done;};
    const del=document.createElement('button');del.textContent='🗑';del.title='Delete';
    del.onclick=()=>{if(WS.list.length<2){toast('Keep at least one worksheet');return;}
      if(del.dataset.arm){WS.list=WS.list.filter(x=>x!==w);store.del('ws_'+w.id);if(WS.cur===w.id)wsLoad(WS.list[0].id);store.set('wslist',WS.list);build(el);}
      else{del.dataset.arm=1;del.textContent='Sure?';del.style.width='auto';}};
    row.append(name,ren,del);el.append(row);
  });
  el.append(mi('+ New worksheet',()=>{wsSave(true);const w={id:'w'+Date.now(),name:'Worksheet '+(WS.list.length+1)};WS.list.push(w);store.set('wslist',WS.list);wsLoad(w.id);wsSave(true);closePop();}));
  el.append(mi('Export as a file',()=>{closePop();exportWorksheet();}),mi('Import a file…',()=>{closePop();$('#importFile').click();}));
  el.append(mi('Duplicate this one',()=>{wsSave(true);const src=store.get('ws_'+WS.cur,{});const cur=WS.list.find(x=>x.id===WS.cur);const w={id:'w'+Date.now(),name:(cur?cur.name:'Worksheet')+' copy'};WS.list.push(w);store.set('ws_'+w.id,src);store.set('wslist',WS.list);wsLoad(w.id);closePop();}));
  const n=document.createElement('div');n.style.cssText='padding:6px 8px;color:var(--dim);font-size:11px';n.textContent='Each worksheet keeps its own history, variables, graphs and data — saved on this device.';el.append(n);
});

/* ---------- plot from calculator ---------- */
function plotFromCalc(){
  let s=inp.value.trim();if(!s&&state.hist.length)s=state.hist[state.hist.length-1].q;if(!s)return;
  graphAddRow(s);
  if(app.dataset.layout==='single')setView('graph');
  else if(!visPanels().includes('graph'))togglePanel('graph',true);
}

/* ---------- visible caret (shown when the expression box isn't focused) ---------- */
const caretEl=$('#caret');const mctx=document.createElement('canvas').getContext('2d');
function placeCaret(){
  if(!caretEl)return;
  if(document.activeElement===inp||kf()!==inp||inp.offsetParent===null){caretEl.style.display='none';return;}
  const cs=getComputedStyle(inp);mctx.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
  const v=inp.value,s=getSel(inp)[0],cw=inp.clientWidth;
  const tw=mctx.measureText(v).width,pre=mctx.measureText(v.slice(0,s)).width;
  let x;
  if(tw<=cw)x=cw-tw+pre;
  else{const want=Math.min(Math.max(inp.scrollLeft,pre-cw+8),Math.max(0,pre-8));inp.scrollLeft=want;x=pre-inp.scrollLeft;}
  caretEl.style.left=Math.max(0,Math.min(cw-2,x))+'px';caretEl.style.height=Math.round(parseFloat(cs.fontSize)*1.08)+'px';caretEl.style.display='block';
  caretEl.style.animation='none';void caretEl.offsetWidth;caretEl.style.animation='';
}
inp.addEventListener('focus',placeCaret);inp.addEventListener('blur',()=>setTimeout(placeCaret,0));
window.addEventListener('resize',()=>requestAnimationFrame(placeCaret));

/* ---------- custom keyboards ---------- */
const BUILTIN_PADS=Object.keys(PADS);
let KB=loadKB();
function loadKB(){
  const s=objOf(store.get('kbd',{})),custom={};
  for(const[id,cc]of Object.entries(objOf(s.custom))){
    if(!/^my\d+$/.test(id)||!cc||typeof cc!=='object')continue;
    const keys=arrOf(cc.keys).filter(k=>Array.isArray(k)&&typeof k[0]==='string'&&typeof k[1]==='string'&&k[0]&&k[1]).slice(0,36)
      .map(k=>[k[0].slice(0,12),k[1].slice(0,200),typeof k[2]==='string'?k[2]:'fn',typeof k[3]==='string'?k[3].slice(0,16):'']);
    custom[id]={name:String(cc.name||'My keys').slice(0,16)||'My keys',keys};
  }
  const all=[...BUILTIN_PADS,...Object.keys(custom)];
  const order=arrOf(s.order).filter(x=>all.includes(x));all.forEach(x=>{if(!order.includes(x))order.push(x);});
  const hidden={};for(const k in objOf(s.hidden))if(all.includes(k)&&s.hidden[k]===true)hidden[k]=true;
  return syncPads({order,hidden,custom});
}
function syncPads(kb){
  for(const id of Object.keys(PADS))if(/^my\d+$/.test(id)&&!kb.custom[id])delete PADS[id];
  for(const[id,cc]of Object.entries(kb.custom)){
    const n=cc.keys.length,cols=n<=8?4:n<=15?5:6,rows=[];
    for(let i=0;i<n;i+=cols)rows.push(cc.keys.slice(i,i+cols));
    PADS[id]={name:cc.name,cols,rows,custom:true};
  }
  return kb;
}
function saveKB(){syncPads(KB);store.set('kbd',KB);}
function visiblePads(){const v=KB.order.filter(k=>PADS[k]&&!KB.hidden[k]);return v.length?v:['sci'];}
function newKeyboard(from){
  const id='my'+Date.now();const keys=from&&PADS[from]?PADS[from].rows.flat().map(k=>[k[0],k[1],k[2]||'fn',k[3]||'']):[];
  KB.custom[id]={name:from?('My '+PADS[from].name).slice(0,16):'My keys',keys};KB.order.push(id);saveKB();return id;
}
function openKbEditor(editId){
  closePop();
  let bg=document.getElementById('sheet');if(bg)bg.remove();
  bg=document.createElement('div');bg.id='sheet';bg.className='sheetbg';
  const box=document.createElement('div');box.className='sheet';box.setAttribute('role','dialog');box.setAttribute('aria-label','Customize keyboards');
  bg.append(box);document.body.append(bg);
  const close=()=>{bg.remove();saveKB();buildTabs();setPad(curPad,false);};
  bg.addEventListener('pointerdown',e=>{if(e.target===bg)close();});
  const btn=(label,fn,cls)=>{const b=document.createElement('button');b.textContent=label;if(cls)b.className=cls;b.onclick=fn;return b;};
  const head=(title,back)=>{const h=document.createElement('div');h.className='sh';if(back)h.append(btn('‹ Keyboards',()=>list(),'mini'));const t=document.createElement('h3');t.textContent=title;h.append(t,btn('Done',close,'tbtn on'));return h;};
  function list(){
    box.innerHTML='';box.append(head('Keyboards'));
    const p=document.createElement('div');p.className='muted';p.textContent='Pick which keyboards show up and in what order, or build your own from any keys plus ones you make up. The number pad below always stays.';box.append(p);
    KB.order.forEach((id,i)=>{
      if(!PADS[id])return;
      const r=document.createElement('div');r.className='krow';
      const cb=document.createElement('input');cb.type='checkbox';cb.checked=!KB.hidden[id];cb.setAttribute('aria-label','Show '+PADS[id].name);
      cb.onchange=()=>{if(!cb.checked&&visiblePads().length<=1&&!KB.hidden[id]){cb.checked=true;toast('Keep at least one keyboard');return;}if(cb.checked)delete KB.hidden[id];else KB.hidden[id]=true;saveKB();};
      const nm=document.createElement('span');nm.textContent=PADS[id].name;
      if(PADS[id].custom){const sm=document.createElement('small');sm.textContent='  custom · '+KB.custom[id].keys.length+' keys';nm.append(sm);}
      r.append(cb,nm,btn('↑',()=>{if(i>0){[KB.order[i-1],KB.order[i]]=[KB.order[i],KB.order[i-1]];saveKB();list();}}),btn('↓',()=>{if(i<KB.order.length-1){[KB.order[i+1],KB.order[i]]=[KB.order[i],KB.order[i+1]];saveKB();list();}}));
      if(PADS[id].custom){
        r.append(btn('Edit',()=>edit(id)));
        const del=btn('🗑',()=>{if(del.dataset.arm){delete KB.custom[id];KB.order=KB.order.filter(x=>x!==id);delete KB.hidden[id];saveKB();if(curPad===id)curPad=null;list();}else{del.dataset.arm=1;del.textContent='Delete?';}});
        del.setAttribute('aria-label','Delete '+PADS[id].name);r.append(del);
      }
      box.append(r);
    });
    const h=document.createElement('h5');h.textContent='New keyboard';box.append(h);
    const row=document.createElement('div');row.style.cssText='display:flex;gap:6px;flex-wrap:wrap';
    row.append(btn('+ Blank',()=>edit(newKeyboard()),'tbtn on'));
    BUILTIN_PADS.forEach(k=>row.append(btn('Copy '+PADS[k].name,()=>edit(newKeyboard(k)),'tbtn')));
    box.append(row);
  }
  function edit(id){
    const cc=KB.custom[id];if(!cc){list();return;}
    let sel=-1,src=BUILTIN_PADS[0];
    const draw=()=>{
      box.innerHTML='';box.append(head('Edit keyboard',true));
      const nm=document.createElement('input');nm.className='tin';nm.value=cc.name;nm.maxLength=16;nm.setAttribute('aria-label','Keyboard name');nm.oninput=()=>{cc.name=nm.value.trim()||'My keys';saveKB();};
      const h1=document.createElement('h5');h1.textContent='Name';box.append(h1,nm);
      const h2=document.createElement('h5');h2.textContent='Your keys ('+cc.keys.length+'/36) · tap one to move or remove it';box.append(h2);
      const g=document.createElement('div');g.className='kgrid';
      if(!cc.keys.length){const e=document.createElement('div');e.className='empty';e.textContent='No keys yet. Add some below.';g.append(e);}
      cc.keys.forEach((k,i)=>{const b=document.createElement('button');b.className='key '+(k[2]||'fn')+(i===sel?' sel':'');b.innerHTML='';const l=document.createElement('span');l.className='l';l.textContent=k[0];b.append(l);if(k[3]){const s=document.createElement('span');s.className='s';s.textContent=k[3];b.append(s);}b.onclick=()=>{sel=sel===i?-1:i;draw();};g.append(b);});
      box.append(g);
      if(sel>=0){const a=document.createElement('div');a.style.cssText='display:flex;gap:6px;margin:4px 0 8px';
        a.append(btn('◀ Move',()=>{if(sel>0){[cc.keys[sel-1],cc.keys[sel]]=[cc.keys[sel],cc.keys[sel-1]];sel--;saveKB();draw();}},'mini'),btn('Move ▶',()=>{if(sel<cc.keys.length-1){[cc.keys[sel+1],cc.keys[sel]]=[cc.keys[sel],cc.keys[sel+1]];sel++;saveKB();draw();}},'mini'),btn('Remove',()=>{cc.keys.splice(sel,1);sel=-1;saveKB();draw();},'mini'));
        const info=document.createElement('span');info.className='muted';info.style.alignSelf='center';info.textContent='inserts  '+cc.keys[sel][1].replace('|','▮');a.append(info);box.append(a);}
      const h3=document.createElement('h5');h3.textContent='Add keys from';box.append(h3);
      const sg=document.createElement('div');sg.className='seg';sg.style.flexWrap='wrap';
      BUILTIN_PADS.forEach(k=>{const b=btn(PADS[k].name,()=>{src=k;draw();});if(k===src)b.className='on';sg.append(b);});box.append(sg);
      const pg=document.createElement('div');pg.className='kgrid';
      PADS[src].rows.flat().forEach(k=>{const b=document.createElement('button');b.className='key '+(k[2]||'');const l=document.createElement('span');l.className='l';l.textContent=k[0];b.append(l);if(k[3]){const s=document.createElement('span');s.className='s';s.textContent=k[3];b.append(s);}
        b.onclick=()=>{if(cc.keys.length>=36){toast('A keyboard holds up to 36 keys');return;}cc.keys.push([k[0],k[1],k[2]||'fn',k[3]||'']);saveKB();toast('Added '+k[0]);draw();};pg.append(b);});
      box.append(pg);
      const h4=document.createElement('h5');h4.textContent='Make your own key';box.append(h4);
      const tw=document.createElement('div');tw.className='two';
      const lab=document.createElement('input');lab.className='tin';lab.placeholder='Label, e.g. g';lab.maxLength=12;
      const ins=document.createElement('input');ins.className='tin';ins.placeholder='Inserts, e.g. 9.81[m/s^2]';ins.maxLength=200;ins.autocapitalize='off';ins.spellcheck=false;
      const add=btn('Add',()=>{const L=lab.value.trim(),I=ins.value;if(!L||!I.trim()){toast('Give the key a label and what it types');return;}if(cc.keys.length>=36){toast('A keyboard holds up to 36 keys');return;}cc.keys.push([L,I,'act','']);saveKB();draw();},'tbtn on');
      tw.append(lab,ins,add);box.append(tw);
      const tip=document.createElement('div');tip.className='muted';tip.style.marginTop='6px';tip.innerHTML='Put a <b>|</b> where the cursor should land, e.g. <b>integ(|,0,1)</b>. A key can type anything you could type yourself: a constant, a unit, a whole formula.';box.append(tip);
    };
    draw();
  }
  if(editId&&KB.custom[editId])edit(editId);else list();
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('sheet')){document.getElementById('sheet').remove();saveKB();buildTabs();setPad(curPad,false);}});

/* ---------- worksheet export / import (a file you can keep, AirDrop or back up) ---------- */
function exportWorksheet(){
  wsSave(true);const w=WS.list.find(x=>x.id===WS.cur)||{name:'Worksheet'};
  const capP=window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()&&window.Capacitor.Plugins;
  const data=JSON.stringify({app:'panel-calc',version:1,name:w.name,exported:new Date().toISOString(),worksheet:store.get('ws_'+WS.cur,{})},null,1);
  const fname=(w.name.replace(/[^\w\- ]+/g,'').trim()||'worksheet')+'.panelcalc.json';
  if(capP&&capP.Filesystem&&capP.Share){ // native app: save to a temp file, open the iOS share sheet
    capP.Filesystem.writeFile({path:fname,data,directory:'CACHE',encoding:'utf8'}).then(r=>capP.Share.share({title:w.name,files:[r.uri]})).catch(()=>copyText(data));return;}
  try{const f=new File([data],fname,{type:'application/json'});if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title:w.name}).catch(()=>{});return;}}catch(e){}
  try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download=fname;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);}catch(e){copyText(data);}
}
$('#importFile').addEventListener('change',e=>{
  const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;
  if(f.size>5e6){toast('That file is too large');return;}
  f.text().then(t=>{
    let d;try{d=JSON.parse(t);}catch(_){toast('That isn\'t a Panel Calc worksheet file');return;}
    if(!d||d.app!=='panel-calc'||typeof d.worksheet!=='object'){toast('That isn\'t a Panel Calc worksheet file');return;}
    wsSave(true);const w={id:'w'+Date.now(),name:String(d.name||'Imported').slice(0,40)+' (imported)'};
    WS.list.push(w);store.set('ws_'+w.id,d.worksheet);store.set('wslist',WS.list);wsLoad(w.id);toast('Imported '+w.name);
  }).catch(()=>toast('Couldn\'t read that file'));
});

/* ---------- tap anywhere in the expression to move the cursor there ---------- */
function indexAtX(clientX){
  const r=inp.getBoundingClientRect(),cs=getComputedStyle(inp);mctx.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
  const v=inp.value,cw=inp.clientWidth,tw=mctx.measureText(v).width,x=clientX-r.left-(parseFloat(cs.paddingLeft)||0);
  const start=tw<=cw?cw-tw:-inp.scrollLeft;let best=v.length,bd=Infinity;
  for(let i=0;i<=v.length;i++){const d=Math.abs(start+mctx.measureText(v.slice(0,i)).width-x);if(d<bd){bd=d;best=i;}}
  return best;
}
function tapPlace(clientX){setField(inp);setSel(inp,indexAtX(clientX));placeCaret();}
// touch / Apple Pencil: place the cursor without focusing (no iPad keyboard or toolbar).
// After ABC (box focused for typing or Scribble), taps behave normally.
inp.addEventListener('touchstart',e=>{if(focused(inp)||e.touches.length!==1)return;e.preventDefault();tapPlace(e.touches[0].clientX);},{passive:false});
inp.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||focused(inp))return;e.preventDefault();tapPlace(e.clientX);});
