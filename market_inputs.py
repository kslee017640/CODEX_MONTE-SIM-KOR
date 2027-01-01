"""Official non-seasonally-adjusted CPI-U and monthly US 1-month T-bill returns."""
import csv, io, json, subprocess, zipfile
from pathlib import Path
BLS='https://download.bls.gov/pub/time.series/cu/cu.data.1.AllItems'
FF='https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/F-F_Research_Data_Factors_CSV.zip'

def download(url):
    return subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','18','--retry-max-time','25',url])

def inflation(raw=None):
    out={}
    for line in (raw or download(BLS)).decode().splitlines():
        if line.startswith('CUUR0000SA0 '):
            _,year,m,value,*_=line.split()
            if m!='M13' and value!='-':
                out[year+'-'+m[1:]]=float(value)
    if '2025-10' not in out:
        out['2025-10']=(out['2025-09']+out['2025-11'])/2
    if out.get('1996-06')!=156.7 or '2026-01' not in out:
        raise ValueError('CPI series mismatch')
    return out

def bills(raw=None):
    with zipfile.ZipFile(io.BytesIO(raw or download(FF))) as z:
        data=z.read('F-F_Research_Data_Factors.csv').decode().splitlines()
    result=[]
    for row in csv.reader(data):
        if row and len(row[0])==6 and row[0].isdigit() and row[0]>='199607':
            y,m=divmod(int(row[0]),100)
            r=float(row[4])/100
            if not 1<=m<=12 or (y-1996)*12+m-7!=len(result) or not -.01<r<.03:
                raise ValueError('Invalid T-bill series')
            result.append(round(r,8))
    if len(result)<350:raise ValueError('Incomplete T-bill series')
    return result

def update_bills(snapshot):
    prior=json.loads(Path('daily.json').read_text()).get('bills',[])
    current=bills()
    if len(current)<len(prior):raise ValueError('T-bill feed moved backwards')
    snapshot['bills']=current

API='https://api.bls.gov/publicAPI/v2/timeseries/data/CUUR0000SA0'
FRED='https://fred.stlouisfed.org/graph/fredgraph.csv?id=CPIAUCNS'

def recent_cpi(anchor,value):
    for source,url in [('BLS API',API),('BLS',BLS),('FRED',FRED)]:
        try:
            raw=download(url)
            if url==API:
                obj=json.loads(raw)
                series=obj['Results']['series'][0]
                if obj['status']!='REQUEST_SUCCEEDED' or series['seriesID']!='CUUR0000SA0':
                    raise ValueError('Unexpected CPI indicator')
                data={r['year']+'-'+r['period'][1:]:float(r['value']) for r in series['data']
                      if r['period']!='M13' and r['value'] not in ('-', '')}
            elif url==BLS:
                data=inflation(raw)
            else:
                data={r[0][:7]:float(r[1]) for r in csv.reader(raw.decode().splitlines())
                      if len(r)==2 and r[0].endswith('-01') and r[1] not in ('','.')}
            if abs(data[anchor]-value)>.01 or not all(0<v<10000 for v in data.values()):
                raise ValueError('CPI anchor mismatch')
            print('CPI source',source,max(data))
            return source,data
        except (KeyError,IndexError,TypeError,ValueError,AttributeError,subprocess.SubprocessError) as e:
            print('CPI source unavailable',source,str(e)[:100])
    raise ValueError('No verified CPI source')
