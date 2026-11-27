"use strict";
/* ============================================================
   Tools panel: Vars · Data · Elements · Chem · Loan · Cash flow · Scratch
   ============================================================ */
const TT={tab:store.get('ttab','vars')};
const TABS=[['vars','Vars'],['data','Data'],['elem','Elements'],['chem','Chem'],['loan','Loan'],['cash','Cash flow'],['scratch','Scratch']];
if(!TABS.some(t=>t[0]===TT.tab))TT.tab='vars';
const tb=$('#tbody');
const el=(tag,props={},...kids)=>{const e=document.createElement(tag);for(const k in props){if(k==='class')e.className=props[k];else if(k==='style')e.style.cssText=props[k];else if(k.startsWith('on'))e[k]=props[k];else if(k==='html')e.innerHTML=props[k];else e.setAttribute(k,props[k]);}kids.flat().forEach(c=>e.append(c instanceof Node?c:document.createTextNode(c)));return e;};
const fldIn=(label,id,val,ph)=>el('div',{class:'fld'},el('label',{},label),el('input',{id,value:val??'',placeholder:ph||'','data-kp':'1',inputmode:'decimal',autocomplete:'off'}));
const gv=id=>{const v=$('#'+id).value.trim();if(!v)return NaN;try{return num(compile(parse(v))(env()));}catch(e){return NaN;}};
const nf=(v,d=6)=>isFinite(v)?fmtNum(+(+v).toPrecision(d)):'—';
const money=v=>isFinite(v)?(v<0?'−':'')+Math.abs(v).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}):'—';

function buildToolTabs(){
  const t=$('#ttabs');keepRow(t,()=>
  TABS.forEach(([k,l])=>t.append(el('button',{class:'t'+(TT.tab===k?' on':''),onclick:()=>{TT.tab=k;store.set('ttab',k);buildToolTabs();renderTools(true);}},l))));
}
function renderTools(force){
  if(!force&&!['vars'].includes(TT.tab))return;
  tb.innerHTML='';
  ({vars:tVars,data:tData,elem:tElem,chem:tChem,loan:tLoan,cash:tCash,scratch:tScratch})[TT.tab]();
}

/* ---------- Vars ---------- */
function tVars(){
  tb.append(el('div',{class:'vhead'},el('h4',{},'Your variables'),el('button',{class:'tbtn on',onclick:()=>openVarEditor()},'＋ New variable')));
  const list=el('div',{class:'vlist'});
  const names=Object.keys(state.vars);
  if(!names.length)list.append(el('div',{class:'muted'},'None yet. Tap ＋ New variable, or type  a = 5  (or  m = 3[kg]) in the calculator and press =.'));
  names.forEach(n=>{const m=state.vmeta[n]||{};
    list.append(el('div',{class:'vi',title:'Tap to insert',onclick:e=>{if(!e.target.closest('button'))insert(n);}},
      el('b',{},n),el('span',{},fmt(state.vars[n])),m.note?el('small',{},m.note):'',
      el('button',{title:'Edit '+n,'aria-label':'Edit '+n,onclick:()=>openVarEditor(n)},'✎'),
      el('button',{title:'Delete '+n,'aria-label':'Delete '+n,onclick:()=>deleteVar(n)},'×')));});
  list.append(el('div',{class:'vi',onclick:()=>insert('ans')},el('b',{},'ans'),el('span',{},fmt(state.ans)),el('small',{},'last answer')));
  ['L1','L2','L3','L4'].forEach(k=>{const d=state.data[k];if(d&&d.length)list.append(el('div',{class:'vi',onclick:()=>insert(k)},el('b',{},k),el('span',{},d.length+' values'),el('small',{},'data list')));});
  tb.append(list,el('h4',{},'Constants (tap to insert)'));
  const cl=el('div',{class:'vlist'});
  Object.keys(CNAME).forEach(k=>cl.append(el('div',{class:'vi',onclick:()=>insert(GREEK[k]||k)},el('b',{},GREEK[k]||k),el('span',{},state.cu&&CU[k]?fmt(constQ(k)):fmtNum(C[k])),el('small',{},CNAME[k]))));
  tb.append(cl,el('h4',{},'Units'),el('div',{class:'muted',html:'Put units in square brackets: <b>5[kN]·2[m]</b>, <b>9.81[m/s^2]</b>, <b>3[ft]+4[in] → [cm]</b>. SI prefixes work on SI units (μm, kPa, MJ, mmol, kWh). Also: '+Object.keys(UN).filter(k=>!UN[k][2]).join(', ')+'.'}));
  tb.append(el('h4',{},'Tips'),el('div',{class:'muted',html:'Graph sliders: any single letter in a graph (a, b, k…) becomes a slider. Parametric: <b>(cos t, sin t)</b>, <b>(cos t, sin t, t/4)</b>, surfaces <b>(sin v·cos u, sin v·sin u, cos v)</b>. Add a range with |, e.g. <b>(t·cos t, t·sin t) | 0, 20</b>. Points: <b>{L1, L2}</b>.<br>Apple Pencil: tap <b>ABC</b> then write in the input with Scribble, or sketch in Scratch.'}));
}

