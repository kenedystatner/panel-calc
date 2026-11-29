import asyncio,json
from playwright.async_api import async_playwright
# Run: python3 build.py; (cd dist/calc && python3 -m http.server 8765) &; python3 tests/math_test.py
CASES=[ # expr, expected substring in displayed answer (or 'ERR')
('2+3*4','14'),('(2+3)*4','20'),('2^10','1024'),('7*8','56'),('1/3','0.333333'),('sqrt(2)','1.41421'),('√16','4'),
('sin(pi/2)','1'),('sin π/2','1'),('cos(0)','1'),('ln(e)','1'),('log(1000)','3'),('5!','120'),('nCr(10,3)','120'),('nPr(5,2)','20'),
('1/0','ERR'),('abs(-5)','5'),('10%','0.1'),('2E3','2000'),
('5[kN]*2[m]','10 kN·m'),('25[°C] → [°F]','77'),('3[ft] → [m]','0.9144'),('mm(H2O)','18.01'),
('det({{1,2},{3,4}})','-2'),('inv({{2,0},{0,4}})','0.25'),('{{1,2},{3,4}}*{{5,6},{7,8}}','19'),
('mean({1,2,3,4})','2.5'),('median({3,1,2})','2'),('stdev({2,4,4,4,5,5,7,9})','2.13808'),('normcdf(1.96)','0.975'),
('integ(x^2,0,3)','9'),('solve(x^2-4,1)','2'),('deriv(x^3,2)','12'),('(-8)^(1/3)','-2'),('(-8)^(2/3)','4'),
('roots({1,-3,2})','2'),('eig({{2,0},{0,3}})','3'),
('pmt(0.065/12,360,-300000)','1896.2'),('npv(0.1,{-100,60,60})','4.13'),
('x=5','5'),('x*2','10'),('2+','ERR'),('sin(','ERR')]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch();pg=await (await b.new_context(viewport={'width':1376,'height':1032},has_touch=True)).new_page()
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8765/');await pg.wait_for_timeout(800)
    fails=0
    for s,exp in CASES:
      r=await pg.evaluate('''s=>{inp.value=s;const n=state.hist.length;evaluate();
        if(state.hist.length===n)return {err:prev.textContent};const h=[...document.querySelectorAll('.hitem .a')].pop();return {shown:h?h.textContent:''};}''',s)
      got=r.get('shown') if 'shown' in r else 'ERR: '+r['err']
      ok=(exp=='ERR' and got.startswith('ERR')) or (exp!='ERR' and exp in got.replace('−','-'))
      if not ok:fails+=1
      print(('ok  ' if ok else 'FAIL'),s,'=>',got[:80])
      await pg.evaluate("inp.value=''")
    print('fails',fails,'pageerrors',errs)
    await b.close()
asyncio.run(main())
