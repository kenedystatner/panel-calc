"use strict";
/* ============================================================
   Raven's Calculator — math engine
   values: number | Array (list / matrix) | Cx (complex) | Q (quantity with units) | Rec (labelled result)
   ============================================================ */
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const arrOf=v=>Array.isArray(v)?v:[], objOf=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const store={get(k,d){try{const v=localStorage.getItem('pc2_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('pc2_'+k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem('pc2_'+k)}catch(e){}}};

const state={
  deg:store.get('deg',false)===true, fmt:['norm','sci','eng'].includes(store.get('fmt'))?store.get('fmt'):'norm', sig:[0,'auto',2,3,4,5,6].includes(store.get('sig'))?store.get('sig'):0, cplx:store.get('cplx',false)===true, cu:store.get('cu',true)!==false, polar:store.get('polar',false)===true,
  vars:{}, vmeta:{}, ans:0, hist:[], data:{L1:[],L2:[],L3:[],L4:[]},
};

class Cx{constructor(re,im){this.re=re;this.im=im;}}
class Q{constructor(v,d,u){this.v=v;this.d=d;this.u=u||null;}}
class Rec{constructor(f){this.f=f;}}
const isCx=v=>v instanceof Cx, isQ=v=>v instanceof Q, isRec=v=>v instanceof Rec;
const isMat=v=>Array.isArray(v)&&v.length>0&&v.every(r=>Array.isArray(r));
const Z7=[0,0,0,0,0,0,0];
const D=(...a)=>{const d=Z7.slice();a.forEach((x,i)=>d[i]=x);return d;};
const dimZero=d=>d.every(x=>Math.abs(x)<1e-12);
const dimEq=(a,b)=>a.every((x,i)=>Math.abs(x-b[i])<1e-12);
const qn=q=>dimZero(q.d)&&!q.u?q.v:(dimZero(q.d)&&q.u&&!q.u.keep?q.v:q);
const cn=z=>Math.abs(z.im)<=1e-14*Math.max(1,Math.abs(z.re))?z.re:z;

const SUPD='⁻⁰¹²³⁴⁵⁶⁷⁸⁹', SUBD='₀₁₂₃₄₅₆₇₈₉';
const sup=s=>String(s).replace(/[-0-9]/g,c=>SUPD['-0123456789'.indexOf(c)]);
const unsup=s=>String(s).replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]/g,c=>'-0123456789'[SUPD.indexOf(c)]);
const subs=s=>String(s).replace(/([A-Za-z)\]])(\d+)/g,(m,a,d)=>a+d.replace(/\d/g,c=>SUBD[+c]));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function num(v){
  if(typeof v==='number')return v;
  if(isQ(v)){if(dimZero(v.d))return v.v;throw Error('Needs a plain number, got units ('+dimStr(v.d)+')');}
  if(isCx(v))throw Error('This function doesn\'t accept complex numbers');
  if(Array.isArray(v))throw Error('Expected a number, got a list');
  if(isRec(v))throw Error('Expected a number, got a result record');
  return NaN;
}

/* ---------- complex ---------- */
const CX={
  add:(a,b)=>new Cx(a.re+b.re,a.im+b.im), sub:(a,b)=>new Cx(a.re-b.re,a.im-b.im),
  mul:(a,b)=>new Cx(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re),
  div:(a,b)=>{const d=b.re*b.re+b.im*b.im;return new Cx((a.re*b.re+a.im*b.im)/d,(a.im*b.re-a.re*b.im)/d);},
  exp:z=>{const e=Math.exp(z.re);return new Cx(e*Math.cos(z.im),e*Math.sin(z.im));},
  ln:z=>new Cx(Math.log(Math.hypot(z.re,z.im)),Math.atan2(z.im,z.re)),
  sqrt:z=>{const r=Math.hypot(z.re,z.im);return new Cx(Math.sqrt((r+z.re)/2),(z.im<0?-1:1)*Math.sqrt((r-z.re)/2));},
  pow:(a,b)=>{
    if(a.re===0&&a.im===0)return new Cx(b.re===0&&b.im===0?1:0,0);
    if(b.im===0&&Number.isInteger(b.re)&&Math.abs(b.re)<=64){let r=new Cx(1,0),base=a,n=Math.abs(b.re);while(n){if(n&1)r=CX.mul(r,base);base=CX.mul(base,base);n>>=1;}return b.re<0?CX.div(new Cx(1,0),r):r;}
    return CX.exp(CX.mul(b,CX.ln(a)));
  },
};
const toCx=v=>isCx(v)?v:new Cx(num(v),0);

/* ---------- units ---------- */
const UN={
  m:[1,D(1),1],g:[1e-3,D(0,1),1],s:[1,D(0,0,1),1],A:[1,D(0,0,0,1),1],K:[1,D(0,0,0,0,1),1],mol:[1,D(0,0,0,0,0,1),1],cd:[1,D(0,0,0,0,0,0,1),1],
  Hz:[1,D(0,0,-1),1],N:[1,D(1,1,-2),1],Pa:[1,D(-1,1,-2),1],J:[1,D(2,1,-2),1],W:[1,D(2,1,-3),1],C:[1,D(0,0,1,1),1],V:[1,D(2,1,-3,-1),1],
  'Ω':[1,D(2,1,-3,-2),1],ohm:[1,D(2,1,-3,-2),1],S:[1,D(-2,-1,3,2),1],F:[1,D(-2,-1,4,2),1],H:[1,D(2,1,-2,-2),1],T:[1,D(0,1,-2,-1),1],Wb:[1,D(2,1,-2,-1),1],
  L:[1e-3,D(3),1],l:[1e-3,D(3),1],eV:[1.602176634e-19,D(2,1,-2),1],Wh:[3600,D(2,1,-2),1],bar:[1e5,D(-1,1,-2),1],M:[1000,D(-3,0,0,0,0,1),1],cal:[4.184,D(2,1,-2),1],
  min:[60,D(0,0,1)],h:[3600,D(0,0,1)],hr:[3600,D(0,0,1)],day:[86400,D(0,0,1)],wk:[604800,D(0,0,1)],yr:[31557600,D(0,0,1)],
  in:[0.0254,D(1)],ft:[0.3048,D(1)],yd:[0.9144,D(1)],mi:[1609.344,D(1)],nmi:[1852,D(1)],'Å':[1e-10,D(1)],
  lb:[0.45359237,D(0,1)],lbm:[0.45359237,D(0,1)],oz:[0.028349523125,D(0,1)],ton:[907.18474,D(0,1)],t:[1000,D(0,1)],tonne:[1000,D(0,1)],slug:[14.5939029,D(0,1)],amu:[1.66053906660e-27,D(0,1)],Da:[1.66053906660e-27,D(0,1)],
  lbf:[4.4482216152605,D(1,1,-2)],kip:[4448.2216152605,D(1,1,-2)],kgf:[9.80665,D(1,1,-2)],dyn:[1e-5,D(1,1,-2)],
  psi:[6894.757293168,D(-1,1,-2)],ksi:[6894757.293168,D(-1,1,-2)],atm:[101325,D(-1,1,-2)],mmHg:[133.322387415,D(-1,1,-2)],torr:[133.322368421,D(-1,1,-2)],inHg:[3386.389,D(-1,1,-2)],
  BTU:[1055.05585262,D(2,1,-2)],hp:[745.69987158,D(2,1,-3)],erg:[1e-7,D(2,1,-2)],
  gal:[3.785411784e-3,D(3)],qt:[9.46352946e-4,D(3)],floz:[2.95735295625e-5,D(3)],cc:[1e-6,D(3)],
  mph:[0.44704,D(1,0,-1)],kph:[1/3.6,D(1,0,-1)],knot:[0.514444,D(1,0,-1)],kn:[0.514444,D(1,0,-1)],
  ac:[4046.8564224,D(2)],ha:[1e4,D(2)],rpm:[1/60,D(0,0,-1)],rad:[1,D()],deg:[Math.PI/180,D()],'°':[Math.PI/180,D()],
  '°C':[1,D(0,0,0,0,1),0,273.15],degC:[1,D(0,0,0,0,1),0,273.15],'°F':[5/9,D(0,0,0,0,1),0,459.67*5/9],degF:[5/9,D(0,0,0,0,1),0,459.67*5/9],'°R':[5/9,D(0,0,0,0,1)],
};
const PFX={Y:1e24,Z:1e21,E:1e18,P:1e15,T:1e12,G:1e9,M:1e6,k:1e3,h:1e2,da:10,d:0.1,c:1e-2,m:1e-3,'μ':1e-6,u:1e-6,n:1e-9,p:1e-12,f:1e-15,a:1e-18};
const PRE={'-24':'y','-21':'z','-18':'a','-15':'f','-12':'p','-9':'n','-6':'μ','-3':'m','0':'','3':'k','6':'M','9':'G','12':'T','15':'P','18':'E'};
function unitAtom(n){
  if(UN[n])return UN[n];
  if(n.startsWith('da')&&UN[n.slice(2)]&&UN[n.slice(2)][2]){const u=UN[n.slice(2)];return[u[0]*10,u[1]];}
  const p=n[0],r=n.slice(1);
  if(PFX[p]&&UN[r]&&UN[r][2]){const u=UN[r];return[u[0]*PFX[p],u[1]];}
  throw Error('Unknown unit "'+n+'"');
}
function parseUnit(str){
  const s=str.replace(/\s+/g,'').replace(/µ/g,'μ');
  if(!s)throw Error('Empty unit [ ]');
  let i=0;
  const mulU=(a,b,sg)=>({f:sg>0?a.f*b.f:a.f/b.f,d:a.d.map((x,k)=>x+sg*b.d[k]),o:0});
  function term(){let r=factor();while(i<s.length){const ch=s[i];if('*·×.'.includes(ch)){i++;r=mulU(r,factor(),1);}else if(ch==='/'){i++;r=mulU(r,factor(),-1);}else break;}return r;}
  function factor(){
    let a;
    if(s[i]==='('){i++;a=term();if(s[i]!==')')throw Error('Missing ) in unit');i++;}
    else{
      const m=s.slice(i).match(/^\d+(\.\d+)?/);
      if(m){i+=m[0].length;a={f:+m[0],d:Z7.slice(),o:0};}
      else{const n=s.slice(i).match(/^[A-Za-zΩμ°Å]+/);if(!n)throw Error('Bad unit "'+str+'"');i+=n[0].length;const u=unitAtom(n[0]);a={f:u[0],d:u[1].slice(),o:u[3]||0};}
    }
    let e=null;
    if(s[i]==='^'){i++;const m=s.slice(i).match(/^[-−]?\d+/);if(!m)throw Error('Bad unit exponent');i+=m[0].length;e=parseInt(m[0].replace('−','-'));}
    else{const m=s.slice(i).match(/^⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/);if(m){i+=m[0].length;e=parseInt(unsup(m[0]));}}
    if(e!==null)a={f:Math.pow(a.f,e),d:a.d.map(x=>x*e),o:0};
    return a;
  }
  const r=term();if(i<s.length)throw Error('Bad unit "'+str+'"');
  return{f:r.f,d:r.d,o:r.o||0,s:str.trim()};
}
const BN=['m','kg','s','A','K','mol','cd'];
function dimStr(d){
  const nu=[],de=[];
  d.forEach((x,i)=>{if(Math.abs(x)<1e-12)return;const t=BN[i]+(Math.abs(x)!==1?sup(Math.abs(x)):'');(x>0?nu:de).push(t);});
  if(!nu.length&&!de.length)return'1';
  return(nu.join('·')||'1')+(de.length?'/'+(de.length>1?'('+de.join('·')+')':de[0]):'');
}
const NAMED=[['M',D(-3,0,0,0,0,1)],['N',D(1,1,-2)],['J',D(2,1,-2)],['W',D(2,1,-3)],['Pa',D(-1,1,-2)],['C',D(0,0,1,1)],['V',D(2,1,-3,-1)],['Ω',D(2,1,-3,-2)],['F',D(-2,-1,4,2)],['H',D(2,1,-2,-2)],['T',D(0,1,-2,-1)],['Wb',D(2,1,-2,-1)],['S',D(-2,-1,3,2)],['Hz',D(0,0,-1)],['m',D(1)],['s',D(0,0,1)],['A',D(0,0,0,1)],['K',D(0,0,0,0,1)],['mol',D(0,0,0,0,0,1)],['g',D(0,1)]];
const simpleU=u=>!/[·\/]/.test(u.s);
const prettyU=s=>String(s).replace(/\^\(?(-?\d+)\)?/g,(m,e)=>sup(e)).replace(/\*/g,'·');
function applyUnit(v,U){
  if(Array.isArray(v))return v.map(x=>applyUnit(x,U));
  if(isQ(v))return qop(v,new Q(U.f,U.d.slice(),{s:U.s,f:U.f,o:0,d:U.d.slice()}),'*');
  const x=num(v),si=x*U.f+(U.o||0);
  if(dimZero(U.d))return si;
  return new Q(si,U.d.slice(),{s:U.s,f:U.f,o:U.o||0,d:U.d.slice()});
}
function convert(v,U){
  if(Array.isArray(v))return v.map(x=>convert(x,U));
  if(!isQ(v)){
    if(typeof v==='number'&&dimZero(U.d))return new Q(v,Z7.slice(),{s:U.s,f:U.f,o:0,keep:1});
    throw Error('Nothing to convert — attach a unit first, e.g. 5[ft] → [m]');
  }
  if(!dimEq(v.d,U.d))throw Error('Can\'t convert '+dimStr(v.d)+' to '+U.s+' ('+dimStr(U.d)+')');
  return new Q(v.v,v.d,{s:U.s,f:U.f,o:U.o||0,keep:1});
}
// units the person typed, carried through * and / so a result can be shown in them (L, M, mol, kN…)
function hintsOf(A,B){const h=[];for(const q of[A,B]){if(q.h)h.push(...q.h);if(q.u&&q.u.d&&!q.u.o&&!q.u.c)h.push(q.u);}return h.slice(-8);}
function qop(a,b,op){
  if(isCx(a)||isCx(b))throw Error('Units with complex numbers aren\'t supported');
  const pa=!isQ(a),pb=!isQ(b);
  const A=pa?new Q(num(a),Z7):a,B=pb?new Q(num(b),Z7):b;
  if(op==='+'||op==='-'){
    if(!dimEq(A.d,B.d))throw Error('Units don\'t match: '+dimStr(A.d)+' '+op+' '+dimStr(B.d));
    if(A.u&&B.u&&A.u.o&&B.u.o){ // temperatures: treat 2nd as a difference
      if(op==='+')return new Q(A.v+B.v-B.u.o,A.d,A.u);
      return new Q(A.v-B.v,A.d,{s:'K',f:1,o:0});
    }
    return qn(new Q(op==='+'?A.v+B.v:A.v-B.v,A.d,A.u||B.u));
  }
  if(op==='*'||op==='/'){
    const d=A.d.map((x,i)=>op==='*'?x+B.d[i]:x-B.d[i]);let u=null;
    if(pa&&B.u&&op==='*')u=B.u;
    else if(pb&&A.u)u=A.u;
    else if(A.u&&B.u&&simpleU(A.u)&&simpleU(B.u)&&!A.u.o&&!B.u.o)u={s:A.u.s+(op==='*'?'·':'/')+B.u.s,f:op==='*'?A.u.f*B.u.f:A.u.f/B.u.f,o:0};
    if(u&&u.o&&!(pa||pb))u=null;
    if(u&&!(pa||pb)&&d.filter(x=>Math.abs(x)>1e-12).length===1&&d.some(x=>Math.abs(x-1)<1e-12))u=null;
    const r=new Q(op==='*'?A.v*B.v:A.v/B.v,d,u);
    if(!u)r.h=hintsOf(A,B);
    return dimZero(d)?r.v:r;
  }
  if(op==='^'){
    if(!pb)throw Error('An exponent can\'t have units');
    const e=B.v,d=A.d.map(x=>x*e);
    if(!d.every(x=>Math.abs(x-Math.round(x))<1e-9))throw Error('Fractional power of '+dimStr(A.d));
    let u=null;if(A.u&&simpleU(A.u)&&!A.u.o&&Number.isInteger(e))u={s:A.u.s+sup(e),f:Math.pow(A.u.f,e),o:0};
    const r=new Q(Math.pow(A.v,e),d.map(Math.round),u);return dimZero(r.d)?r.v:r;
  }
}