/* ---------- Data ---------- */
function parseNums(s){return s.split(/[\s,;]+/).map(x=>x.trim()).filter(Boolean).map(Number).filter(isFinite);}
function tData(){
  tb.append(el('h4',{},'Paste a table'),el('div',{class:'muted'},'Paste columns from Numbers, Excel or Sheets (or drop text here). Columns fill L1–L4.'));
  const pa=el('textarea',{class:'paste',placeholder:'x\ty\n1\t2.1\n2\t3.9 …'});
  pa.oninput=()=>{
    const lines=pa.value.split(/\r?\n/).map(l=>(/[\t,;]/.test(l)?l.split(/\t|,(?=\s*-?[\d.])|;/):l.trim().split(/\s+/)).map(c=>c.trim())).filter(r=>r.some(c=>c));
    if(!lines.length)return;
    const cols=[[],[],[],[]];lines.forEach(r=>r.slice(0,4).forEach((c,i)=>{const v=Number(c);if(c!==''&&isFinite(v))cols[i].push(v);}));
    cols.forEach((c,i)=>{if(c.length||i===0)state.data['L'+(i+1)]=c;});pa.value='';wsSave();renderTools(true);toast('Filled '+cols.filter(c=>c.length).length+' column(s)');graphRedrawIfData();
  };
  tb.append(pa,el('h4',{},'Lists'));
  const grid=el('div',{class:'cols'});
  ['L1','L2','L3','L4'].forEach(k=>{
    const ta=el('textarea',{placeholder:'one per line',spellcheck:'false'});ta.value=(state.data[k]||[]).join('\n');
    ta.oninput=()=>{state.data[k]=parseNums(ta.value);wsSave();summary();graphRedrawIfData();};
    grid.append(el('div',{},el('div',{class:'ch'},k),ta));
  });
  tb.append(grid);
  const sum=el('div');tb.append(el('h4',{},'Summary'),sum);
  function summary(){
    sum.innerHTML='';const ks=['L1','L2','L3','L4'].filter(k=>state.data[k]&&state.data[k].length);
    if(!ks.length){sum.append(el('div',{class:'muted'},'No data yet.'));return;}
    const t=el('table',{class:'tt'}),rows=[['n',d=>d.length],['mean',mean],['s',d=>d.length>1?Math.sqrt(variance(d)):NaN],['min',d=>Math.min(...d)],['Q1',d=>pctl(d,.25)],['median',d=>pctl(d,.5)],['Q3',d=>pctl(d,.75)],['max',d=>Math.max(...d)]];
    t.append(el('tr',{},el('th',{},''),...ks.map(k=>el('th',{},k))));
    rows.forEach(([n,f])=>t.append(el('tr',{},el('td',{},n),...ks.map(k=>el('td',{},nf(f(state.data[k])))))));
    sum.append(t);
    if(state.data.L1.length>1&&state.data.L2.length>1){const n=Math.min(state.data.L1.length,state.data.L2.length);const r=linreg(state.data.L1.slice(0,n),state.data.L2.slice(0,n));sum.append(el('div',{class:'out',html:`L2 vs L1: y = <b>${nf(r.m,5)}</b>·x ${r.b<0?'−':'+'} <b>${nf(Math.abs(r.b),5)}</b>, r = ${nf(r.r,4)}`}));}
  }
  summary();
  tb.append(el('div',{class:'btnrow'},
    el('button',{class:'tbtn',onclick:()=>showDataPlot('hist')},'Histogram'),
    el('button',{class:'tbtn',onclick:()=>showDataPlot('box')},'Box plots'),
    el('button',{class:'tbtn',onclick:()=>showDataPlot('scatter')},'Scatter L1/L2'),
    el('button',{class:'tbtn',onclick:()=>{state.data={L1:[],L2:[],L3:[],L4:[]};wsSave();renderTools(true);graphRedrawIfData();}},'Clear')));
}
function graphRedrawIfData(){if(G.mode==='data')draw();}
function showDataPlot(m){G.dmode=m;store.set('dmode',m);setMode('data');if(app.dataset.layout==='single')setView('graph');else if(!visPanels().includes('graph'))togglePanel('graph',true);}

