import calendar, json
import base64
from pathlib import Path
import zipfile
base=Path(__file__).resolve().parent
bills=json.loads((base/"daily.json").read_text())["bills"]
if len(bills)<364 or not all(-.01<x<.03 for x in bills): raise ValueError("Invalid monthly T-bill history")
s=(base/'template.html').read_text().replace('__REFERENCE__',(base/'reference.json').read_text()).replace('__STRESS__',(base/'stress.json').read_text()).replace('__FX__',(base/'fx.json').read_text()).replace('__DAILY__',(base/'daily.json').read_text()).replace('__EXTRA__',(base/'extra.json').read_text()).replace('__DATA__',(base/'months.json').read_text()).replace('__ENGINE__',(base/'engine.js').read_text())
s=s.replace('__BTHTML__',(base/'backtest.html').read_text()).replace('__BTCODE__',(base/'backtest.js').read_text()+'\n'+(base/'backui.js').read_text()).replace('__BTDATA__',(base/'backdata.json').read_text())
s=s.replace('__DASHBOARD__',(base/'dashboard.js').read_text()).replace('__DASHSTYLE__',(base/'dashboard.css').read_text())
won=json.loads((base/'daily.json').read_text())['won']
if len(won)<325+len(json.loads((base/'months.json').read_text())) or not all(300<x<3000 for x in won):raise ValueError('Incomplete BIS history')
s=s.replace('__LEDGER__',(base/'ledger.js').read_text()).replace('__COSTUI__',(base/'costui.js').read_text())
s=s.replace('__INSTRUMENTS__',(base/'instruments.js').read_text())
early,simulated=json.loads((base/'history.json').read_text())
back=json.loads((base/'backdata.json').read_text())
extra=json.loads((base/'extra.json').read_text())
for ticker,(offset,values) in early.items():
 assert offset>=0 and offset+len(values)==324 and all(0<v<100 for v in values),ticker
for ticker,(offset,values) in simulated.items():
 if ticker in back:first=next(i for i,v in enumerate(back[ticker]) if v)
 elif ticker in early:first=early[ticker][0]
 else:first=324+next(i for i,v in enumerate(extra[ticker]) if v)
 assert offset>=0 and offset+len(values)==first and all(0<v<100 for v in values),ticker
s=s.replace('__HISTORY__',(base/'history.json').read_text())
year,offset=divmod(len(json.loads((base/'months.json').read_text()))-1,12)
year+=2012
month=offset+1
last=calendar.monthrange(year,month)[1]
s=s.replace('__CUTOFF__',f'{year}.{month:02}.{last:02}').replace('__YEAR__',str(year)).replace('__MONTH__',str(month))
(base/'index.html').write_text(s)
s=s.replace('<link rel="manifest" href="manifest.webmanifest?v=v394">','')
for size in (32,180,192):
 icon=f'icons/{size}.png'
 s=s.replace(icon+'?v=m1','data:image/png;base64,'+base64.b64encode((base/icon).read_bytes()).decode())
out=base/'dist'
out.mkdir(parents=True,exist_ok=True)
(out/'monte-carlo-ko.html').write_text(s)
with zipfile.ZipFile(out/'monte-carlo-ko.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in ['manifest.webmanifest',*sorted((base/'icons').glob('*')),'index.html','backtest.html','backtest.js','backui.js','dashboard.js','dashboard.css','backdata.json','backdata.py','history.py','history.json','engine.js','months.json','daily.json','stress.json','stress_data.py','fx.json','update.py','market_inputs.py','extra.json','test.js','template.html','build.py','compare.js','analysis.md','screens.js','screens.csv','reference.json','ranges.js','ranges.csv']:z.write(base/f,(base/f).relative_to(base))