/* ---------- arithmetic ---------- */
function nop(a,b,op){
  switch(op){
    case'+':return a+b;case'-':return a-b;case'*':return a*b;case'/':return a/b;
    case'^':{const r=Math.pow(a,b);if(Number.isNaN(r)&&a<0){if(state.cplx)return cn(CX.pow(new Cx(a,0),new Cx(b,0)));
      // real mode: a negative base to a power p/q with odd q has a real answer, e.g. (−8)^(1/3) = −2, (−8)^(2/3) = 4
      for(let q=1;q<100;q+=2){const p=Math.round(b*q);if(Math.abs(p/q-b)<1e-12*Math.max(1,Math.abs(b)))return(p%2?-1:1)*Math.pow(-a,b);}}return r;}
  }
}
function bin(a,b,op){
  if(typeof a==='number'&&typeof b==='number')return nop(a,b,op);
  const A=Array.isArray(a),B=Array.isArray(b);
  if(A&&B&&op==='*'&&isMat(a)&&isMat(b))return mmul(a,b);   // A·B on two matrices is the matrix product
  if(A||B){
    if(A&&B){if(a.length!==b.length)throw Error('List lengths differ ('+a.length+' vs '+b.length+')');return a.map((x,i)=>bin(x,b[i],op));}
    return A?a.map(x=>bin(x,b,op)):b.map(y=>bin(a,y,op));
  }
  if(isRec(a)||isRec(b))throw Error('Can\'t do arithmetic on a labelled result');
  if(isQ(a)||isQ(b))return qop(a,b,op);
  if(isCx(a)||isCx(b)){const x=toCx(a),y=toCx(b);return cn(op==='+'?CX.add(x,y):op==='-'?CX.sub(x,y):op==='*'?CX.mul(x,y):op==='/'?CX.div(x,y):CX.pow(x,y));}
  return NaN;
}
function neg(v){
  if(typeof v==='number')return -v;
  if(Array.isArray(v))return v.map(neg);
  if(isCx(v))return new Cx(-v.re,-v.im);
  if(isQ(v))return new Q(-v.v,v.d,v.u&&v.u.o?null:v.u);
  return num(v);
}
const mapv=(v,f)=>Array.isArray(v)?v.map(x=>mapv(x,f)):f(v);
const flat=a=>{const o=[];const w=v=>Array.isArray(v)?v.forEach(w):o.push(v);w(a);return o;};
const flatn=a=>flat(a).map(num);

