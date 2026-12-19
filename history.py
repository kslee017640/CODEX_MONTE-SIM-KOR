"""Generate fixed pre-2012 data and optional pre-launch daily leverage estimates."""
import csv, datetime as dt, json, math, calendar
from pathlib import Path
from update import fetch, equity

def index(d):
    return (d.year-1985)*12+d.month-1

def monthly(series, stop, leverage=1, crypto=False):
    result={}
    previous=None
    for d,p in sorted(series.items()):
        i=index(d)
        if i>=stop: break
        if previous is not None:
            gap=(d-previous).days
            assert 0<gap<=(1 if crypto else 7),d
            if i>first and i>=0:
                g=1+leverage*(p/last-1)
                assert math.isfinite(g) and g>0,d
                result[i]=result.get(i,1)*g
        else:
            first=i
        previous,last=d,p
    assert previous and index(previous)==stop-1
    assert calendar.monthrange(previous.year,previous.month)[1]-previous.day<=4
    fee=0 if leverage==1 else .01+.03*(leverage-1)
    return {i:round(v*math.exp(-fee/12),10) for i,v in result.items()}

def pack(values):
    start=min(values)
    return [start,[values[i] for i in range(start,max(values)+1)]]

def generate():
    prices={t:equity(t,1984) for t in 'TQQQ SOXL TSLA AAPL SCHD SOXX QLD USD QQQ SMH'.split()}
    raw=fetch('https://raw.githubusercontent.com/coinmetrics/data/master/csv/btc.csv')
    prices['^BTC']={dt.date.fromisoformat(r['time'][:10]):float(r['PriceUSD']) for r in csv.DictReader(raw.splitlines()) if r['PriceUSD']}
    actual={t:pack(monthly(p,324,crypto=t=='^BTC')) for t,p in prices.items() if t not in ('QQQ','SMH')}
    extra=json.loads(Path('extra.json').read_text())
    estimates={}
    for t,base,n in [('TQQQ','QQQ',3),('QLD','QQQ',2),('SOXL','SOXX',3),('USD','SOXX',2),('BITX','^BTC',2),('BITU','^BTC',2)]:
        stop=actual[t][0] if t in actual else 324+next(i for i,v in enumerate(extra[t]) if v)
        values=monthly(prices[base],stop,n,base=='^BTC')
        if base=='SOXX':
            values.update(monthly(prices['SMH'],min(values),n))
        estimates[t]=pack(values)
    Path('history.json').write_text(json.dumps([actual,estimates],separators=(',',':'),allow_nan=False))
if __name__=='__main__':generate()
