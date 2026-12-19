import calendar, json
import base64
from pathlib import Path
import zipfile
base=Path(__file__).resolve().parent
s=(base/'template.html').read_text().replace('__REFERENCE__',(base/'reference.json').read_text()).replace('__STRESS__',(base/'stress.json').read_text()).replace('__FX__',(base/'fx.json').read_text()).replace('__DAILY__',(base/'daily.json').read_text()).replace('__EXTRA__',(base/'extra.json').read_text()).replace('__DATA__',(base/'months.json').read_text()).replace('__ENGINE__',(base/'engine.js').read_text())
s=s.replace('__BTHTML__',(base/'backtest.html').read_text()).replace('__BTCODE__',(base/'backtest.js').read_text()+'\n'+(base/'backui.js').read_text()).replace('__BTDATA__',(base/'backdata.json').read_text())
year,offset=divmod(len(json.loads((base/'months.json').read_text()))-1,12)
year+=2012
month=offset+1
last=calendar.monthrange(year,month)[1]
s=s.replace('__CUTOFF__',f'{year}.{month:02}.{last:02}').replace('__YEAR__',str(year)).replace('__MONTH__',str(month))
(base/'index.html').write_text(s)
s=s.replace('<link rel="manifest" href="manifest.webmanifest?v=v23">','')
for size in (32,180,192):
 icon=f'icons/{size}.png'
 s=s.replace(icon+'?v=m1','data:image/png;base64,'+base64.b64encode((base/icon).read_bytes()).decode())
out=base/'dist'
out.mkdir(parents=True,exist_ok=True)
(out/'monte-carlo-ko.html').write_text(s)
with zipfile.ZipFile(out/'monte-carlo-ko.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in ['manifest.webmanifest',*sorted((base/'icons').glob('*')),'index.html','backtest.html','backtest.js','backui.js','backdata.json','backdata.py','engine.js','months.json','daily.json','stress.json','stress_data.py','fx.json','update.py','extra.json','test.js','template.html','build.py','compare.js','analysis.md','screens.js','screens.csv','reference.json','ranges.js','ranges.csv']:z.write(base/f,(base/f).relative_to(base))