/* ---------- special functions ---------- */
function gamma(z){if(z<0.5)return Math.PI/(Math.sin(Math.PI*z)*gamma(1-z));z-=1;const p=[0.99999999999980993,676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61503916999185,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];let x=p[0];for(let i=1;i<9;i++)x+=p[i]/(z+i);const t=z+7.5;return Math.sqrt(2*Math.PI)*Math.pow(t,z+0.5)*Math.exp(-t)*x;}
function gammaln(x){const c=[76.18009172947146,-86.50532032941677,24.01409824083091,-1.231739572450155,0.1208650973866179e-2,-0.5395239384953e-5];let y=x,tmp=x+5.5;tmp-=(x+0.5)*Math.log(tmp);let ser=1.000000000190015;for(const cj of c)ser+=cj/++y;return -tmp+Math.log(2.5066282746310005*ser/x);}
function fact(n){if(Number.isInteger(n)&&n>=0){if(n>170)return Infinity;let r=1;for(let i=2;i<=n;i++)r*=i;return r;}if(Number.isInteger(n)&&n<0)return NaN;return gamma(n+1);}
function erfc(x){
  if(Number.isNaN(x))return NaN;if(x<0)return 2-erfc(-x);
  if(x<2.5){let term=x,s=x;for(let n=1;n<200;n++){term*=2*x*x/(2*n+1);s+=term;if(term<1e-17*s)break;}return 1-2/Math.sqrt(Math.PI)*Math.exp(-x*x)*s;}
  if(x>27)return 0;let t=x;for(let n=80;n>=1;n--)t=x+(n/2)/t;return Math.exp(-x*x)/Math.sqrt(Math.PI)/t;
}
function erfcOld(x){const z=Math.abs(x),t=1/(1+0.5*z);const r=t*Math.exp(-z*z-1.26551223+t*(1.00002368+t*(0.37409196+t*(0.09678418+t*(-0.18628806+t*(0.27886807+t*(-1.13520398+t*(1.48851587+t*(-0.82215223+t*0.17087277)))))))));return x>=0?r:2-r;}
const Phi=x=>0.5*erfc(-x/Math.SQRT2);
function invnorm(p,m=0,s=1){if(p<=0)return -Infinity;if(p>=1)return Infinity;const a=[-3.969683028665376e+01,2.209460984245205e+02,-2.759285104469687e+02,1.383577518672690e+02,-3.066479806614716e+01,2.506628277459239e+00],b=[-5.447609879822406e+01,1.615858368580409e+02,-1.556989798598866e+02,6.680131188771972e+01,-1.328068155288572e+01],c=[-7.784894002430293e-03,-3.223964580411365e-01,-2.400758277161838e+00,-2.549732539343734e+00,4.374664141464968e+00,2.938163982698783e+00],d=[7.784695709041462e-03,3.224671290700398e-01,2.445134137142996e+00,3.754408661907416e+00];const pl=0.02425;let q,r,x;if(p<pl){q=Math.sqrt(-2*Math.log(p));x=(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);}else if(p<=1-pl){q=p-0.5;r=q*q;x=(((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/(((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);}else{q=Math.sqrt(-2*Math.log(1-p));x=-(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);}return m+s*x;}
function gammp(a,x){if(x<=0)return 0;if(x<a+1){let ap=a,sum=1/a,del=sum;for(let n=0;n<1000;n++){ap++;del*=x/ap;sum+=del;if(Math.abs(del)<Math.abs(sum)*1e-15)break;}return sum*Math.exp(-x+a*Math.log(x)-gammaln(a));}let b=x+1-a,c=1e300,d=1/b,h=d;for(let i=1;i<1000;i++){const an=-i*(i-a);b+=2;d=an*d+b;if(Math.abs(d)<1e-300)d=1e-300;c=b+an/c;if(Math.abs(c)<1e-300)c=1e-300;d=1/d;const del=d*c;h*=del;if(Math.abs(del-1)<1e-15)break;}return 1-Math.exp(-x+a*Math.log(x)-gammaln(a))*h;}
function betacf(a,b,x){const FP=1e-300;const qab=a+b,qap=a+1,qam=a-1;let c=1,d=1-qab*x/qap;if(Math.abs(d)<FP)d=FP;d=1/d;let h=d;for(let m=1;m<=400;m++){const m2=2*m;let aa=m*(b-m)*x/((qam+m2)*(a+m2));d=1+aa*d;if(Math.abs(d)<FP)d=FP;c=1+aa/c;if(Math.abs(c)<FP)c=FP;d=1/d;h*=d*c;aa=-(a+m)*(qab+m)*x/((a+m2)*(qap+m2));d=1+aa*d;if(Math.abs(d)<FP)d=FP;c=1+aa/c;if(Math.abs(c)<FP)c=FP;d=1/d;const del=d*c;h*=del;if(Math.abs(del-1)<1e-15)break;}return h;}
function betai(a,b,x){if(x<=0)return 0;if(x>=1)return 1;const bt=Math.exp(gammaln(a+b)-gammaln(a)-gammaln(b)+a*Math.log(x)+b*Math.log(1-x));return x<(a+1)/(a+b+2)?bt*betacf(a,b,x)/a:1-bt*betacf(b,a,1-x)/b;}
function tcdf(t,df){if(!isFinite(t))return t>0?1:0;const p=0.5*betai(df/2,0.5,df/(df+t*t));return t>0?1-p:p;}
const tpdf=(t,df)=>Math.exp(gammaln((df+1)/2)-gammaln(df/2))/Math.sqrt(df*Math.PI)*Math.pow(1+t*t/df,-(df+1)/2);
function bisect(g,a,b,it=200){let fa=g(a),fb=g(b);if(!(fa*fb<=0))return NaN;for(let i=0;i<it;i++){const m=(a+b)/2,fm=g(m);if(fa*fm<=0){b=m;fb=fm;}else{a=m;fa=fm;}}return(a+b)/2;}
const invt=(p,df)=>bisect(t=>tcdf(t,df)-p,-1e4,1e4);
function nCr(n,k){if(k<0||k>n)return 0;k=Math.min(k,n-k);let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return Number.isInteger(n)&&Number.isInteger(k)?Math.round(r):r;}
function nPr(n,k){if(k<0||k>n)return 0;let r=1;for(let i=0;i<k;i++)r*=(n-i);return r;}
const mean=x=>{if(!x.length)throw Error('Empty list');return x.reduce((a,b)=>a+b,0)/x.length;};
const variance=(x,pop)=>{if(x.length<(pop?1:2))throw Error('Need more data');const m=mean(x);return x.reduce((a,b)=>a+(b-m)**2,0)/(x.length-(pop?0:1));};
function pctl(x,p){const s=x.slice().sort((a,b)=>a-b);if(!s.length)throw Error('Empty list');const h=(s.length-1)*p,lo=Math.floor(h);return s[lo]+(s[Math.min(lo+1,s.length-1)]-s[lo])*(h-lo);}
function pvf(r,n,pmt,fv=0){return r===0?pmt*n+fv:pmt*(1-Math.pow(1+r,-n))/r+fv*Math.pow(1+r,-n);}
function irr(cf){const f=r=>cf.reduce((s,c,t)=>s+c/Math.pow(1+r,t),0);let r=0.1;for(let i=0;i<80;i++){const v=f(r),h=1e-7,d=(f(r+h)-v)/h;if(!isFinite(d)||d===0)break;const nr=r-v/d;if(Math.abs(nr-r)<1e-12)return nr;r=nr;if(r<=-0.999)break;}return isFinite(r)&&Math.abs(f(r))<1e-6?r:bisect(f,-0.99,10);}
function linreg(X,Y){if(X.length!==Y.length||X.length<2)throw Error('Needs two lists of equal length');const mx=mean(X),my=mean(Y);let sxy=0,sxx=0,syy=0;for(let i=0;i<X.length;i++){sxy+=(X[i]-mx)*(Y[i]-my);sxx+=(X[i]-mx)**2;syy+=(Y[i]-my)**2;}const m=sxy/sxx;return{m,b:my-m*mx,r:sxy/Math.sqrt(sxx*syy)};}
const snap=v=>Math.abs(v)<1e-15?0:v;
const toR=(v,E)=>E.deg?v*Math.PI/180:v, fromR=(v,E)=>E.deg?v*180/Math.PI:v;

/* ---------- matrices ---------- */
function asMat(v){if(!isMat(v))throw Error('Expected a matrix, e.g. {{1,2},{3,4}}');const n=v[0].length;if(!v.every(r=>r.length===n))throw Error('Matrix rows must be the same length');return v.map(r=>r.map(num));}
function det(A){A=asMat(A);const n=A.length;if(A[0].length!==n)throw Error('det needs a square matrix');const M=A.map(r=>r.slice());let d=1;for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;if(M[p][c]===0)return 0;if(p!==c){[M[p],M[c]]=[M[c],M[p]];d=-d;}d*=M[c][c];for(let r=c+1;r<n;r++){const f=M[r][c]/M[c][c];for(let k=c;k<n;k++)M[r][k]-=f*M[c][k];}}return d;}
function gaussJ(A,B){const n=A.length;const M=A.map((r,i)=>r.concat(B[i]));for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;if(Math.abs(M[p][c])<1e-14)throw Error('Matrix is singular');[M[p],M[c]]=[M[c],M[p]];const pv=M[c][c];for(let k=0;k<M[c].length;k++)M[c][k]/=pv;for(let r=0;r<n;r++){if(r===c)continue;const f=M[r][c];if(f)for(let k=0;k<M[r].length;k++)M[r][k]-=f*M[c][k];}}return M.map(r=>r.slice(n).map(snapRel));}
const snapRel=v=>Math.abs(v)<1e-13?0:v;
function inv(A){A=asMat(A);if(A[0].length!==A.length)throw Error('inv needs a square matrix');return gaussJ(A,A.map((_,i)=>A.map((_,j)=>i===j?1:0)));}
function mmul(A,B){
  const av=!isMat(A),bv=!isMat(B);
  const a=av?[flatn(A)]:asMat(A),b=bv?flatn(B).map(x=>[x]):asMat(B);
  if(a[0].length!==b.length)throw Error('Size mismatch: '+a.length+'×'+a[0].length+' · '+b.length+'×'+b[0].length);
  const r=a.map(row=>b[0].map((_,j)=>{let s=0,m=0;row.forEach((x,k)=>{const p=x*b[k][j];s+=p;m=Math.max(m,Math.abs(p));});return Math.abs(s)<=1e-12*m?0:s;}));
  if(bv)return r.map(x=>x[0]);if(av)return r[0];return r;
}

/* ---------- calculus helpers ---------- */
function tanhSinh(f,a,b){
  // double-exponential quadrature; nodes near the ends are placed by their distance to the end,
  // so singular endpoints (1/√x, ln x, x^−0.9) keep full precision
  const d=(b-a)/2;let prev=NaN;
  for(let lvl=0;lvl<=9;lvl++){const h=Math.pow(2,-lvl),K=Math.ceil(4.5/h);let s=0;
    for(let k=-K;k<=K;k++){const t=k*h,u=Math.PI/2*Math.sinh(t),e2=Math.exp(-2*Math.abs(u)),gap=2*e2/(1+e2),w=Math.PI/2*Math.cosh(t)*4*e2/((1+e2)*(1+e2));
      if(gap===0||w===0)continue;const x=t>=0?b-d*gap:a+d*gap;if(x<=a||x>=b)continue;const fx=f(x);if(Number.isFinite(fx))s+=w*fx;}
    s*=h*d;if(lvl>2&&Math.abs(s-prev)<1e-12*Math.max(1,Math.abs(s)))return s;prev=s;}
  return prev;
}
function simpson(f,a,b){
  if(a===b)return 0;
  if(!isFinite(f(a))||!isFinite(f(b)))return tanhSinh(f,a,b);
  const safe=x=>{let v=f(x);if(!isFinite(v)){const h=(b-a)*1e-9;v=f(x+(x===a?h:-h));}return v;};
  const fa=safe(a),fb=safe(b),m=(a+b)/2,fm=f(m),whole=(b-a)/6*(fa+4*fm+fb);
  return asr(f,a,b,fa,fb,fm,whole,1e-10,48);
}
function asr(f,a,b,fa,fb,fm,whole,eps,depth){const m=(a+b)/2,lm=(a+m)/2,rm=(m+b)/2,flm=f(lm),frm=f(rm);const left=(m-a)/6*(fa+4*flm+fm),right=(b-m)/6*(fm+4*frm+fb),d=left+right-whole;if(depth<=0||Math.abs(d)<=15*eps)return left+right+d/15;return asr(f,a,m,fa,fm,flm,left,eps/2,depth-1)+asr(f,m,b,fm,fb,frm,right,eps/2,depth-1);}
// Does the integral blow up near an endpoint (or at infinity)? Compare the contribution of
// successive decades: for a convergent integral they shrink, for 1/x they stay the same, for 1/x² they grow.
function decadeDiverges(piece){
  const g=[3,4,5,6,7].map(piece);if(g.some(x=>!Number.isFinite(x)))return true;
  const a=g.map(Math.abs),tot=Math.abs(g.reduce((s,x)=>s+x,0))+1e-300;
  if(a[4]<1e-9*Math.max(1,tot))return false;
  return a[4]>=0.97*a[3]&&a[3]>=0.97*a[2];
}
function logPiece(f,x0,w,dir){return k=>{const s1=Math.log(w)-(k+1)*Math.LN10,s2=Math.log(w)-k*Math.LN10;return gl(s=>{const t=Math.exp(s);return f(x0+dir*t)*t;},s1,s2);};}
function gl(f,a,b){const X=[0.1488743389816312,0.4333953941292472,0.6794095682990244,0.8650633666889845,0.9739065285171717],W=[0.2955242247147529,0.2692667193099963,0.2190863625159820,0.1494513491505806,0.0666713443086881];
  let s=0;const m=(a+b)/2,r=(b-a)/2;for(let i=0;i<5;i++)s+=W[i]*(f(m-r*X[i])+f(m+r*X[i]));return s*r;}
function tailDiverges(f,x0,dir){return decadeDiverges(k=>{const s1=(k-1)*Math.LN10,s2=k*Math.LN10;return gl(s=>{const t=Math.exp(s);return f(x0+dir*t)*t;},s1,s2);});}
// look for a point inside (a, b) where the function blows up: a non-finite sample or a tall spike,
// located precisely by maximising |f|, and confirmed by |f| still growing as we close in on it
function interiorSingularity(f,a,b){
  const N=1200,w=b-a,xs=[],ys=[];
  for(let i=1;i<N;i++){const x=a+w*i/N;xs.push(x);ys.push(f(x));}
  const mags=ys.map(y=>Number.isFinite(y)?Math.abs(y):Infinity),fin=mags.filter(Number.isFinite).sort((p,q)=>p-q);
  const ref=(fin.length?fin[Math.floor(fin.length*0.9)]:0)||1e-300;
  let bi=-1,bm=0;mags.forEach((m,i)=>{if(m>bm&&m>3*ref){bm=m;bi=i;}});
  if(bi<0)return null;
  let lo=bi>0?xs[bi-1]:a+w*1e-12,hi=bi<xs.length-1?xs[bi+1]:b-w*1e-12;
  if(!Number.isFinite(mags[bi]))return Math.abs(xs[bi])<1e-12*w?0:xs[bi];
  const g=x=>{const y=Math.abs(f(x));return Number.isFinite(y)?y:Infinity;};
  for(let it=0;it<200&&hi-lo>1e-15*Math.max(1,Math.abs(lo));it++){const m1=lo+(hi-lo)*0.382,m2=lo+(hi-lo)*0.618,g1=g(m1),g2=g(m2);if(g1===Infinity){lo=hi=m1;break;}if(g2===Infinity){lo=hi=m2;break;}if(g1>g2)hi=m2;else lo=m1;}
  let s=(lo+hi)/2;const gs=g(s);
  for(const cnd0 of[Math.round(s),...Array.from({length:13},(_,k)=>+s.toPrecision(k+1))]){const cnd=cnd0;if(Math.abs(cnd-s)<1e-9*Math.max(1,w)&&g(cnd)>=gs){s=cnd;break;}}   // exact spot, e.g. 0.7 not 0.69999999999
  if(s-a<1e-6*w||b-s<1e-6*w)return null;   // at an end: handled by the endpoint method
  const near=Math.max(g(s-w*1e-9),g(s+w*1e-9)),far=Math.max(g(s-w*1e-5),g(s+w*1e-5));
  return near>3*far?s:null;   // a real blow-up (|f| keeps growing as we close in), not a tall smooth peak, kink or jump
}
const DIVERGE='This integral diverges (it grows without bound), so it has no finite value';
function integrate(f,a,b){
  if(a===b)return 0;if(a>b)return -integrate(f,b,a);
  const big=x=>{const v=f(x);return!Number.isFinite(v)||Math.abs(v)>1e6;};
  if(isFinite(a)&&isFinite(b)){const w=b-a;
    if(big(a)&&decadeDiverges(logPiece(f,a,w,1)))throw Error(DIVERGE);
    if(big(b)&&decadeDiverges(logPiece(f,b,w,-1)))throw Error(DIVERGE);
    {const s=interiorSingularity(f,a,b);
      if(s!=null){const d=Math.min(s-a,b-s);
        if(decadeDiverges(logPiece(f,s,d,1))||decadeDiverges(logPiece(f,s,d,-1)))throw Error('This integral diverges: the function goes to infinity at x = '+fmtNum(+s.toPrecision(10))+', inside the interval');
        return tanhSinh(f,a,s)+tanhSinh(f,s,b);}}}
  else{if(!isFinite(b)&&b>0&&tailDiverges(f,isFinite(a)?Math.max(a,0):0,1))throw Error(DIVERGE);
    if(!isFinite(a)&&a<0&&tailDiverges(f,isFinite(b)?Math.min(b,0):0,-1))throw Error(DIVERGE);}
  if(isFinite(a)&&isFinite(b))return simpson(f,a,b);
  if(isFinite(a))return tanhSinh(t=>{const u=1-t;return f(a+t/u)/(u*u);},0,1);
  if(isFinite(b))return tanhSinh(t=>{const u=1-t;return f(b-t/u)/(u*u);},0,1);
  return integrate(f,-Infinity,0)+integrate(f,0,Infinity);
}
function solveRoot(F,g){
  let x=g;
  for(let i=0;i<100;i++){const fx=F(x);if(!isFinite(fx))break;if(Math.abs(fx)<1e-14)return x;const h=1e-7*Math.max(1,Math.abs(x)),d=(F(x+h)-F(x-h))/(2*h);if(!isFinite(d)||d===0)break;const nx=x-fx/d;if(Math.abs(nx-x)<1e-13*Math.max(1,Math.abs(x)))return nx;x=nx;}
  // bracket search outward
  let step=Math.max(0.1,Math.abs(g)*0.1),prevx=g,prev=F(g);
  for(let k=0;k<200;k++){for(const s of[1,-1]){const xx=g+s*step,v=F(xx);if(isFinite(v)&&isFinite(prev)&&v*F(g+s*step/1.6)<=0){const r=bisect(F,Math.min(g+s*step/1.6,xx),Math.max(g+s*step/1.6,xx));if(!isNaN(r))return r;}}step*=1.6;if(step>1e12)break;}
  throw Error('No solution found near '+g+' — try another starting guess');
}
const snapLoc=(r,a)=>{const sc=Math.max(1,Math.abs(num(a[0]??0)||0),Math.abs(num(a[1]??0)||0));const s=(v,tol)=>typeof v==='number'&&Math.abs(v)<tol?0:v;
  if(isRec(r))return new Rec(r.f.map(([n,v],i)=>[n,s(v,i===0?1e-9*sc:1e-14)]));return s(r,1e-9*sc);};
function golden(F,a,b,maxmode){
  const sign=maxmode?-1:1,G=x=>sign*F(x);
  let best=a,bv=Infinity;const n=400;
  for(let i=0;i<=n;i++){const x=a+(b-a)*i/n,v=G(x);if(isFinite(v)&&v<bv){bv=v;best=x;}}
  let lo=Math.max(a,best-(b-a)/n),hi=Math.min(b,best+(b-a)/n);const r=(Math.sqrt(5)-1)/2;
  let c=hi-r*(hi-lo),d=lo+r*(hi-lo);
  for(let i=0;i<120;i++){if(G(c)<G(d))hi=d;else lo=c;c=hi-r*(hi-lo);d=lo+r*(hi-lo);}
  const x=(lo+hi)/2;return new Rec([['x',x],[maxmode?'max':'min',F(x)]]);
}

/* ---------- chemistry ---------- */
const ELEM=[[1,'H','Hydrogen',1.008],[2,'He','Helium',4.0026],[3,'Li','Lithium',6.94],[4,'Be','Beryllium',9.0122],[5,'B','Boron',10.81],[6,'C','Carbon',12.011],[7,'N','Nitrogen',14.007],[8,'O','Oxygen',15.999],[9,'F','Fluorine',18.998],[10,'Ne','Neon',20.180],[11,'Na','Sodium',22.990],[12,'Mg','Magnesium',24.305],[13,'Al','Aluminium',26.982],[14,'Si','Silicon',28.085],[15,'P','Phosphorus',30.974],[16,'S','Sulfur',32.06],[17,'Cl','Chlorine',35.45],[18,'Ar','Argon',39.948],[19,'K','Potassium',39.098],[20,'Ca','Calcium',40.078],[21,'Sc','Scandium',44.956],[22,'Ti','Titanium',47.867],[23,'V','Vanadium',50.942],[24,'Cr','Chromium',51.996],[25,'Mn','Manganese',54.938],[26,'Fe','Iron',55.845],[27,'Co','Cobalt',58.933],[28,'Ni','Nickel',58.693],[29,'Cu','Copper',63.546],[30,'Zn','Zinc',65.38],[31,'Ga','Gallium',69.723],[32,'Ge','Germanium',72.630],[33,'As','Arsenic',74.922],[34,'Se','Selenium',78.971],[35,'Br','Bromine',79.904],[36,'Kr','Krypton',83.798],[37,'Rb','Rubidium',85.468],[38,'Sr','Strontium',87.62],[39,'Y','Yttrium',88.906],[40,'Zr','Zirconium',91.224],[41,'Nb','Niobium',92.906],[42,'Mo','Molybdenum',95.95],[43,'Tc','Technetium',98],[44,'Ru','Ruthenium',101.07],[45,'Rh','Rhodium',102.91],[46,'Pd','Palladium',106.42],[47,'Ag','Silver',107.87],[48,'Cd','Cadmium',112.41],[49,'In','Indium',114.82],[50,'Sn','Tin',118.71],[51,'Sb','Antimony',121.76],[52,'Te','Tellurium',127.60],[53,'I','Iodine',126.90],[54,'Xe','Xenon',131.29],[55,'Cs','Caesium',132.91],[56,'Ba','Barium',137.33],[57,'La','Lanthanum',138.91],[58,'Ce','Cerium',140.12],[59,'Pr','Praseodymium',140.91],[60,'Nd','Neodymium',144.24],[61,'Pm','Promethium',145],[62,'Sm','Samarium',150.36],[63,'Eu','Europium',151.96],[64,'Gd','Gadolinium',157.25],[65,'Tb','Terbium',158.93],[66,'Dy','Dysprosium',162.50],[67,'Ho','Holmium',164.93],[68,'Er','Erbium',167.26],[69,'Tm','Thulium',168.93],[70,'Yb','Ytterbium',173.05],[71,'Lu','Lutetium',174.97],[72,'Hf','Hafnium',178.49],[73,'Ta','Tantalum',180.95],[74,'W','Tungsten',183.84],[75,'Re','Rhenium',186.21],[76,'Os','Osmium',190.23],[77,'Ir','Iridium',192.22],[78,'Pt','Platinum',195.08],[79,'Au','Gold',196.97],[80,'Hg','Mercury',200.59],[81,'Tl','Thallium',204.38],[82,'Pb','Lead',207.2],[83,'Bi','Bismuth',208.98],[84,'Po','Polonium',209],[85,'At','Astatine',210],[86,'Rn','Radon',222],[87,'Fr','Francium',223],[88,'Ra','Radium',226],[89,'Ac','Actinium',227],[90,'Th','Thorium',232.04],[91,'Pa','Protactinium',231.04],[92,'U','Uranium',238.03],[93,'Np','Neptunium',237],[94,'Pu','Plutonium',244]];
const AM={};ELEM.forEach(e=>AM[e[1]]=e[3]);
function formulaCounts(src){
  const s=src.replace(/\s+/g,'').replace(/\((aq|s|l|g)\)$/,'');
  if(!s)throw Error('Enter a formula, e.g. H2SO4');
  const tot={};
  for(const part of s.split(/[·•*.]/)){
    if(!part)continue;const m=part.match(/^(\d+)(.*)$/);let k=1,body=part;if(m){k=+m[1];body=m[2];}
    const c=fcount(body);for(const e in c)tot[e]=(tot[e]||0)+k*c[e];
  }
  return tot;
}
function fcount(s){
  let i=0;const num_=()=>{const j=i;while(i<s.length&&/\d/.test(s[i]))i++;return j===i?1:+s.slice(j,i);};
  function group(){const acc={};while(i<s.length){const ch=s[i];
    if(ch==='('||ch==='['){i++;const g=group();if(s[i]!==')'&&s[i]!==']')throw Error('Unbalanced ( in formula');i++;const k=num_();for(const e in g)acc[e]=(acc[e]||0)+g[e]*k;}
    else if(ch===')'||ch===']')break;
    else if(/[A-Z]/.test(ch)){let sym=ch;i++;if(i<s.length&&/[a-z]/.test(s[i])){sym+=s[i];i++;}if(!(sym in AM))throw Error('Unknown element '+sym);acc[sym]=(acc[sym]||0)+num_();}
    else throw Error('Bad character "'+ch+'" in formula');}
    return acc;}
  const v=group();if(i<s.length)throw Error('Unbalanced ) in formula');return v;
}
const molar=s=>{const c=formulaCounts(s);let m=0;for(const e in c)m+=c[e]*AM[e];return m;};
const mmNote=s=>{const c=formulaCounts(s);return 'M('+subs(s.replace(/\s+/g,''))+') = '+Object.entries(c).map(([e,k])=>(k>1?k+'×':'')+AM[e]+' ('+e+')').join(' + ')+' g/mol';};
function gcd(a,b){a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b];}return a;}
function balance(eq){
  const parts=eq.split(/->|→|=>|=|⟶/);
  if(parts.length!==2)throw Error('Write it like  C3H8 + O2 -> CO2 + H2O');
  const clean=x=>x.trim().replace(/^\d+\s*/,'');
  const R=parts[0].split('+').map(clean).filter(Boolean),P=parts[1].split('+').map(clean).filter(Boolean);
  if(!R.length||!P.length)throw Error('Need reactants and products');
  const sp=[...R,...P],cnt=sp.map(formulaCounts);
  const els=[...new Set(cnt.flatMap(c=>Object.keys(c)))];
  const fr=(n,d=1)=>{if(d<0){n=-n;d=-d;}const g=gcd(n,d)||1;return[n/g,d/g];};
  const fsub=(a,b)=>fr(a[0]*b[1]-b[0]*a[1],a[1]*b[1]),fmul=(a,b)=>fr(a[0]*b[0],a[1]*b[1]),fdiv=(a,b)=>fr(a[0]*b[1],a[1]*b[0]);
  const M=els.map(e=>sp.map((_,j)=>fr((cnt[j][e]||0)*(j<R.length?1:-1))));
  const rows=M.length,cols=sp.length,piv=[];let lead=0;
  for(let r=0;r<rows&&lead<cols;r++){
    let i=r;while(M[i][lead][0]===0){i++;if(i===rows){i=r;lead++;if(lead===cols)break;}}
    if(lead===cols)break;[M[i],M[r]]=[M[r],M[i]];
    const lv=M[r][lead];M[r]=M[r].map(x=>fdiv(x,lv));
    for(let k=0;k<rows;k++){if(k===r)continue;const f=M[k][lead];if(f[0])M[k]=M[k].map((x,j)=>fsub(x,fmul(f,M[r][j])));}
    piv.push([r,lead]);lead++;
  }
  const pc=new Set(piv.map(p=>p[1])),free=[...Array(cols).keys()].filter(c=>!pc.has(c));
  if(free.length!==1)throw Error(free.length?'More than one way to balance — check the species':'This reaction can\'t be balanced — check the formulas');
  const fc=free[0],x=Array(cols).fill(null);x[fc]=[1,1];
  piv.forEach(([r,c])=>{x[c]=fr(-M[r][fc][0],M[r][fc][1]);});
  const L=x.reduce((l,f)=>l*f[1]/gcd(l,f[1]),1);
  let co=x.map(f=>f[0]*L/f[1]);if(co.every(v=>v<=0))co=co.map(v=>-v);
  if(co.some(v=>v<=0))throw Error('This reaction can\'t be balanced — check the formulas');
  const g=co.reduce((a,b)=>gcd(a,b));co=co.map(v=>v/g);
  const side=(arr,off)=>arr.map((s,i)=>(co[i+off]>1?co[i+off]+' ':'')+subs(s)).join(' + ');
  return{species:sp,coef:co,nR:R.length,text:side(R,0)+' → '+side(P,R.length)};
}

/* ---------- constants ---------- */
const C={pi:Math.PI,e:Math.E,tau:2*Math.PI,phi:(1+Math.sqrt(5))/2,NA:6.02214076e23,R:8.314462618,kB:1.380649e-23,h:6.62607015e-34,c:299792458,F:96485.33212,qe:1.602176634e-19,g:9.80665,amu:1.66053906660e-27,atm:101325,eps0:8.8541878128e-12,mu0:1.25663706212e-6,me:9.1093837015e-31,G:6.67430e-11,Vm:22.41396954,inf:Infinity};
const CNAME={pi:'π',tau:'τ',phi:'φ',NA:'Avogadro',R:'gas constant J/(mol·K)',kB:'Boltzmann J/K',h:'Planck J·s',c:'speed of light m/s',F:'Faraday C/mol',qe:'elementary charge C',g:'standard gravity m/s²',amu:'atomic mass unit kg',atm:'Pa',eps0:'vacuum permittivity F/m',mu0:'vacuum permeability H/m',me:'electron mass kg',G:'gravitational N·m²/kg²',Vm:'molar volume L/mol (STP)',e:'Euler\'s number'};
const CU={NA:'1/mol',R:'J/(mol·K)',kB:'J/K',h:'J·s',c:'m/s',F:'C/mol',qe:'C',g:'m/s^2',amu:'kg',atm:'Pa',eps0:'F/m',mu0:'H/m',me:'kg',G:'N·m^2/kg^2',Vm:'L/mol'};
const CQ={};
function constQ(n){if(!CQ[n]){const U=parseUnit(CU[n]);CQ[n]=new Q(C[n]*U.f,U.d.slice(),{s:U.s,f:U.f,o:0,d:U.d.slice(),c:1});}return CQ[n];}
const ALIAS={'π':'pi','τ':'tau','φ':'phi','ε₀':'eps0','ε0':'eps0','μ0':'mu0','μ₀':'mu0','Σ':'sum','pH':'p','pOH':'p','ci':'comp'};
const RQ=new Q(8.314462618,D(2,1,-2,0,-1,-1));

/* ---------- function table ---------- */
const u1=(f,cf)=>(a,E)=>mapv(a[0],v=>{if(isCx(v)){if(cf)return cn(cf(v,E));throw Error('This function doesn\'t accept complex numbers');}return f(num(v),E);});
const stat=f=>a=>f(flatn(a));
const rec=o=>new Rec(Object.entries(o));
const anyQ=a=>a.some(isQ);
const FN={
  sin:u1((v,E)=>snap(Math.sin(toR(v,E)))),cos:u1((v,E)=>snap(Math.cos(toR(v,E)))),tan:u1((v,E)=>snap(Math.tan(toR(v,E)))),
  asin:u1((v,E)=>fromR(Math.asin(v),E)),acos:u1((v,E)=>fromR(Math.acos(v),E)),atan:u1((v,E)=>fromR(Math.atan(v),E)),
  atan2:(a,E)=>fromR(Math.atan2(num(a[0]),num(a[1])),E),
  sinh:u1(Math.sinh),cosh:u1(Math.cosh),tanh:u1(Math.tanh),asinh:u1(Math.asinh),acosh:u1(Math.acosh),atanh:u1(Math.atanh),
  sqrt:(a)=>mapv(a[0],v=>{if(isQ(v))return qop(new Q(Math.sqrt(v.v),v.d.map(x=>{const h=x/2;if(!Number.isInteger(h))throw Error('Can\'t take √ of '+dimStr(v.d));return h;})),1,'*');if(isCx(v))return cn(CX.sqrt(v));return v<0&&state.cplx?new Cx(0,Math.sqrt(-v)):Math.sqrt(v);}),
  cbrt:u1(Math.cbrt),
  abs:(a)=>mapv(a[0],v=>isQ(v)?new Q(Math.abs(v.v),v.d,v.u):isCx(v)?Math.hypot(v.re,v.im):Math.abs(num(v))),
  exp:u1(Math.exp,CX.exp),
  ln:u1(v=>v<0&&state.cplx?cn(CX.ln(new Cx(v,0))):Math.log(v),CX.ln),
  log2:u1(Math.log2),
  log:(a)=>a.length>1?mapv(a[0],v=>Math.log(num(v))/Math.log(num(a[1]))):mapv(a[0],v=>Math.log10(num(v))),
  floor:u1(Math.floor),ceil:u1(Math.ceil),sign:u1(Math.sign),
  round:(a)=>{const k=Math.pow(10,a[1]?num(a[1]):0);return mapv(a[0],v=>Math.round(num(v)*k)/k);},
  root:(a)=>mapv(a[0],v=>{v=num(v);const n=num(a[1]);return v<0&&Math.abs(n%2)===1?-Math.pow(-v,1/n):Math.pow(v,1/n);}),
  mod:(a)=>{const x=num(a[0]),m=num(a[1]);return((x%m)+m)%m;},
  gcd:(a)=>flatn(a).reduce((x,y)=>gcd(x,y)),lcm:(a)=>flatn(a).reduce((x,y)=>Math.abs(x*y)/gcd(x,y)),
  gamma:u1(gamma),fact:u1(fact),nCr:(a)=>nCr(num(a[0]),num(a[1])),nPr:(a)=>nPr(num(a[0]),num(a[1])),
  // complex
  re:(a)=>mapv(a[0],v=>isCx(v)?v.re:num(v)),im:(a)=>mapv(a[0],v=>isCx(v)?v.im:0),
  conj:(a)=>mapv(a[0],v=>isCx(v)?new Cx(v.re,-v.im):num(v)),
  arg:(a,E)=>mapv(a[0],v=>fromR(isCx(v)?Math.atan2(v.im,v.re):(num(v)<0?Math.PI:0),E)),
  // stats
  sum:(a)=>flat(a).reduce((x,y)=>bin(x,y,'+'),0),prod:stat(x=>x.reduce((p,q)=>p*q,1)),
  min:stat(x=>Math.min(...x)),max:stat(x=>Math.max(...x)),count:(a)=>flat(a).length,range:stat(x=>Math.max(...x)-Math.min(...x)),
  mean:(a)=>{const x=flat(a);if(!x.length)throw Error('Empty list');return bin(x.reduce((p,q)=>bin(p,q,'+'),0),x.length,'/');},
  median:stat(x=>pctl(x,0.5)),pctl:(a)=>pctl(flatn(a[0]),num(a[1])),q1:stat(x=>pctl(x,0.25)),q3:stat(x=>pctl(x,0.75)),
  mode:stat(x=>{const m=new Map();let best=null,bc=0;for(const v of x.sort((p,q)=>p-q)){const c=(m.get(v)||0)+1;m.set(v,c);if(c>bc){bc=c;best=v;}}return best;}),
  sd:stat(x=>Math.sqrt(variance(x))),stdev:stat(x=>Math.sqrt(variance(x))),psd:stat(x=>Math.sqrt(variance(x,true))),var:stat(x=>variance(x)),pvar:stat(x=>variance(x,true)),
  normpdf:(a)=>{const m=a[1]!=null?num(a[1]):0,s=a[2]!=null?num(a[2]):1;return mapv(a[0],x=>Math.exp(-0.5*((num(x)-m)/s)**2)/(s*Math.sqrt(2*Math.PI)));},
  normcdf:(a)=>{const m=a[1]!=null?num(a[1]):0,s=a[2]!=null?num(a[2]):1;return mapv(a[0],x=>Phi((num(x)-m)/s));},
  invnorm:(a)=>mapv(a[0],p=>invnorm(num(p),a[1]!=null?num(a[1]):0,a[2]!=null?num(a[2]):1)),
  binompdf:(a)=>{const[n,p,k]=a.map(num);return nCr(n,k)*Math.pow(p,k)*Math.pow(1-p,n-k);},
  binomcdf:(a)=>{const[n,p,k]=a.map(num);let s=0;for(let i=0;i<=Math.floor(k);i++)s+=nCr(n,i)*Math.pow(p,i)*Math.pow(1-p,n-i);return s;},
  poisspdf:(a)=>{const[l,k]=a.map(num);return Math.exp(-l)*Math.pow(l,k)/fact(k);},
  poisscdf:(a)=>{const[l,k]=a.map(num);let s=0;for(let i=0;i<=Math.floor(k);i++)s+=Math.exp(-l)*Math.pow(l,i)/fact(i);return s;},
  tpdf:(a)=>tpdf(num(a[0]),num(a[1])),tcdf:(a)=>tcdf(num(a[0]),num(a[1])),invt:(a)=>invt(num(a[0]),num(a[1])),
  chi2cdf:(a)=>gammp(num(a[1])/2,num(a[0])/2),
  fcdf:(a)=>{const[x,d1,d2]=a.map(num);return x<=0?0:betai(d1/2,d2/2,d1*x/(d1*x+d2));},
  zscore:(a)=>mapv(a[0],x=>(num(x)-num(a[1]))/num(a[2])),
  linreg:(a)=>{const r=linreg(flatn(a[0]),flatn(a[1]));return rec({m:r.m,b:r.b,r:r.r,'r²':r.r*r.r});},
  corr:(a)=>linreg(flatn(a[0]),flatn(a[1])).r,
  ttest:(a)=>{const x=flatn(a[0]),mu=a[1]!=null?num(a[1]):0,n=x.length;if(n<2)throw Error('Need at least 2 values');const m=mean(x),s=Math.sqrt(variance(x)),t=(m-mu)/(s/Math.sqrt(n)),df=n-1;return rec({t,p:2*(1-tcdf(Math.abs(t),df)),df,'x̄':m,s});},
  ttest2:(a)=>{const x=flatn(a[0]),y=flatn(a[1]),n1=x.length,n2=y.length;const v1=variance(x)/n1,v2=variance(y)/n2,t=(mean(x)-mean(y))/Math.sqrt(v1+v2),df=(v1+v2)**2/(v1*v1/(n1-1)+v2*v2/(n2-1));return rec({t,p:2*(1-tcdf(Math.abs(t),df)),df});},
  ztest:(a)=>{const x=flatn(a[0]),mu=num(a[1]),sg=num(a[2]),n=x.length,z=(mean(x)-mu)/(sg/Math.sqrt(n));return rec({z,p:2*(1-Phi(Math.abs(z))),'x̄':mean(x)});},
  cimean:(a)=>{const x=flatn(a[0]),conf=a[1]!=null?num(a[1]):0.95,n=x.length,m=mean(x),s=Math.sqrt(variance(x)),ts=invt(1-(1-conf)/2,n-1),me=ts*s/Math.sqrt(n);return rec({lo:m-me,hi:m+me,'x̄':m,'±':me});},
  // matrices
  det:(a)=>det(a[0]),inv:(a)=>inv(a[0]),eig:(a)=>eigen(a[0]),roots:(a)=>polyRoots(flat(a.length>1?a:a[0])),trace:(a)=>{const A=asMat(a[0]);return A.reduce((s,r,i)=>s+(r[i]??0),0);},chi2test:(a)=>chi2test(a),anova:(a)=>anova(a),transpose:(a)=>{const A=asMat(a[0]);return A[0].map((_,j)=>A.map(r=>r[j]));},
  mmul:(a)=>mmul(a[0],a[1]),linsolve:(a)=>{const A=asMat(a[0]);return gaussJ(A,flatn(a[1]).map(x=>[x])).map(r=>r[0]);},
  eye:(a)=>{const n=num(a[0]);return Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?1:0));},
  dot:(a)=>{const x=flatn(a[0]),y=flatn(a[1]);if(x.length!==y.length)throw Error('Vectors differ in length');return x.reduce((s,v,i)=>s+v*y[i],0);},
  cross:(a)=>{const[x1,y1,z1]=flatn(a[0]),[x2,y2,z2]=flatn(a[1]);return[y1*z2-z1*y2,z1*x2-x1*z2,x1*y2-y1*x2];},
  norm:(a)=>Math.sqrt(flatn(a[0]).reduce((s,v)=>s+v*v,0)),
  // finance / economics
  pv:(a)=>{const[r,n,pmt,fv=0]=a.map(num);return pvf(r,n,pmt,fv);},
  fv:(a)=>{const[r,n,pmt,pv=0]=a.map(num);return r===0?pmt*n+pv:pmt*(Math.pow(1+r,n)-1)/r+pv*Math.pow(1+r,n);},
  pmt:(a)=>{const[r,n,pv,fv=0]=a.map(num);return r===0?(pv-fv)/n:(pv-fv*Math.pow(1+r,-n))*r/(1-Math.pow(1+r,-n));},
  nper:(a)=>{const[r,pmt,pv,fv=0]=a.map(num);return r===0?(pv-fv)/pmt:-Math.log((pmt-pv*r)/(pmt-fv*r))/Math.log(1+r);},
  rate:(a)=>{const[n,pmt,pv,fv=0]=a.map(num);if(pmt===0)return Math.pow(fv/pv,1/n)-1;const g=r=>pvf(r,n,pmt,fv)-pv;const r=bisect(g,1e-12,10);return isNaN(r)?bisect(g,-0.99,-1e-12):r;},
  npv:(a)=>{const r=num(a[0]),cf=flatn(a.slice(1));return cf.reduce((s,c,t)=>s+c/Math.pow(1+r,t),0);},
  irr:(a)=>irr(flatn(a)),
  cagr:(a)=>{const[b,e,t]=a.map(num);return Math.pow(e/b,1/t)-1;},
  ear:(a)=>{const apr=num(a[0]),m=a[1]!=null?num(a[1]):12;return Math.pow(1+apr/m,m)-1;},
  comp:(a)=>{const[P,r,n,t]=a.map(num);return P*Math.pow(1+r/n,n*t);},
  pctchg:(a)=>{const[o,n]=a.map(num);return(n-o)/o*100;},
  elast:(a)=>{const[q1,q2,p1,p2]=a.map(num);return((q2-q1)/((q1+q2)/2))/((p2-p1)/((p1+p2)/2));},
  real:(a)=>{const[nm,i]=a.map(num);return(1+nm)/(1+i)-1;},
  infl:(a)=>{const[x,i,n]=a.map(num);return x*Math.pow(1+i,n);},
  deflate:(a)=>{const[x,i,n]=a.map(num);return x/Math.pow(1+i,n);},
  cpiadj:(a)=>{const[x,f,t]=a.map(num);return x*t/f;},
  // engineering
  par:(a)=>{const x=flat(a);return bin(1,x.slice(1).reduce((s,v)=>bin(s,bin(1,v,'/'),'+'),bin(1,x[0],'/')),'/');},
  dB:u1(v=>20*Math.log10(v)),dBp:u1(v=>10*Math.log10(v)),
  hypot:(a)=>Math.hypot(...flatn(a)),torad:u1(v=>v*Math.PI/180),todeg:u1(v=>v*180/Math.PI),
  // chemistry
  p:u1(v=>-Math.log10(v)),ip:u1(v=>Math.pow(10,-v)),
  gasP:(a)=>bin(bin(bin(a[0],anyQ(a)?RQ:C.R,'*'),a[1],'*'),a[2],'/'),
  gasV:(a)=>bin(bin(bin(a[0],anyQ(a)?RQ:C.R,'*'),a[1],'*'),a[2],'/'),
  gasn:(a)=>bin(bin(a[0],a[1],'*'),bin(anyQ(a)?RQ:C.R,a[2],'*'),'/'),
  gasT:(a)=>bin(bin(a[0],a[1],'*'),bin(a[2],anyQ(a)?RQ:C.R,'*'),'/'),
  dil:(a)=>bin(bin(a[0],a[1],'*'),a[2],'/'),
};
/* ---------- polynomial roots, eigenvalues, tests, ODEs ---------- */
function polyRoots(co){
  co=co.map(num);while(co.length&&co[0]===0)co.shift();
  if(co.length<2)throw Error('Give the coefficients, highest power first, e.g. roots({1,−6,11,−6})');
  if(co.some(x=>!Number.isFinite(x)))throw Error('Coefficients must be numbers');
  const out=[];while(co.length>1&&co[co.length-1]===0){co.pop();out.push(0);}   // roots at 0
  const n=co.length-1;if(n<1)return out;
  const a=co.map(x=>x/co[0]);
  const P=z=>{let r=new Cx(1,0);for(let i=1;i<=n;i++)r=CX.add(CX.mul(r,z),new Cx(a[i],0));return r;};
  const dP=z=>{let r=new Cx(n,0);for(let i=1;i<n;i++)r=CX.add(CX.mul(r,z),new Cx(a[i]*(n-i),0));return r;};
  const R=1+Math.max(...a.slice(1).map(Math.abs));
  let z=Array.from({length:n},(_,k)=>{const t=2*Math.PI*k/n+0.4;return new Cx(R*0.9*Math.cos(t),R*0.9*Math.sin(t));});
  for(let it=0;it<500;it++){let mx=0;   // Aberth–Ehrlich
    z=z.map((zi,i)=>{const p=P(zi),d=dP(zi);if(p.re===0&&p.im===0)return zi;const ratio=CX.div(p,d);let s=new Cx(0,0);
      for(let j=0;j<n;j++)if(j!==i){const df=CX.sub(zi,z[j]);if(df.re||df.im)s=CX.add(s,CX.div(new Cx(1,0),df));}
      const w=CX.div(ratio,CX.sub(new Cx(1,0),CX.mul(ratio,s)));mx=Math.max(mx,Math.hypot(w.re,w.im)/Math.max(1,Math.hypot(zi.re,zi.im)));return CX.sub(zi,w);});
    if(mx<1e-15)break;}
  // repeated roots come out as a tight cluster: replace each cluster by a root of the matching derivative
  const evalC=(cf,zz)=>{let r=new Cx(cf[0],0);for(let i=1;i<cf.length;i++)r=CX.add(CX.mul(r,zz),new Cx(cf[i],0));return r;};
  const derC=cf=>cf.slice(0,-1).map((x,i)=>x*(cf.length-1-i));
  const used=new Array(n).fill(false);
  for(let i=0;i<n;i++){if(used[i])continue;const grp=[i];const sc=Math.max(1,Math.hypot(z[i].re,z[i].im));
    for(let j=i+1;j<n;j++)if(!used[j]&&Math.hypot(z[i].re-z[j].re,z[i].im-z[j].im)<3e-3*sc)grp.push(j);
    if(grp.length<2)continue;grp.forEach(j=>used[j]=true);
    let cz=new Cx(grp.reduce((s,j)=>s+z[j].re,0)/grp.length,grp.reduce((s,j)=>s+z[j].im,0)/grp.length);
    let d=a.slice();for(let m=1;m<grp.length;m++)d=derC(d);const dd=derC(d);
    for(let it=0;it<50;it++){const f=evalC(d,cz),fp=evalC(dd,cz);if(!fp.re&&!fp.im)break;const st=CX.div(f,fp);cz=CX.sub(cz,st);if(Math.hypot(st.re,st.im)<1e-16*sc)break;}
    const ok=Number.isFinite(cz.re)&&grp.every(j=>Math.hypot(cz.re-z[j].re,cz.im-z[j].im)<3e-3*sc)&&(()=>{const v=evalC(a,cz),s=a.reduce((t,x,k)=>t+Math.abs(x)*Math.pow(Math.hypot(cz.re,cz.im),n-k),0);return Math.hypot(v.re,v.im)<=1e-9*s;})();
    if(ok)grp.forEach(j=>z[j]=cz);else grp.forEach(j=>used[j]=false);}
  const res=z.map(r=>{const sc=Math.max(1,Math.hypot(r.re,r.im));let re=Math.abs(r.re)<1e-12*sc?0:r.re,im=Math.abs(r.im)<1e-9*sc?0:r.im;
    if(Math.abs(re-Math.round(re))<1e-10*sc)re=Math.round(re);return im?new Cx(re,im):re;});
  return out.concat(res).sort((x,y)=>{const rx=isCx(x)?x.re:x,ry=isCx(y)?y.re:y,ix=isCx(x)?x.im:0,iy=isCx(y)?y.im:0;return(ix!==0)-(iy!==0)||ry-rx||iy-ix;});
}
const mmulRaw=(a,b)=>a.map(row=>b[0].map((_,j)=>row.reduce((s,x,k)=>s+x*b[k][j],0)));
function eigen(A){
  A=asMat(A);const n=A.length;if(A[0].length!==n)throw Error('eig needs a square matrix');
  const sym=A.every((r,i)=>r.every((x,j)=>Math.abs(x-A[j][i])<=1e-12*Math.max(1,Math.abs(x))));
  if(sym){const M=A.map(r=>r.slice());   // Jacobi rotations: accurate for symmetric matrices
    for(let sweep=0;sweep<100;sweep++){let off=0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)off+=M[i][j]**2;if(off<1e-30)break;
      for(let p=0;p<n;p++)for(let q=p+1;q<n;q++){if(Math.abs(M[p][q])<1e-300)continue;const th=(M[q][q]-M[p][p])/(2*M[p][q]),t=Math.sign(th||1)/(Math.abs(th)+Math.sqrt(th*th+1)),cs=1/Math.sqrt(t*t+1),sn=t*cs;
        for(let k=0;k<n;k++){const a=M[k][p],b=M[k][q];M[k][p]=cs*a-sn*b;M[k][q]=sn*a+cs*b;}
        for(let k=0;k<n;k++){const a=M[p][k],b=M[q][k];M[p][k]=cs*a-sn*b;M[q][k]=sn*a+cs*b;}}}
    const sc=Math.max(...M.map((r,i)=>Math.abs(r[i])),1e-300);
    return M.map((r,i)=>{const v=r[i];return Math.abs(v)<1e-13*sc?0:+v.toPrecision(14);}).sort((a,b)=>b-a);}
  // general matrix: characteristic polynomial (Faddeev–LeVerrier), then its roots
  if(n>10)throw Error('eig handles up to 10×10 non-symmetric matrices');
  let M=A.map((r,i)=>r.map((_,j)=>i===j?1:0));const co=[1];
  for(let k=1;k<=n;k++){const AM=mmulRaw(A,M);const ck=-AM.reduce((s,r,i)=>s+r[i],0)/k;co.push(ck);M=AM.map((r,i)=>r.map((x,j)=>i===j?x+ck:x));}
  return polyRoots(co);
}
function chi2test(a){
  if(a.length>=2&&!isMat(a[0])){const O=flatn(a[0]),Ex=flatn(a[1]);if(O.length!==Ex.length)throw Error('Observed and expected lists must be the same length');
    const tot=O.reduce((s,x)=>s+x,0),te=Ex.reduce((s,x)=>s+x,0);let x2=0;O.forEach((o,i)=>{const e=Ex[i]*tot/te;x2+=(o-e)**2/e;});const df=O.length-1;return rec({'χ²':x2,df,p:1-gammp(df/2,x2/2)});}
  const M=asMat(a[0]),r=M.length,k=M[0].length;if(r<2||k<2)throw Error('chi2test needs a table with at least 2 rows and 2 columns, e.g. chi2test({{20,30},{25,25}})');
  const R=M.map(row=>row.reduce((s,x)=>s+x,0)),Cc=M[0].map((_,j)=>M.reduce((s,row)=>s+row[j],0)),N=R.reduce((s,x)=>s+x,0);
  let x2=0,low=0;M.forEach((row,i)=>row.forEach((o,j)=>{const e=R[i]*Cc[j]/N;if(e<5)low++;x2+=(o-e)**2/e;}));
  const df=(r-1)*(k-1);return rec({'χ²':x2,df,p:1-gammp(df/2,x2/2)});
}
function anova(a){
  const G=a.map(flatn).filter(g=>g.length);if(G.length<2)throw Error('anova needs at least two groups, e.g. anova(L1, L2, L3)');
  if(G.some(g=>g.length<2))throw Error('Each group needs at least 2 values');
  const N=G.reduce((s,g)=>s+g.length,0),gm=G.reduce((s,g)=>s+g.reduce((t,x)=>t+x,0),0)/N;
  const ssb=G.reduce((s,g)=>s+g.length*(mean(g)-gm)**2,0),ssw=G.reduce((s,g)=>{const m=mean(g);return s+g.reduce((t,x)=>t+(x-m)**2,0);},0);
  const d1=G.length-1,d2=N-G.length,F=(ssb/d1)/(ssw/d2);
  return rec({F,df1:d1,df2:d2,p:ssw===0?0:1-betai(d1/2,d2/2,d1*F/(d1*F+d2))});
}
// the solver is accurate to about 1e-11 relative: drop the round-off digits beyond that
const odeTidy=(y,y0)=>{const sc=Math.max(...y.map(Math.abs),...y0.map(Math.abs),1e-300);return y.map(v=>Math.abs(v)<1e-10*sc?0:+v.toPrecision(11));};
function odeSolve(F,x0,y0,x1){   // Dormand–Prince 5(4), adaptive; y is an array (one entry per equation)
  const n=y0.length;if(x1===x0)return y0.slice();let x=x0,y=y0.slice(),h=(x1-x0)/100;const dir=Math.sign(x1-x0),tol=1e-12;
  const ax=(v,k,hs,...ps)=>v.map((vi,i)=>vi+hs*ps.reduce((s,[c,kk])=>s+c*kk[i],0));
  const big=y0.reduce((m,v)=>Math.max(m,Math.abs(v)),1);
  for(let steps=0;steps<200000;steps++){
    if(dir*(x+h-x1)>0)h=x1-x;
    const k1=F(x,y),k2=F(x+h/5,ax(y,0,h,[1/5,k1])),k3=F(x+3*h/10,ax(y,0,h,[3/40,k1],[9/40,k2])),k4=F(x+4*h/5,ax(y,0,h,[44/45,k1],[-56/15,k2],[32/9,k3])),
      k5=F(x+8*h/9,ax(y,0,h,[19372/6561,k1],[-25360/2187,k2],[64448/6561,k3],[-212/729,k4])),k6=F(x+h,ax(y,0,h,[9017/3168,k1],[-355/33,k2],[46732/5247,k3],[49/176,k4],[-5103/18656,k5])),
      y5=ax(y,0,h,[35/384,k1],[500/1113,k3],[125/192,k4],[-2187/6784,k5],[11/84,k6]),k7=F(x+h,y5),
      y4=ax(y,0,h,[5179/57600,k1],[7571/16695,k3],[393/640,k4],[-92097/339200,k5],[187/2100,k6],[1/40,k7]);
    let err=0;for(let i=0;i<n;i++)err=Math.max(err,Math.abs(y5[i]-y4[i])/(tol+tol*Math.max(Math.abs(y[i]),Math.abs(y5[i]))));
    if(y5.some(v=>!Number.isFinite(v)||Math.abs(v)>1e12*big))throw Error('The solution blows up (goes to infinity) near x = '+fmtNum(+x.toPrecision(6))+', before reaching x = '+fmtNum(x1));
    if(err<=1){x+=h;y=y5;if(dir*(x-x1)>=0)return y;}
    h*=Math.min(5,Math.max(0.2,0.9*Math.pow(err||1e-10,-0.2)));
    if(Math.abs(h)<1e-14*Math.max(1,Math.abs(x)))throw Error(y.some(v=>Math.abs(v)>1e6*big)?'The solution blows up (goes to infinity) near x = '+fmtNum(+x.toPrecision(4))+', before reaching x = '+fmtNum(x1):'Step size became too small (the equation is stiff or singular)');
  }
  throw Error('Too many steps');
}
// ode(f, x₀, y₀, x): one equation y′ = f(x, y), or a system ode({f₁, f₂, …}, x₀, {y₁₀, y₂₀, …}, x) using y1, y2, …
// ode2(f, x₀, y₀, y′₀, x): second order y″ = f(x, y, dy), where dy is y′

