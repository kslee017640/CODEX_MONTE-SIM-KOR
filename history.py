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

def nasdaq(symbol):
    url=f'https://api.nasdaq.com/api/quote/{symbol}/historical?assetclass=index&fromdate=1996-01-01&todate=2002-01-01&limit=5000'
    payload=json.loads(fetch(url))['data']
    rows=payload['tradesTable']['rows']
    assert payload['symbol']==symbol and len(rows)==int(payload['totalRecords'])
    prices={}
    for row in rows:
        day=dt.datetime.strptime(row['date'],'%m/%d/%Y').date()
        if day<dt.date(1996,6,6):continue
        # SOX in Jul, Oct and Dec 1996 labels Monday observations on Sunday.
        if day.weekday()==6:
            assert symbol=="SOX" and day.year==1996 and day.month in (7,10,12)
            day+=dt.timedelta(days=1)
        price=float(row['close'].replace(',',''))
        assert day not in prices and price>0 and math.isfinite(price)
        prices[day]=price
    # Nasdaq includes unchanged holiday closes. Verify a complete weekday grid.
    for i in range((dt.date(2001,8,1)-dt.date(1996,6,6)).days):
        day=dt.date(1996,6,6)+dt.timedelta(days=i)
        if day.weekday()<5:assert day in prices,day
    return prices

# Annualized mean log tracking residuals, first full ETF month through 2019-12.
RESIDUAL={'TQQQ':.005125273378069084,'QLD':.0033629979072939227,'SOXL':.010601474693677036}
def adjusted(t,n,i,old,bills):
    if t not in RESIDUAL:return old
    # Remove prior flat funding assumption, substitute monthly T-bill proxy and residual.
    return round(old*math.exp((n-1)*(.03/12-bills[i-138])-RESIDUAL[t]/12),10)

def generate():
    bills=json.loads(Path('daily.json').read_text())['bills']
    prices={t:equity(t,1984) for t in 'TQQQ SOXL TSLA AAPL SCHD SOXX QLD USD QQQ'.split()}
    raw=fetch('https://raw.githubusercontent.com/coinmetrics/data/master/csv/btc.csv')
    prices['^BTC']={dt.date.fromisoformat(r['time'][:10]):float(r['PriceUSD']) for r in csv.DictReader(raw.splitlines()) if r['PriceUSD']}
    actual={t:pack(monthly(p,324,crypto=t=='^BTC')) for t,p in prices.items() if t not in ('QQQ',)}
    extra=json.loads(Path('extra.json').read_text())
    indices={'QQQ':nasdaq('NDX'),'SOXX':nasdaq('SOX')}
    back=json.loads(Path('backdata.json').read_text())
    starts={'QQQ':next(i for i,v in enumerate(back['QQQ']) if v),'SOXX':actual['SOXX'][0]}
    estimates={t:pack(monthly(series,starts[t])) for t,series in indices.items()}
    for t,base,n in [('TQQQ','QQQ',3),('QLD','QQQ',2),('SOXL','SOXX',3),('USD','SOXX',2),('BITX','^BTC',2),('BITU','^BTC',2)]:
        stop=actual[t][0] if t in actual else 324+next(i for i,v in enumerate(extra[t]) if v)
        values=monthly(prices[base],stop,n,base=='^BTC')
        if base in indices:
            assert min(values)==starts[base]
            values.update(monthly(indices[base],starts[base],n))
        estimates[t]=pack({i:adjusted(t,n,i,v,bills) for i,v in values.items()})
    Path('history.json').write_text(json.dumps([actual,estimates],separators=(',',':'),allow_nan=False))
if __name__=='__main__':generate()