/* ---------- Elements ---------- */
function ppos(Z){
  if(Z===1)return[1,1];if(Z===2)return[1,18];if(Z<=10)return[2,Z<=4?Z-2:Z+8];if(Z<=18)return[3,Z<=12?Z-10:Z];
  if(Z<=36)return[4,Z-18];if(Z<=54)return[5,Z-36];if(Z<=56)return[6,Z-54];if(Z<=71)return[9,Z-54];if(Z<=86)return[6,Z-68];if(Z<=88)return[7,Z-86];return[10,Z-86];
}
const NONMET=new Set(['H','C','N','O','P','S','Se']),HAL=new Set(['F','Cl','Br','I','At']),NOB=new Set(['He','Ne','Ar','Kr','Xe','Rn']);
function tElem(){
  const info=el('div',{class:'out'},'Tap an element to insert it (inside M( ) for molar mass).');
  tb.append(el('h4',{},'Periodic table'),el('div',{class:'muted',style:'margin-bottom:4px'},'Swipe sideways if the table is wider than the panel.'));
  const g=el('div',{class:'ptable'});
  ELEM.forEach(([Z,sym,name,m])=>{
    const[r,c]=ppos(Z);const cls=NONMET.has(sym)?'non':HAL.has(sym)?'hal':NOB.has(sym)?'nob':(Z>=57&&Z<=71)||Z>=89?'lan':'met';
    const b=el('button',{class:'pel '+cls,style:`grid-row:${r};grid-column:${c}`,title:name},el('small',{},String(Z)),sym);
    b.onclick=()=>{element(sym);info.innerHTML=`<b>${sym}</b> — ${name}, Z = ${Z}, ${m} g/mol`;};
    g.append(b);
  });
  g.append(el('div',{style:'grid-row:8;grid-column:1;height:6px'}));
  tb.append(el('div',{class:'pwrap'},g),info,el('h4',{},'Molar mass'));
  const fi=el('input',{class:'tin',placeholder:'e.g. CuSO4·5H2O or Ca(OH)2',autocapitalize:'off',autocorrect:'off',spellcheck:'false','data-chem':'1'});
  const out=el('div',{class:'out muted'},'—');
  fi.oninput=()=>{try{const c=formulaCounts(fi.value);let tot=0;const parts=Object.entries(c).map(([e,k])=>{tot+=k*AM[e];return`${e}: ${k} × ${AM[e]} = ${nf(k*AM[e],6)}`;});out.classList.remove('err');out.innerHTML='<b>'+nf(tot,7)+' g/mol</b><br>'+parts.join('<br>');}catch(e){out.textContent=fi.value?e.message:'—';out.classList.toggle('err',!!fi.value);}};
  tb.append(fi,out,el('div',{class:'btnrow'},el('button',{class:'tbtn',onclick:()=>{if(fi.value.trim()){setField(inp);insert('mm('+fi.value.trim()+')');}}},'Insert M( ) into calculator')));
}