const sub=E=>({vars:Object.assign({},E.vars),deg:E.deg});
const LAZY={
  solve:(f,a,E)=>{const E2=sub(E);const F=x=>{E2.vars.x=x;return num(f(E2));};return solveRoot(F,a[0]!=null?num(a[0]):1);},
  deriv:(f,a,E)=>{const E2=sub(E);const F=x=>{E2.vars.x=x;return num(f(E2));};const x0=num(a[0]),n=a[1]!=null?num(a[1]):1,h=1e-4*Math.max(1,Math.abs(x0));
    if(n===2)return(F(x0+h)-2*F(x0)+F(x0-h))/(h*h);
    const f0=F(x0);if(!Number.isFinite(f0))throw Error('The function isn\'t defined at x = '+fmtNum(x0));
    const side=k=>{const hh=h/k;return[(f0-F(x0-hh))/hh,(F(x0+hh)-f0)/hh];};
    const[l1,r1]=side(1),[l2,r2]=side(10),gap=(l,r)=>Math.abs(r-l)/Math.max(1,Math.abs(l),Math.abs(r));
    if(!Number.isFinite(l2)||!Number.isFinite(r2)||(gap(l1,r1)>1e-3&&gap(l2,r2)>0.5*gap(l1,r1)))throw Error('The derivative is undefined at x = '+fmtNum(x0)+' (left slope '+fmtNum(+l2.toPrecision(6))+', right slope '+fmtNum(+r2.toPrecision(6))+')');
    const d=(-F(x0+2*h)+8*F(x0+h)-8*F(x0-h)+F(x0-2*h))/(12*h),sc=Math.max(Math.abs(F(x0)),Math.abs(F(x0+h)),Math.abs(F(x0-h)));return Math.abs(d*h)<1e-13*sc?0:+d.toPrecision(10);},
  integ:(f,a,E)=>{const E2=sub(E);const F=x=>{E2.vars.x=x;return num(f(E2));};const r=integrate(F,num(a[0]),num(a[1]));if(!Number.isFinite(r))throw Error('This integral doesn\'t converge (or hits a point where the function is undefined)');return r;},
  ode:(f,a,E)=>{if(a.length<3)throw Error('ode(f, x₀, y₀, x) solves y′ = f(x, y) with y(x₀) = y₀. For a system: ode({f₁, f₂}, x₀, {y₁₀, y₂₀}, x) using y1, y2');
    const x0=num(a[0]),sys=Array.isArray(a[1]),Y0=sys?flatn(a[1]):[num(a[1])];const E2=sub(E),n=Y0.length;
    const F=(x,y)=>{E2.vars.x=x;y.forEach((v,i)=>E2.vars['y'+(i+1)]=v);E2.vars.y=y[0];const r=f(E2);const out=Array.isArray(r)?flatn(r):[num(r)];if(out.length!==n)throw Error('Give one formula per unknown: '+n+' starting value'+(n>1?'s':'')+' but '+out.length+' formula'+(out.length>1?'s':''));return out;};
    const at=x1=>{const y=odeTidy(odeSolve(F,x0,Y0,num(x1)),Y0);return sys?y:y[0];};
    return Array.isArray(a[2])?a[2].map(at):at(a[2]);},
  ode2:(f,a,E)=>{if(a.length<4)throw Error('ode2(f, x₀, y₀, y′₀, x) solves y″ = f(x, y, dy), where dy is y′');
    const x0=num(a[0]),Y0=[num(a[1]),num(a[2])],E2=sub(E);
    const F=(x,y)=>{E2.vars.x=x;E2.vars.y=y[0];E2.vars.dy=y[1];return[y[1],num(f(E2))];};
    const at=x1=>odeTidy(odeSolve(F,x0,Y0,num(x1)),Y0)[0];
    return Array.isArray(a[3])?a[3].map(at):at(a[3]);},
  sumx:(f,a,E)=>{const E2=sub(E);const lo=Math.ceil(num(a[0])),hi=Math.floor(num(a[1]));if(hi-lo>1e6)throw Error('Too many terms');let s=0;for(let k=lo;k<=hi;k++){E2.vars.x=k;s=bin(s,f(E2),'+');}return s;},
  fmin:(f,a,E)=>{const E2=sub(E);return snapLoc(golden(x=>{E2.vars.x=x;return num(f(E2));},num(a[0]),num(a[1]),false),a);},
  fmax:(f,a,E)=>{const E2=sub(E);return snapLoc(golden(x=>{E2.vars.x=x;return num(f(E2));},num(a[0]),num(a[1]),true),a);},
};

