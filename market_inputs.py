"""Official non-seasonally-adjusted CPI-U and monthly US 1-month T-bill returns."""
import csv, io, json, subprocess, zipfile
from pathlib import Path
BLS='https://download.bls.gov/pub/time.series/cu/cu.data.1.AllItems'
FF='https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/F-F_Research_Data_Factors_CSV.zip'

def download(url):
    return subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','45',url])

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
    try:
        current=bills()
        if len(current)<len(prior):raise ValueError('T-bill feed moved backwards')
        snapshot['bills']=current
    except Exception as err:
        if not prior:raise
        print('::warning::Keeping previous T-bill series',err)
        snapshot['bills']=prior
