"""Build archived scenarios from daily total-return series. Run separately from daily updates."""
from update import equity, fetch, CPI
import datetime as dt, re, math, json
from pathlib import Path

def align(result):
    actual,est=json.loads(Path('history.json').read_text())
    back=json.loads(Path('backdata.json').read_text())
    for k,row in enumerate(result):
        i=188+k
        for col,t in [(0,'TQQQ'),(1,'SOXL'),(7,'SOXX'),(8,'QLD'),(9,'USD')]:
            start,vals=actual[t] if i>=actual[t][0] else est[t]
            row[col]=vals[i-start]
        row[-1]=back['CPI'][i]

def generate():
    data={t:equity(t,1999) for t in ['QQQ','SMH','AAPL','SPY','SOXX','QLD','USD','TQQQ','SOXL']}
    from market_inputs import inflation
    cpi=inflation()
    result=[]
    prev=dt.date(2000,8,31)
    for i in range(120):
        key=f'{2000+(i+8)//12}-{1+(i+8)%12:02}'
        dates=sorted(d for d in data['QQQ'] if str(d)[:7]==key)
        assert (15 if key=='2001-09' else 17)<=len(dates)<=23,(key,len(dates))
        def gross(t,n=1):
            # Illustrative annual carry on borrowed exposure plus 1% management fee.
            if n==1:return data[t][dates[-1]]/data[t][prev]
            values=[1+n*(data[t][d]/data[t][before]-1) for before,d in zip([prev]+dates,dates)]
            assert min(values)>0
            return math.prod(values)*math.exp(-(.01+.03*(n-1))/12)
        q=gross('QQQ')
        q3=gross('QQQ',3)
        s='SOXX' if key>='2001-08' else 'SMH'
        q2=gross('QLD') if key>='2006-07' else gross('QQQ',2)
        usd=gross('USD') if key>='2007-03' else gross(s,2)
        result.append([round(x,10) for x in [gross('TQQQ') if key>='2010-03' else q3,gross('SOXL') if key>='2010-04' else gross(s,3),q,q,gross('AAPL'),gross('SPY'),q,gross(s),q2,usd,q3,q3,gross('QQQ',2),gross('QQQ',2),cpi[key]/cpi[str(prev)[:7]]]])
        prev=dates[-1]
    align(result)
    Path('stress.json').write_text(json.dumps(result,allow_nan=False))

if __name__=='__main__':
    generate()