/* ---------- tokenizer & parser (→ AST) ---------- */
const OPS='+-*/^!%(){},=';
function tokenize(s){
  const T=[];let i=0;const SYM={'×':'*','÷':'/','−':'-','–':'-','·':'*','∙':'*','⋅':'*'};
  while(i<s.length){
    const ch=s[i];
    if(/\s/.test(ch)){i++;continue;}
    if(/[0-9.]/.test(ch)){const m=s.slice(i).match(/^(\d+\.?\d*|\.\d+)([eE][+\-−]?\d+)?/);if(!m)throw Error('Bad number');T.push({t:'n',v:parseFloat(m[0].replace('−','-')),raw:m[0]});i+=m[0].length;continue;}
    if(ch==='['){const j=s.indexOf(']',i);const body=j<0?s.slice(i+1):s.slice(i+1,j);T.push({t:'u',v:body});i=j<0?s.length:j+1;continue;}
    if(/[A-Za-z_\u0370-\u03FF]/.test(ch)){
      const m=s.slice(i).match(/^[A-Za-z_\u0370-\u03FF][A-Za-z0-9_\u0370-\u03FF₀-₉]*/);const id=m[0];i+=id.length;
      if((id==='deg'||id==='rad')&&T.length&&(T[T.length-1].t==='n'||(T[T.length-1].t==='o'&&T[T.length-1].v===')'))&&!(id in state.vars)){T.push({t:'u',v:id});continue;}
      if((id==='mm'||(id==='M'&&!('M' in state.vars)))&&s[i]==='('){let d=1,j=i+1;while(j<s.length&&d){if(s[j]==='(')d++;else if(s[j]===')')d--;j++;}T.push({t:'id',v:'mm'},{t:'s',v:d?s.slice(i+1):s.slice(i+1,j-1)});i=j;continue;}
      T.push({t:'id',v:id});continue;
    }
    if(ch==='°'){const m=s.slice(i).match(/^°[CFR](?![A-Za-z])/);if(m){T.push({t:'u',v:m[0]});i+=2;}else{T.push({t:'u',v:'°'});i++;}continue;}
    if(ch==='√'){T.push({t:'id',v:'sqrt'});i++;continue;}
    if(ch==='∛'){T.push({t:'id',v:'cbrt'});i++;continue;}
    if(ch==='∞'){T.push({t:'id',v:'inf'});i++;continue;}
    if(ch==='²'||ch==='³'){T.push({t:'o',v:'^'},{t:'n',v:ch==='²'?2:3,raw:ch==='²'?'2':'3',ex:1});i++;continue;}
    if(ch==='⁻'&&s[i+1]==='¹'){T.push({t:'o',v:'^'},{t:'n',v:-1,raw:'-1',ex:1});i+=2;continue;}
    if(ch==='∠'||ch==='→'){T.push({t:'o',v:ch});i++;continue;}
    if(SYM[ch]){T.push({t:'o',v:SYM[ch]});i++;continue;}
    if(OPS.includes(ch)){T.push({t:'o',v:ch});i++;continue;}
    throw Error('Unexpected "'+ch+'"');
  }
  return T;
}
function parse(src,opt={}){
  const T=tokenize(src);let p=0;
  const extra=new Set(opt.extra||[]);
  const isOp=v=>T[p]&&T[p].t==='o'&&T[p].v===v;
  const isId=v=>T[p]&&T[p].t==='id'&&T[p].v===v;
  const next=()=>T[p++];
  const known=n=>(n in C)||(n in state.vars)||extra.has(n)||['x','y','dy','ans','i','j','L1','L2','L3','L4'].includes(n)||/^y[1-9]$/.test(n)||(!!opt.params&&/^[a-zA-Z]$/.test(n));
  const startsPrimary=()=>{const t=T[p];return !!t&&(t.t==='n'||(t.t==='id'&&t.v!=='to')||t.t==='u'||(t.t==='o'&&(t.v==='('||t.v==='{')));};
  function expr(){let l=polar();while(isOp('+')||isOp('-')){const op=next().v;l={k:'b',op,l,r:polar()};}return l;}
  function polar(){let l=mult();if(isOp('∠')){p++;l={k:'ang',r:l,t:mult()};}return l;}
  function mult(){let l=unary();for(;;){let op,imp=false;if(isOp('*')||isOp('/'))op=next().v;else if(startsPrimary()){op='*';imp=true;}else break;l={k:'b',op,l,r:unary(),imp};}return l;}
  function unary(){if(isOp('-')){if(T[p+1]&&T[p+1].t==='n'&&T[p+2]&&T[p+2].t==='u'){p++;T[p]=Object.assign({},T[p],{v:-T[p].v,raw:'-'+T[p].raw});return power();}p++;return{k:'neg',e:unary()};}if(isOp('+')){p++;return unary();}return power();}
  function power(){const b=postfix();if(isOp('^')){p++;return{k:'b',op:'^',l:b,r:unary()};}return b;}
  function postfix(){let v=primary();for(;;){if(isOp('!')||isOp('%'))v={k:'pf',op:next().v,e:v};else if(T[p]&&T[p].t==='u')v={k:'u',e:v,unit:parseUnit(next().v)};else break;}return v;}
  // argument of a function written without parentheses: 2x, π/2, 3x², but it stops at + − and at the next function
  function tight(){
    let l=unary();
    for(;;){
      const t=T[p];if(!t)break;
      const isFnId=t.t==='id'&&(FN[ALIAS[t.v]||t.v]||LAZY[ALIAS[t.v]||t.v])&&!(t.v in state.vars);
      if(startsPrimary()&&!isFnId&&!(t.t==='o'&&t.v==='{')){l={k:'b',op:'*',l,r:power(),imp:true};continue;}
      const n=T[p+1];
      if(isOp('/')&&n&&(n.t==='n'||(n.t==='id'&&((ALIAS[n.v]||n.v) in C)))){p++;l={k:'b',op:'/',l,r:power()};continue;}
      break;
    }
    return l;
  }
  function list(close){const a=[];if(!isOp(close)){do{let e=expr();if(isOp('=')&&close===')'&&opt._lazy){p++;e={k:'eq',l:e,r:expr()};}a.push(e);}while(isOp(',')&&++p);}if(isOp(close))p++;else if(p<T.length)throw Error('Expected '+close);return a;}
  function primary(){
    const t=next();if(!t)throw Error('Incomplete expression');
    if(t.t==='n')return{k:'n',v:t.v,raw:t.raw,ex:t.ex};
    if(t.t==='u')return{k:'u',e:null,unit:parseUnit(t.v)};
    if(t.t==='o'&&t.v==='('){const e=expr();if(isOp(')'))p++;else if(p<T.length)throw Error('Expected )');return{k:'par',e};}
    if(t.t==='o'&&t.v==='{')return{k:'L',a:list('}')};
    if(t.t==='id')return ident(t.v);
    throw Error('Unexpected "'+t.v+'"');
  }
  function ident(raw){
    const name=ALIAS[raw]||raw;
    if(name==='mm'){const s=next();if(!s||s.t!=='s')throw Error('mm needs a formula, e.g. mm(H2SO4)');return{k:'mm',s:s.v};}
    if(LAZY[name]){if(!isOp('('))throw Error(name+'( ) needs parentheses');p++;opt._lazy=true;const a=list(')');opt._lazy=false;return{k:'lz',n:name,a};}
    const isParam=!!opt.params&&/^[a-zA-Z]$/.test(name)&&!isOp('(');
    if(FN[name]&&!(name in state.vars)&&!isParam){let a;if(isOp('(')){p++;a=list(')');}else a=[name==='sqrt'||name==='cbrt'?power():tight()];return{k:'c',n:name,a};}
    if(!known(name)&&name.length>1&&[...name].every(c=>known(ALIAS[c]||c)))return[...name].map(c=>({k:'v',n:ALIAS[c]||c})).reduce((l,r)=>({k:'b',op:'*',l,r,imp:true}));
    return{k:'v',n:name};
  }
  if(!T.length)throw Error('Empty');
  let assign=null;
  if(T.length>2&&T[0].t==='id'&&T[1].t==='o'&&T[1].v==='='){assign=ALIAS[T[0].v]||T[0].v;if(FN[assign]||LAZY[assign])throw Error('"'+assign+'" is a function name');p=2;}
  let e=expr();
  if(isOp('→')||isId('to')){p++;const u=next();if(!u||u.t!=='u')throw Error('Convert with → [unit], e.g. → [psi]');e={k:'conv',e,unit:parseUnit(u.v)};}
  if(p<T.length)throw Error('Unexpected "'+T[p].v+'"');
  return assign?{k:'asg',n:assign,e}:e;
}
function look(n,E){
  if(n in E.vars)return E.vars[n];
  if(n in C)return E.top&&state.cu&&CU[n]?constQ(n):C[n];
  if(n==='i'||n==='j')return new Cx(0,1);
  if(/^L[1-4]$/.test(n))throw Error(n+' is empty — add data in Tools → Data');
  throw Error('Unknown: '+n);
}
function compile(n){
  switch(n.k){
    case'n':{const v=n.v;return()=>v;}
    case'v':{const nm=n.n;return E=>look(nm,E);}
    case'par':case'asg':return compile(n.e);
    case'b':{const l=compile(n.l),r=compile(n.r),op=n.op;return E=>bin(l(E),r(E),op);}
    case'neg':{const e=compile(n.e);return E=>neg(e(E));}
    case'pf':{const e=compile(n.e);return n.op==='!'?E=>mapv(e(E),x=>fact(num(x))):E=>bin(e(E),100,'/');}
    case'L':{const a=n.a.map(compile);return E=>a.map(f=>f(E));}
    case'mm':{const v=molar(n.s);return()=>v;}
    case'u':{const e=n.e?compile(n.e):()=>1,U=n.unit;return E=>applyUnit(e(E),U);}
    case'conv':{const e=compile(n.e),U=n.unit;return E=>convert(e(E),U);}
    case'ang':{const r=compile(n.r),t=compile(n.t);return E=>{const R=num(r(E)),th=toR(num(t(E)),E),sn=v=>Math.abs(v)<1e-14*Math.abs(R)?0:v;return cn(new Cx(sn(R*Math.cos(th)),sn(R*Math.sin(th))));};}
    case'c':{const f=FN[n.n],a=n.a.map(compile);return E=>f(a.map(g=>g(E)),E);}
    case'lz':{const fa=n.a[0];if(!fa)throw Error(n.n+' needs an expression in x');
      const f=fa.k==='eq'?(()=>{const l=compile(fa.l),r=compile(fa.r);return E=>bin(l(E),r(E),'-');})():compile(fa);
      const rest=n.a.slice(1).map(compile),L=LAZY[n.n];return E=>L(f,rest.map(g=>g(E)),E);}
    case'eq':throw Error('"=" only works inside solve( )');
  }
  throw Error('Bad expression');
}
function usedVars(n,set=new Set()){
  if(!n||typeof n!=='object')return set;
  if(n.k==='v')set.add(n.n);
  for(const key of['e','l','r','t'])if(n[key])usedVars(n[key],set);
  if(n.a)n.a.forEach(x=>usedVars(x,set));
  return set;
}