/* ---------- Chem: balancer + stoichiometry, gas law, dilution ---------- */
let lastBal=null;
function tChem(){
  tb.append(el('h4',{},'Balance a reaction'));
  const ri=el('input',{class:'tin',value:typeof store.get('rxn')==='string'?store.get('rxn'):'C3H8 + O2 -> CO2 + H2O',autocapitalize:'off',autocorrect:'off',spellcheck:'false'});
  const out=el('div',{class:'out'}),st=el('div');
  const go=()=>{store.set('rxn',ri.value);try{lastBal=balance(ri.value);out.classList.remove('err');out.innerHTML='<b>'+esc(lastBal.text)+'</b>';stoich(st);}catch(e){lastBal=null;out.classList.add('err');out.textContent=e.message;st.innerHTML='';}};
  ri.onkeydown=e=>{if(e.key==='Enter')go();};
  tb.append(ri,el('div',{class:'btnrow'},el('button',{class:'tbtn on',onclick:go},'Balance')),out,st);
  go();
  tb.append(el('h4',{},'Ideal gas  PV = nRT'),el('div',{class:'muted'},'Leave one blank. kPa · L · mol · K'));
  tb.append(fldIn('P (kPa)','gP',''),fldIn('V (L)','gV',''),fldIn('n (mol)','gN','1'),fldIn('T (K)','gT','273.15'));
  const go2=el('div',{class:'out'},'—');
  tb.append(el('div',{class:'btnrow'},el('button',{class:'tbtn on',onclick:()=>{
    const R=8.314462618,P=gv('gP'),V=gv('gV'),n=gv('gN'),T=gv('gT');const miss=[P,V,n,T].filter(x=>!isFinite(x)).length;
    if(miss!==1){go2.textContent='Fill exactly three of P, V, n, T';return;}
    let r;if(!isFinite(P))r=['P',n*R*T/V,'kPa','gP'];else if(!isFinite(V))r=['V',n*R*T/P,'L','gV'];else if(!isFinite(n))r=['n',P*V/(R*T),'mol','gN'];else r=['T',P*V/(n*R),'K','gT'];
    $('#'+r[3]).value=+r[1].toPrecision(6);go2.innerHTML=`<b>${r[0]} = ${nf(r[1])} ${r[2]}</b>  (R = 8.314 kPa·L/(mol·K))`;}},'Solve'),
    el('button',{class:'tbtn',onclick:()=>{['gP','gV','gN','gT'].forEach(i=>$('#'+i).value='');go2.textContent='—';}},'Clear')),go2);
  tb.append(el('h4',{},'Dilution  C₁V₁ = C₂V₂'),el('div',{class:'muted'},'Leave one blank. Any consistent units.'));
  tb.append(fldIn('C₁','dC1',''),fldIn('V₁','dV1',''),fldIn('C₂','dC2',''),fldIn('V₂','dV2',''));
  const go3=el('div',{class:'out'},'—');
  tb.append(el('div',{class:'btnrow'},el('button',{class:'tbtn on',onclick:()=>{
    const a=gv('dC1'),b=gv('dV1'),c=gv('dC2'),d=gv('dV2');if([a,b,c,d].filter(x=>!isFinite(x)).length!==1){go3.textContent='Fill exactly three';return;}
    let r;if(!isFinite(a))r=['C₁',c*d/b,'dC1'];else if(!isFinite(b))r=['V₁',c*d/a,'dV1'];else if(!isFinite(c))r=['C₂',a*b/d,'dC2'];else r=['V₂',a*b/c,'dV2'];
    $('#'+r[2]).value=+r[1].toPrecision(6);go3.innerHTML=`<b>${r[0]} = ${nf(r[1])}</b>`;}},'Solve'),
    el('button',{class:'tbtn',onclick:()=>{['dC1','dV1','dC2','dV2'].forEach(i=>$('#'+i).value='');go3.textContent='—';}},'Clear')),go3);
}
function stoich(box){
  box.innerHTML='';if(!lastBal)return;const b=lastBal;
  box.append(el('h4',{},'Stoichiometry'),el('div',{class:'muted'},'Enter grams of one or more reactants — the limiting reagent and theoretical yields follow.'));
  const t=el('table',{class:'tt'});t.append(el('tr',{},el('th',{},'Species'),el('th',{},'ν'),el('th',{},'g/mol'),el('th',{},'mass g'),el('th',{},'mol'),el('th',{title:'Grams made (products) or used up (reactants, shown with −)'},'yield g')));
  const M=b.species.map(molar),ins=[],molC=[],yC=[];
  b.species.forEach((s,i)=>{
    const ip=el('input',{inputmode:'decimal',placeholder:i<b.nR?'g':''});if(i>=b.nR)ip.disabled=true;ins.push(ip);
    const mc=el('td',{},'—'),yc=el('td',{},'—');molC.push(mc);yC.push(yc);
    t.append(el('tr',{},el('td',{},subs(s)+(i<b.nR?'':' ⟶')),el('td',{},String(b.coef[i])),el('td',{},nf(M[i],6)),el('td',{},ip),mc,yc));
    ip.oninput=calc;
  });
  const res=el('div',{class:'out muted'},'—');
  function calc(){
    let xi=Infinity,lim=-1;
    ins.forEach((ip,i)=>{if(i>=b.nR)return;const g=parseFloat(ip.value);if(isFinite(g)&&g>0){const mol=g/M[i];molC[i].textContent=nf(mol);const x=mol/b.coef[i];if(x<xi){xi=x;lim=i;}}else molC[i].textContent='—';});
    if(lim<0){res.textContent='—';yC.forEach(c=>c.textContent='—');return;}
    b.species.forEach((s,i)=>{const mol=xi*b.coef[i];if(i>=b.nR){molC[i].textContent=nf(mol);yC[i].textContent=nf(mol*M[i]);}else yC[i].textContent='−'+nf(mol*M[i]);});
    res.innerHTML=`Limiting reagent: <b>${esc(subs(b.species[lim]))}</b> · reaction extent ξ = ${nf(xi)} mol`;
  }
  box.append(el('div',{style:'overflow-x:auto'},t),res);
}

