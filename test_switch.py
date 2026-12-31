"""Run after python build.py with Playwright Chromium. Optional argument: prior standalone HTML."""
import sys,shutil
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
 def verify(file,large=False):
  t=b.new_page(has_touch=True,is_mobile=True,viewport={'width':375,'height':800})
  errors=[]
  t.on('pageerror',lambda e:errors.append(e.stack))
  t.route('https://**',lambda r:r.fulfill(content_type='text/html',body=open(file).read()) if r.request.resource_type=='document' else r.abort())
  t.goto('https://sim.test/')
  t.evaluate("""large=>{
   window.workers=0;window.Worker=class extends Worker{constructor(...a){super(...a);workers++}}
   $('count').value=large?100000:10000;$('seedInput').value=27;$('years').value=large?30:12
   $('ps').value='2,17,30,75';$('thresholds').value='0,7.3,9'
   if(large){
    $('mcCost').value=0;$('mcCost').onchange()
    for(const row of $('mcRows').rows){let v=row.querySelectorAll('input');v[2].value=v[0].value}
   }else{$('flow').value='withdraw';$('amount').value=1;$('initial').value=10000}
   $('config').dispatchEvent(new Event('input'));$('config').requestSubmit()
  }""",large)
  t.wait_for_function("!$('config').inert",timeout=120000)
  print(file,large,t.evaluate('workers'),errors,t.inner_text('#error'),flush=True)
  out=[]
  for i in [0,1,2,0]:
   t.evaluate("i=>{$('mcDetail').value=i;$('mcDetail').onchange()}",i)
   t.wait_for_function("$('busyCard').hidden")
   out.append(t.evaluate("['summaryTable','tables','distributions','highlights','chart'].map(id=>$(id).innerHTML)"))
  assert out[0]==out[-1] and len(out[0][1])>100
  if large:assert out[0]==out[2] and t.evaluate('workers')==2
  t.evaluate("""()=>{$('log').click();$('real').click();$('btTab').click();$('calc').click();$('btTab').click();$('fxInput').value=1420;$('fxInput').dispatchEvent(new Event('input'))}""")
  assert not errors,errors
  assert t.evaluate('workers')==(2 if large else 3)
  t.close()
  return out
 current=verify('dist/monte-carlo-ko.html')
 if len(sys.argv)>1:assert current==verify(sys.argv[1])
 verify('dist/monte-carlo-ko.html',True)