/* ---------- formatting ---------- */
const trimZ=s=>s.includes('.')&&!/e/i.test(s)?s.replace(/0+$/,'').replace(/\.$/,''):s;
function fmtNum(v,sf){
  if(typeof v!=='number')return String(v);
  if(Number.isNaN(v))return'undefined';
  if(!isFinite(v))return v>0?'∞':'−∞';
  const neg_=v<0,a=Math.abs(v);let s;
  if(a===0)s=sf?(0).toPrecision(sf):'0';
  else if(state.fmt==='eng'){
    let ex=Math.floor(Math.log10(a)/3)*3,m=a/Math.pow(10,ex);
    let ms=sf?m.toPrecision(sf):trimZ(String(+m.toPrecision(10)));
    if(parseFloat(ms)>=1000){ex+=3;m/=1000;ms=sf?m.toPrecision(sf):trimZ(String(+m.toPrecision(10)));}
    if(/e/.test(ms))ms=String(+ms);
    s=ex?ms+'×10'+sup(ex):ms;
  }
  else if(state.fmt==='sci'||a>=1e12||a<1e-6){const[m,e]=a.toExponential(sf?sf-1:9).split('e');s=(sf?m:trimZ(m))+(+e?'×10'+sup(+e):'');}
  else if(sf){const p=a.toPrecision(sf);if(/e/.test(p)){const[m,e]=a.toExponential(sf-1).split('e');s=m+'×10'+sup(+e);}else s=p;}
  else s=trimZ(String(+a.toPrecision(12)));
  return(neg_?'−':'')+s;
}
function hintUnit(q){if(q.u||!q.h)return null;for(let i=q.h.length-1;i>=0;i--){const u=q.h[i];if(u.d&&dimEq(u.d,q.d))return u;}return null;}
function fmtQ(q,sf){
  if(!q.u){const hu=hintUnit(q);if(hu)return fmtNum(q.v/hu.f,sf)+' '+prettyU(hu.s);}
  if(q.u){return fmtNum((q.v-(q.u.o||0))/q.u.f,sf)+' '+prettyU(q.u.s);}
  const nm=NAMED.find(([,d])=>dimEq(d,q.d));
  if(nm){
    let val=q.v,name=nm[0];if(name==='g')val*=1000;if(name==='M')val/=1000;
    if(state.fmt!=='sci'&&val!==0&&isFinite(val)){
      let ex=Math.floor(Math.log10(Math.abs(val))/3)*3;if(ex<-12||ex>12)ex=0;if(name==='g')ex=Math.min(ex,3);
      if(name!=='g'&&Math.abs(val)>=0.1&&Math.abs(val)<1e4)ex=0;   // 0.9994 mol, 0.5 m, 2500 N: no prefix
      if((name==='s'||name==='M'||name==='mol')&&ex>0)ex=0;
      return fmtNum(val/Math.pow(10,ex),sf)+' '+PRE[ex]+name;
    }
    return fmtNum(val,sf)+' '+name;
  }
  return fmtNum(q.v,sf)+' '+dimStr(q.d);
}
function fmtCx(z,sf){
  if(state.polar){const r=Math.hypot(z.re,z.im),th=Math.atan2(z.im,z.re);return fmtNum(r,sf)+' ∠ '+fmtNum(state.deg?th*180/Math.PI:th,sf)+(state.deg?'°':'');}
  const ims=fmtNum(Math.abs(z.im),sf);
  return(z.re!==0?fmtNum(z.re,sf)+(z.im<0?' − ':' + '):(z.im<0?'−':''))+(ims==='1'?'':ims)+'i';
}
function fmt(v,sf){
  if(Array.isArray(v))return'{'+v.map(x=>fmt(x,sf)).join(', ')+'}';
  if(isQ(v))return fmtQ(v,sf);
  if(isCx(v))return fmtCx(v,sf);
  if(isRec(v))return v.f.map(([n,x])=>n+' = '+fmt(x,sf)).join(',  ');
  return fmtNum(v,sf);
}
const rn=x=>Number.isFinite(x)?String(+x.toPrecision(15)):(Number.isNaN(x)?'0/0':x>0?'inf':'-inf');
function raw(v){
  if(Array.isArray(v))return'{'+v.map(raw).join(',')+'}';
  if(isQ(v)){if(v.u)return rn((v.v-(v.u.o||0))/v.u.f)+'['+v.u.s+']';const hu=hintUnit(v);if(hu)return rn(v.v/hu.f)+'['+hu.s+']';const nm=NAMED.find(([,d])=>dimEq(d,v.d));if(nm)return rn(nm[0]==='g'?v.v*1000:nm[0]==='M'?v.v/1000:v.v)+'['+nm[0]+']';return rn(v.v)+'['+dimStr(v.d)+']';}
  if(isCx(v))return'('+rn(v.re)+(v.im<0?'-':'+')+rn(Math.abs(v.im))+'i)';
  if(isRec(v))return'{'+v.f.map(([,x])=>raw(x)).join(',')+'}';
  return rn(v);
}
function ser(v){if(Array.isArray(v))return v.map(ser);if(isQ(v))return{$q:[v.v,v.d,v.u]};if(isCx(v))return{$c:[v.re,v.im]};if(isRec(v))return{$r:v.f.map(([n,x])=>[n,ser(x)])};return v;}
function des(v){try{if(Array.isArray(v))return v.map(des);if(v&&typeof v==='object'){if(Array.isArray(v.$q)&&typeof v.$q[0]==='number'&&Array.isArray(v.$q[1])&&v.$q[1].length===7)return new Q(v.$q[0],v.$q[1],v.$q[2]&&typeof v.$q[2].s==='string'?v.$q[2]:null);if(Array.isArray(v.$c))return new Cx(+v.$c[0],+v.$c[1]);if(Array.isArray(v.$r))return new Rec(v.$r.map(([n,x])=>[String(n),des(x)]));return NaN;}return typeof v==='number'?v:NaN;}catch(e){return NaN;}}