/* ---------- Loan / amortization ---------- */
function tLoan(){
  const s=Object.assign({P:'300000',r:'6.5',y:'30',m:'12',x:'0'},objOf(store.get('loan',{})));['P','r','y','m','x'].forEach(k=>s[k]=String(s[k]??''));
  tb.append(el('h4',{},'Loan'),fldIn('Principal','lP',s.P),fldIn('Annual rate %','lR',s.r),fldIn('Years','lY',s.y),fldIn('Payments / year','lM',s.m),fldIn('Extra / payment','lX',s.x));
  const out=el('div',{class:'out'}),cvs=el('canvas',{class:'timeline'}),tbl=el('div',{style:'max-height:340px;overflow:auto;margin-top:8px'});
  let csv='';
  const go=()=>{
    const P=gv('lP'),r=gv('lR')/100,Y=gv('lY'),m=gv('lM')||12,X=gv('lX')||0;store.set('loan',{P:$('#lP').value,r:$('#lR').value,y:$('#lY').value,m:$('#lM').value,x:$('#lX').value});
    if(![P,r,Y,m].every(isFinite)||P<=0||Y<=0){out.textContent='Fill in principal, rate and years';return;}
    const i=r/m,n=Math.round(Y*m),pay=i===0?P/n:P*i/(1-Math.pow(1+i,-n));
    let bal=P,ti=0,k=0;const rows=[],yearBal=[P];csv='Period,Payment,Interest,Principal,Balance\n';
    while(bal>0.005&&k<n+1){k++;const int=bal*i;let pr=Math.min(bal,pay+X-int);if(pr<=0){out.textContent='Payment doesn\'t cover the interest';return;}bal-=pr;ti+=int;rows.push([k,pr+int,int,pr,bal]);csv+=`${k},${(pr+int).toFixed(2)},${int.toFixed(2)},${pr.toFixed(2)},${bal.toFixed(2)}\n`;if(k%m===0)yearBal.push(bal);}
    yearBal.push(bal);
    out.innerHTML=`Payment <b>${money(pay+X)}</b>${X?` (${money(pay)} + ${money(X)} extra)`:''}<br>Payments: ${k} (${nf(k/m,4)} years)<br>Total interest <b>${money(ti)}</b> · total paid ${money(ti+P)}`;
    tbl.innerHTML='';const t=el('table',{class:'tt'});t.append(el('tr',{},...['#','Payment','Interest','Principal','Balance'].map(h=>el('th',{},h))));
    rows.forEach(r=>t.append(el('tr',{},el('td',{},String(r[0])),...r.slice(1).map(v=>el('td',{},money(v))))));tbl.append(t);
    requestAnimationFrame(()=>{const c=cvs,w=c.clientWidth,h=c.clientHeight,d=Math.min(2,devicePixelRatio||1);c.width=w*d;c.height=h*d;const x=c.getContext('2d');x.scale(d,d);
      const mx=yearBal.length-1,X0=30,X1=w-10,Y0=h-20,Y1=12;x.strokeStyle='#ffffff25';x.beginPath();x.moveTo(X0,Y1);x.lineTo(X0,Y0);x.lineTo(X1,Y0);x.stroke();
      // interest vs principal share per year
      x.fillStyle='#4fb3d9';x.strokeStyle=COLORS[0];x.lineWidth=2;x.beginPath();yearBal.forEach((b,j)=>{const px=X0+(X1-X0)*j/Math.max(1,mx),py=Y0-(Y0-Y1)*b/P;j?x.lineTo(px,py):x.moveTo(px,py);});x.stroke();
      x.fillStyle='#8b919b';x.font='10px '+MONO;x.fillText('balance by year',X0+6,Y1+10);x.fillText(String(mx-1)+' yr',X1-30,Y0+14);x.fillText(money(P).replace(/\.00$/,''),X0+6,Y1+24);});
  };
  tb.append(el('div',{class:'btnrow'},el('button',{class:'tbtn on',onclick:go},'Calculate'),el('button',{class:'tbtn',onclick:()=>copyText(csv)},'Copy schedule (CSV)'),el('button',{class:'tbtn',onclick:()=>{setField(inp);insert(`pmt(${gv('lR')/100}/${gv('lM')||12},${Math.round(gv('lY')*(gv('lM')||12))},${gv('lP')})`);}},'→ Calculator')),out,cvs,tbl);
  go();
}