/* significant figures (auto): fewest sig figs among the numbers typed */
function countSig(r){let s=String(r).replace(/[eE].*$/,'');if(s.includes('.')){s=s.replace('.','').replace(/^0+/,'');return Math.max(1,s.length);}s=s.replace(/^0+/,'').replace(/0+$/,'');return Math.max(1,s.length);}
function sigOf(n){let m=Infinity;const w=(x,skip)=>{if(!x||typeof x!=='object')return;if(x.k==='n'&&!skip&&!x.ex){m=Math.min(m,countSig(x.raw));return;}if(x.k==='b'&&x.op==='^'){w(x.l);return;}for(const key of['e','l','r','t'])if(x[key])w(x[key]);if(x.a)x.a.forEach(y=>w(y));};w(n);return isFinite(m)?m:0;}

/* ---------- typeset (HTML), LaTeX and Excel output from the AST ---------- */
const GREEK={pi:'π',tau:'τ',phi:'φ',eps0:'ε₀',mu0:'μ₀',inf:'∞',alpha:'α',beta:'β',theta:'θ',lambda:'λ',mu:'μ',sigma:'σ',omega:'ω'};
const FNAME={asin:'sin⁻¹',acos:'cos⁻¹',atan:'tan⁻¹',sum:'Σ',normcdf:'Φ',normpdf:'φ',invnorm:'Φ⁻¹',p:'p',pctchg:'%Δ'};
function prec(n){if(n.k==='b')return n.op==='+'||n.op==='-'?1:n.op==='^'?4:2;if(n.k==='ang')return 1;if(n.k==='neg')return 3;if(n.k==='pf'||n.k==='u')return 5;if(n.k==='conv'||n.k==='asg'||n.k==='eq')return 0;return 6;}
const unpar=n=>n&&n.k==='par'?n.e:n;
function pp(n){
  const W=(c,p)=>prec(c)<p?'('+pp(c)+')':pp(c);
  switch(n.k){
    case'n':return esc(n.raw).replace(/[eE]([+\-−]?\d+)/,(m,e)=>'×10<sup>'+e.replace('+','')+'</sup>');
    case'v':return GREEK[n.n]?GREEK[n.n]:(n.n in C&&n.n.length>1?esc(n.n):'<i>'+esc(n.n)+'</i>');
    case'par':return'('+pp(n.e)+')';
    case'b':
      if(n.op==='/')return'<span class="fr"><span>'+pp(unpar(n.l))+'</span><span>'+pp(unpar(n.r))+'</span></span>';
      if(n.op==='^')return W(n.l,5)+'<sup>'+pp(unpar(n.r))+'</sup>';
      if(n.op==='*'){const L=W(n.l,2),R=W(n.r,3);return n.imp&&n.r.k!=='n'?L+R:L+'·'+R;}
      return W(n.l,1)+' '+(n.op==='-'?'−':'+')+' '+W(n.r,2);
    case'neg':return'−'+W(n.e,3);
    case'pf':return W(n.e,6)+n.op;
    case'L':return'{'+n.a.map(pp).join(', ')+'}';
    case'c':
      if(n.n==='sqrt')return'<span class="rad">√<span>'+(n.a[0]?pp(unpar(n.a[0])):'')+'</span></span>';
      if(n.n==='cbrt')return'<sup class="ri">3</sup><span class="rad">√<span>'+(n.a[0]?pp(unpar(n.a[0])):'')+'</span></span>';
      if(n.n==='root'&&n.a.length>1)return'<sup class="ri">'+pp(n.a[1])+'</sup><span class="rad">√<span>'+pp(n.a[0])+'</span></span>';
      if(n.n==='abs')return'|'+n.a.map(pp).join(', ')+'|';
      return'<span class="fn">'+esc(FNAME[n.n]||n.n)+'</span>('+n.a.map(pp).join(', ')+')';
    case'lz':
      if(n.n==='integ'&&n.a.length>=3)return'∫<sub>'+pp(n.a[1])+'</sub><sup>'+pp(n.a[2])+'</sup> '+pp(n.a[0])+' d<i>x</i>';
      if(n.n==='sumx'&&n.a.length>=3)return'Σ<sub><i>x</i>='+pp(n.a[1])+'</sub><sup>'+pp(n.a[2])+'</sup> '+pp(n.a[0]);
      if(n.n==='deriv'&&n.a.length>=2)return'<span class="fr"><span>d</span><span>d<i>x</i></span></span>['+pp(n.a[0])+']<sub><i>x</i>='+pp(n.a[1])+'</sub>';
      return'<span class="fn">'+n.n+'</span>('+n.a.map(pp).join(', ')+')';
    case'eq':return pp(n.l)+' = '+pp(n.r);
    case'mm':return'M('+esc(subs(n.s))+')';
    case'u':return(n.e?W(n.e,5)+' ':'')+'<span class="un">'+esc(prettyU(n.unit.s))+'</span>';
    case'conv':return pp(n.e)+' → <span class="un">'+esc(prettyU(n.unit.s))+'</span>';
    case'ang':return W(n.r,2)+'∠'+W(n.t,2);
    case'asg':return'<i>'+esc(n.n)+'</i> = '+pp(n.e);
  }
  return'';
}
const TEXF=new Set(['sin','cos','tan','sinh','cosh','tanh','ln','log','exp','det','arg','min','max','gcd']);
function tex(n){
  const W=(c,p)=>prec(c)<p?'\\left('+tex(c)+'\\right)':tex(c);
  switch(n.k){
    case'n':return n.raw.replace(/[eE]([+\-−]?\d+)/,(m,e)=>'\\times 10^{'+e.replace('+','').replace('−','-')+'}');
    case'v':return({pi:'\\pi',tau:'\\tau',phi:'\\varphi',inf:'\\infty',eps0:'\\varepsilon_0',mu0:'\\mu_0'})[n.n]||(n.n.length>1?'\\mathrm{'+n.n+'}':n.n);
    case'par':return'\\left('+tex(n.e)+'\\right)';
    case'b':
      if(n.op==='/')return'\\frac{'+tex(unpar(n.l))+'}{'+tex(unpar(n.r))+'}';
      if(n.op==='^')return'{'+W(n.l,5)+'}^{'+tex(unpar(n.r))+'}';
      if(n.op==='*'){const L=W(n.l,2),R=W(n.r,3);return n.imp&&n.r.k!=='n'?L+' '+R:L+' \\cdot '+R;}
      return W(n.l,1)+' '+n.op+' '+W(n.r,2);
    case'neg':return'-'+W(n.e,3);
    case'pf':return W(n.e,6)+(n.op==='%'?'\\%':'!');
    case'L':return'\\left\\{'+n.a.map(tex).join(', ')+'\\right\\}';
    case'c':{
      const A=n.a.map(tex).join(', ');
      if(n.n==='sqrt')return'\\sqrt{'+tex(unpar(n.a[0]))+'}';
      if(n.n==='cbrt')return'\\sqrt[3]{'+tex(unpar(n.a[0]))+'}';
      if(n.n==='root')return'\\sqrt['+tex(n.a[1])+']{'+tex(n.a[0])+'}';
      if(n.n==='abs')return'\\left|'+A+'\\right|';
      if(['asin','acos','atan'].includes(n.n))return'\\'+n.n.slice(1)+'^{-1}\\left('+A+'\\right)';
      return(TEXF.has(n.n)?'\\'+n.n:'\\operatorname{'+n.n+'}')+'\\left('+A+'\\right)';}
    case'lz':
      if(n.n==='integ')return'\\int_{'+tex(n.a[1])+'}^{'+tex(n.a[2])+'} '+tex(n.a[0])+'\\,dx';
      if(n.n==='sumx')return'\\sum_{x='+tex(n.a[1])+'}^{'+tex(n.a[2])+'} '+tex(n.a[0]);
      if(n.n==='deriv')return'\\left.\\frac{d}{dx}\\left('+tex(n.a[0])+'\\right)\\right|_{x='+tex(n.a[1])+'}';
      return'\\operatorname{'+n.n+'}\\left('+n.a.map(tex).join(', ')+'\\right)';
    case'eq':return tex(n.l)+' = '+tex(n.r);
    case'mm':return'M\\left(\\mathrm{'+n.s.replace(/(\d+)/g,'_{$1}')+'}\\right)';
    case'u':return(n.e?W(n.e,5)+'\\,':'')+'\\mathrm{'+n.unit.s+'}';
    case'conv':return tex(n.e)+' \\to \\mathrm{'+n.unit.s+'}';
    case'ang':return W(n.r,2)+'\\angle '+W(n.t,2);
    case'asg':return n.n+' = '+tex(n.e);
  }
  return'';
}
const texVal=s=>s.replace(/×10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g,(m,e)=>'\\times 10^{'+unsup(e)+'}').replace(/−/g,'-').replace(/∠/g,'\\angle ').replace(/∞/g,'\\infty').replace(/π/g,'\\pi');
const XL={sin:'SIN',cos:'COS',tan:'TAN',asin:'ASIN',acos:'ACOS',atan:'ATAN',sinh:'SINH',cosh:'COSH',tanh:'TANH',sqrt:'SQRT',abs:'ABS',exp:'EXP',ln:'LN',floor:'FLOOR.MATH',ceil:'CEILING.MATH',round:'ROUND',mod:'MOD',gcd:'GCD',lcm:'LCM',sum:'SUM',prod:'PRODUCT',min:'MIN',max:'MAX',mean:'AVERAGE',median:'MEDIAN',mode:'MODE.SNGL',sd:'STDEV.S',psd:'STDEV.P',var:'VAR.S',pvar:'VAR.P',count:'COUNT',nCr:'COMBIN',nPr:'PERMUT',fact:'FACT',det:'MDETERM',inv:'MINVERSE',transpose:'TRANSPOSE',mmul:'MMULT',corr:'CORREL',irr:'IRR',gamma:'GAMMA',sign:'SIGN',torad:'RADIANS',todeg:'DEGREES',atan2:'ATAN2'};
function xl(n){
  const W=(c,p)=>prec(c)<p?'('+xl(c)+')':xl(c);
  switch(n.k){
    case'n':return n.raw.replace('−','-');
    case'v':if(n.n==='pi')return'PI()';if(n.n==='e')return'EXP(1)';if(n.n==='inf')return'1E+307';if(n.n==='i'||n.n==='j')throw Error('Excel needs COMPLEX() for complex numbers');if(n.n in C)return String(C[n.n]);return n.n;
    case'par':return'('+xl(n.e)+')';
    case'b':return W(n.l,n.op==='^'?5:n.op==='+'||n.op==='-'?1:2)+n.op+W(n.r,n.op==='^'?4:n.op==='+'?1:3);
    case'neg':return'-'+W(n.e,3);
    case'pf':return n.op==='!'?'FACT('+xl(n.e)+')':W(n.e,6)+'%';
    case'L':return'{'+n.a.map(xl).join(',')+'}';
    case'mm':return String(+molar(n.s).toPrecision(10));
    case'u':return(n.e?W(n.e,2)+'*':'')+String(n.unit.f);
    case'conv':return'('+xl(n.e)+')/'+n.unit.f;
    case'asg':return xl(n.e);
    case'c':{
      const a=n.a.map(xl),deg=state.deg;
      if(['sin','cos','tan'].includes(n.n)&&deg)return XL[n.n]+'(RADIANS('+a[0]+'))';
      if(['asin','acos','atan'].includes(n.n)&&deg)return'DEGREES('+XL[n.n]+'('+a[0]+'))';
      switch(n.n){
        case'log':return a.length>1?'LOG('+a[0]+','+a[1]+')':'LOG10('+a[0]+')';
        case'normcdf':return'NORM.DIST('+a[0]+','+(a[1]||0)+','+(a[2]||1)+',TRUE)';
        case'normpdf':return'NORM.DIST('+a[0]+','+(a[1]||0)+','+(a[2]||1)+',FALSE)';
        case'invnorm':return'NORM.INV('+a[0]+','+(a[1]||0)+','+(a[2]||1)+')';
        case'pmt':return'-PMT('+a[0]+','+a[1]+','+a[2]+(a[3]?',-('+a[3]+')':'')+')';
        case'pv':return'-PV('+a[0]+','+a[1]+','+a[2]+(a[3]?','+a[3]:'')+')';
        case'fv':return'-FV('+a[0]+','+a[1]+','+a[2]+(a[3]?','+a[3]:'')+')';
        case'nper':return'NPER('+a[0]+',-('+a[1]+'),'+a[2]+(a[3]?',-('+a[3]+')':'')+')';
        case'rate':return'RATE('+a[0]+',-('+a[1]+'),'+a[2]+(a[3]?',-('+a[3]+')':'')+')';
        case'npv':{const L=n.a[1];if(L&&L.k==='L'&&L.a.length>1)return xl(L.a[0])+'+NPV('+a[0]+','+L.a.slice(1).map(xl).join(',')+')';return'NPV('+a.join(',')+')';}
        case'cagr':return'('+a[1]+'/'+a[0]+')^(1/'+a[2]+')-1';
        case'ear':return'EFFECT('+a[0]+','+(a[1]||12)+')';
        case'comp':return a[0]+'*(1+'+a[1]+'/'+a[2]+')^('+a[2]+'*'+a[3]+')';
        case'pctchg':return'('+a[1]+'-'+a[0]+')/'+a[0]+'*100';
        case'root':return'('+a[0]+')^(1/('+a[1]+'))';
        case'cbrt':return'('+a[0]+')^(1/3)';
        case'binompdf':return'BINOM.DIST('+a[2]+','+a[0]+','+a[1]+',FALSE)';
        case'binomcdf':return'BINOM.DIST('+a[2]+','+a[0]+','+a[1]+',TRUE)';
        case'poisspdf':return'POISSON.DIST('+a[1]+','+a[0]+',FALSE)';
        case'poisscdf':return'POISSON.DIST('+a[1]+','+a[0]+',TRUE)';
        case'tcdf':return'T.DIST('+a[0]+','+a[1]+',TRUE)';case'invt':return'T.INV('+a[0]+','+a[1]+')';
        case'chi2cdf':return'CHISQ.DIST('+a[0]+','+a[1]+',TRUE)';case'fcdf':return'F.DIST('+a[0]+','+a[1]+','+a[2]+',TRUE)';
        case'dB':return'20*LOG10('+a[0]+')';case'dBp':return'10*LOG10('+a[0]+')';
        case'pctl':return'PERCENTILE.INC('+a[0]+','+a[1]+')';case'q1':return'QUARTILE.INC('+a[0]+',1)';case'q3':return'QUARTILE.INC('+a[0]+',3)';
        case'p':return'-LOG10('+a[0]+')';case'ip':return'10^-('+a[0]+')';
        case'hypot':return'SQRT(SUMSQ('+a.join(',')+'))';
        case'par':return'1/SUM('+a.map(x=>'1/'+x).join(',')+')';
      }
      return(XL[n.n]||n.n.toUpperCase())+'('+a.join(',')+')';}
  }
  throw Error('No Excel equivalent for this expression');
}

/* formula notes shown under finance / science answers */
const NOTE={eig:['eigenvalues λ of A (det(A − λI) = 0)',['A']],roots:['all roots of the polynomial, highest power first',['coefficients']],chi2test:['χ² = Σ (O − E)²/E; table → independence test, two lists → goodness of fit',['observed','expected']],anova:['one-way ANOVA: F = MS between / MS within',['group 1','group 2','group 3','group 4']],ode:['solves y′ = f(x, y) with y(x₀) = y₀ (or a system in y1, y2, …), returns y(x)',['f','x₀','y₀','x']],ode2:['solves y″ = f(x, y, dy) with y(x₀) = y₀, y′(x₀) = dy₀, returns y(x)',['f(x,y,dy)','x₀','y₀','y′₀','x']],trace:['sum of the diagonal',['A']],
  pv:['PV = PMT·(1−(1+r)⁻ⁿ)/r + FV·(1+r)⁻ⁿ',['r','n','PMT','FV']],fv:['FV = PMT·((1+r)ⁿ−1)/r + PV·(1+r)ⁿ',['r','n','PMT','PV']],
  pmt:['PMT = (PV − FV·(1+r)⁻ⁿ)·r / (1−(1+r)⁻ⁿ)',['r','n','PV','FV']],nper:['n = −ln((PMT−PV·r)/(PMT−FV·r)) / ln(1+r)',['r','PMT','PV','FV']],
  rate:['r solves PV = PMT·(1−(1+r)⁻ⁿ)/r + FV·(1+r)⁻ⁿ',['n','PMT','PV','FV']],npv:['NPV = Σ CFₜ/(1+r)ᵗ, t = 0…n',['r','CF']],
  irr:['IRR = r where Σ CFₜ/(1+r)ᵗ = 0',['CF']],cagr:['CAGR = (end/start)^(1/years) − 1',['start','end','years']],
  ear:['EAR = (1 + APR/m)ᵐ − 1',['APR','m']],comp:['A = P·(1 + r/n)^(n·t)',['P','r','n','t']],pctchg:['%Δ = (new − old)/old × 100',['old','new']],
  elast:['ε = (Δq/q̄)/(Δp/p̄)  (midpoint method)',['q₁','q₂','p₁','p₂']],real:['real = (1+nominal)/(1+inflation) − 1  (Fisher)',['nominal','inflation']],
  infl:['future cost = amount·(1+i)ⁿ',['amount','i','n']],deflate:['today\'s value = amount/(1+i)ⁿ',['amount','i','n']],cpiadj:['amount × CPI_to / CPI_from',['amount','CPI_from','CPI_to']],
  gasP:['P = nRT/V',['n','T','V']],gasV:['V = nRT/P',['n','T','P']],gasn:['n = PV/(RT)',['P','V','T']],gasT:['T = PV/(nR)',['P','V','n']],
  dil:['C₁V₁ = C₂V₂, so the unknown = C₁·V₁ ÷ the other value',['C₁','V₁','C₂ or V₂']],p:['pX = −log₁₀(x)',['x']],ip:['x = 10^(−pX)',['pX']],
  ttest:['t = (x̄ − μ₀)/(s/√n), df = n − 1, two-sided p',['data','μ₀']],ttest2:['Welch: t = (x̄₁−x̄₂)/√(s₁²/n₁ + s₂²/n₂)',['L₁','L₂']],
  ztest:['z = (x̄ − μ₀)/(σ/√n), two-sided p',['data','μ₀','σ']],cimean:['x̄ ± t*·s/√n',['data','confidence']],linreg:['y = m·x + b  (least squares)',['x','y']],
  dB:['20·log₁₀(x)',['x']],dBp:['10·log₁₀(x)',['x']],par:['1/(1/R₁ + 1/R₂ + …)',['R']],
  normcdf:['Φ = P(X ≤ x), X ~ N(μ, σ)',['x','μ','σ']],invnorm:['x with P(X ≤ x) = p',['p','μ','σ']],binompdf:['C(n,k)·pᵏ·(1−p)ⁿ⁻ᵏ',['n','p','k']],binomcdf:['Σ C(n,i)·pⁱ·(1−p)ⁿ⁻ⁱ, i ≤ k',['n','p','k']],
  poisspdf:['e^(−λ)·λᵏ/k!',['λ','k']],tcdf:['P(T ≤ t), Student t',['t','df']],chi2cdf:['P(X ≤ x), χ²',['x','k']],fcdf:['P(X ≤ x), F distribution',['x','d₁','d₂']],
};
const PLAINU={gasP:'n in mol, T in K, V in L, so P is in kPa',gasV:'n in mol, T in K, P in kPa, so V is in L',gasn:'P in kPa, V in L, T in K, so n is in mol',gasT:'P in kPa, V in L, n in mol, so T is in K'};
function noteFor(ast,E){
  let n=ast;if(n.k==='asg'||n.k==='conv')n=n.e;n=unpar(n);
  if(n.k==='mm'){try{return mmNote(n.s);}catch(e){return null;}}
  if(n.k!=='c'||!NOTE[n.n])return null;
  const[f,names]=NOTE[n.n];
  const plain=n.a.every(a=>{try{return typeof compile(a)(E)==='number';}catch(e){return false;}});
  if(plain&&PLAINU[n.n])return f+'   ·   without units this assumes '+PLAINU[n.n]+'. Add units, e.g. 2.5[mol], to choose your own.';
  const vals=n.a.map(a=>{try{const s=fmt(compile(a)(E));return s.length>40?s.slice(0,38)+'…':s;}catch(e){return'?';}});
  return f+'   ·   '+vals.map((v,i)=>(names[i]||'arg'+(i+1))+' = '+v).join(', ');
}