/* ---------- Cash flow ---------- */
function tCash(){
  const s0=objOf(store.get('cash',{}));const s={r:String(s0.r??'8'),cf:arrOf(s0.cf).map(Number).filter(Number.isFinite)};if(!s.cf.length)s.cf=[-1000,300,350,400,450];
  tb.append(el('h4',{},'Cash flows'),fldIn('Discount rate %','cR',s.r));
  const list=el('div'),out=el('div',{class:'out'}),cvs=el('canvas',{class:'timeline'});
  let cf=s.cf.slice();
  const save=()=>store.set('cash',{r:$('#cR').value,cf});
  function rows(){
    list.innerHTML='';
    cf.forEach((v,t)=>{const ip=el('input',{class:'tin',value:String(v),inputmode:'decimal','data-kp':'1'});ip.oninput=()=>{const x=parseFloat(ip.value);cf[t]=isFinite(x)?x:0;save();calc();};
      list.append(el('div',{class:'fld'},el('label',{},t===0?'t = 0 (now)':'t = '+t),ip,el('button',{class:'tbtn',onclick:()=>{cf.splice(t,1);save();rows();calc();}},'×')));});
  }
  function calc(){
    const r=gv('cR')/100;if(!isFinite(r)){out.textContent='Enter a rate';return;}
    const npv=cf.reduce((a,c,t)=>a+c/Math.pow(1+r,t),0);let ir=NaN;try{ir=irr(cf);}catch(e){}
    const pb=(disc)=>{let cum=0;for(let t=0;t<cf.length;t++){const c=disc?cf[t]/Math.pow(1+r,t):cf[t],prevc=cum;cum+=c;if(prevc<0&&cum>=0)return t-1+(-prevc)/c;}return NaN;};
    const pvIn=cf.slice(1).reduce((a,c,t)=>a+c/Math.pow(1+r,t+1),0),pi=cf[0]?pvIn/Math.abs(cf[0]):NaN;
    out.innerHTML=`NPV <b>${money(npv)}</b> · IRR <b>${isFinite(ir)?nf(ir*100,5)+' %':'—'}</b><br>Payback ${isFinite(pb(false))?nf(pb(false),4)+' periods':'never'} · discounted ${isFinite(pb(true))?nf(pb(true),4):'never'}<br>Profitability index ${nf(pi,4)}`;
    requestAnimationFrame(()=>{const c=cvs,w=c.clientWidth,h=c.clientHeight,d=Math.min(2,devicePixelRatio||1);c.width=w*d;c.height=h*d;const x=c.getContext('2d');x.scale(d,d);
      let cum=0;const cums=cf.map(v=>cum+=v);const mx=Math.max(1,...cf.map(Math.abs),...cums.map(Math.abs));const y0=h/2,sc=(h/2-16)/mx,bw=(w-20)/cf.length;
      x.strokeStyle='#ffffff30';x.beginPath();x.moveTo(10,y0);x.lineTo(w-10,y0);x.stroke();
      cf.forEach((v,t)=>{x.fillStyle=v>=0?'#8fd16a':'#e86a8a';const bx=10+t*bw+bw*0.2;x.fillRect(bx,v>=0?y0-v*sc:y0,bw*0.6,Math.abs(v)*sc);x.fillStyle='#8b919b';x.font='10px '+MONO;x.fillText(String(t),bx+bw*0.22,h-3);});
      x.strokeStyle=COLORS[0];x.lineWidth=2;x.beginPath();cums.forEach((v,t)=>{const px=10+t*bw+bw/2,py=y0-v*sc;t?x.lineTo(px,py):x.moveTo(px,py);});x.stroke();
      x.fillStyle='#8b919b';x.fillText('bars = cash flow · line = cumulative',12,12);});
  }
  $('#cR')&&0;
  tb.append(list,el('div',{class:'btnrow'},
    el('button',{class:'tbtn',onclick:()=>{cf.push(cf.length?cf[cf.length-1]:0);save();rows();calc();}},'+ Period'),
    el('button',{class:'tbtn',onclick:()=>{if(state.data.L1.length){cf=state.data.L1.slice();save();rows();calc();}else toast('L1 is empty');}},'Load from L1'),
    el('button',{class:'tbtn',onclick:()=>{setField(inp);insert(`npv(${gv('cR')/100},{${cf.join(',')}})`);}},'→ Calculator')),out,cvs);
  $('#cR').oninput=()=>{save();calc();};
  rows();calc();
}

/* ---------- Scratch (Apple Pencil) ---------- */
const SC={canvas:null,color:'#ece9e2',erase:false,pencilOnly:false};
function tScratch(){
  const bar=el('div',{class:'btnrow',style:'margin-top:0'});
  const colors=['#ece9e2','#f2a33a','#4fb3d9','#e86a8a'];
  colors.forEach(c=>bar.append(el('button',{class:'tbtn'+(SC.color===c&&!SC.erase?' on':''),style:`color:${c}`,onclick:()=>{SC.color=c;SC.erase=false;renderTools(true);}},'●')));
  bar.append(el('button',{class:'tbtn'+(SC.erase?' on':''),onclick:()=>{SC.erase=!SC.erase;renderTools(true);}},'Eraser'),
    el('button',{class:'tbtn'+(SC.pencilOnly?' on':''),title:'Ignore finger touches (palm rejection)',onclick:()=>{SC.pencilOnly=!SC.pencilOnly;renderTools(true);}},'✎ Pencil only'),
    el('button',{class:'tbtn',onclick:()=>{const c=SC.canvas;c.getContext('2d').clearRect(0,0,c.width,c.height);}},'Clear'));
  const wrap=el('div',{class:'scratch'});
  if(!SC.canvas){
    const c=document.createElement('canvas');SC.canvas=c;let last=null;
    c.addEventListener('pointerdown',e=>{if(SC.pencilOnly&&e.pointerType==='touch')return;c.setPointerCapture(e.pointerId);last={x:e.offsetX,y:e.offsetY};});
    c.addEventListener('pointermove',e=>{if(!last)return;const x=c.getContext('2d'),d=c.width/c.clientWidth;x.lineCap='round';x.lineJoin='round';
      x.globalCompositeOperation=SC.erase?'destination-out':'source-over';x.strokeStyle=SC.color;x.lineWidth=(SC.erase?18:e.pointerType==='pen'?1+e.pressure*3.5:2.5)*d;
      x.beginPath();x.moveTo(last.x*d,last.y*d);x.lineTo(e.offsetX*d,e.offsetY*d);x.stroke();last={x:e.offsetX,y:e.offsetY};});
    ['pointerup','pointercancel'].forEach(t=>c.addEventListener(t,()=>last=null));
  }
  wrap.append(SC.canvas);tb.append(bar,wrap);
  requestAnimationFrame(()=>{const c=SC.canvas,w=c.clientWidth,h=c.clientHeight,d=Math.min(2,devicePixelRatio||1);if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){const keep=document.createElement('canvas');keep.width=c.width;keep.height=c.height;if(c.width)keep.getContext('2d').drawImage(c,0,0);c.width=Math.round(w*d);c.height=Math.round(h*d);if(keep.width)c.getContext('2d').drawImage(keep,0,0);}});
}
