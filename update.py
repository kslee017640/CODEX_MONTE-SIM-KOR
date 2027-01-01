"""Append complete months only. Existing historical reference data stays fixed."""
import time
import base64, calendar, datetime as dt, itertools, json, math, re, struct, subprocess
from pathlib import Path

BASE = 'TQQQ SOXL BTC TSLA AAPL SCHD QQQ SOXX'.split()
EXTRA = 'QLD USD BULZ FNGU BITU BITX'.split()
CPI = 'https://www.usinflationcalculator.com/inflation/consumer-price-index-and-annual-percent-changes-from-1913-to-2008/'
CM = 'https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2025-12-31&page_size=10000'

def fetch(url):
    return subprocess.check_output(['curl','-fsSL','--retry','3','--max-time','65',url]).decode()

def require(ok, message):
    if not ok:
        raise ValueError(message)

def month(i):
    return f'{2012+i//12}-{i%12+1:02}'

def equity(ticker, first_year=2025):
    html = fetch('https://totalrealreturns.com/n/'+ticker)
    require('<title>'+ticker+' ' in html, ticker+' wrong symbol')
    dates = json.loads(re.search(r'sharedDatesColumnInput = (\[.*?\])', html)[1])
    raw = base64.b64decode(re.search(r'decodeFloat32Column\("([^"]+)',html)[1],validate=True)
    require(len(raw)==4*len(dates),ticker+' missing values')
    result = {}
    for n,(price,) in zip(itertools.accumulate(dates),struct.iter_unpack('<f',raw)):
        date = dt.date(1970,1,1)+dt.timedelta(days=n)
        if date.year < first_year:
            continue
        require(math.isfinite(price) and price>0, ticker+' bad price')
        result[date]=price
    return result

def refresh():
    rows=json.loads(Path('months.json').read_text())
    extra=json.loads(Path('extra.json').read_text())
    start=len(rows)
    require(list(extra)==EXTRA and all(len(v)==start for v in extra.values()),'column mismatch')
    today=dt.datetime.now(dt.timezone.utc).date()
    end=(today.year-2012)*12+today.month-1
    from market_inputs import inflation, update_bills
    cpi=inflation()
    end=min(end,max(i for i in range(167,end) if month(i) in cpi)+1)
    require(end>=start,'CPI feed older than stored data')
    quotes={}
    btc={r['time'][:10]:float(r['PriceUSD']) for r in json.loads(fetch(CM))['data'] if r.get('PriceUSD')}
    prices={'CPI':cpi,'BTC':{}}
    for i in range(start-1,end):
        k=month(i)
        day=calendar.monthrange(2012+i//12,i%12+1)[1]
        prices['BTC'][k]=btc[f'{k}-{day}']
    sessions=None
    for ticker in BASE+EXTRA:
        if ticker=='BTC':
            continue
        daily=equity(ticker)
        quotes[ticker]=daily
        time.sleep(5)
        dates=sorted(d for d in daily if month(start-1)<=str(d)[:7]<month(end))
        if sessions is None:
            sessions=dates
        require(dates==sessions,ticker+' missing trading days')
        monthly={}
        for day in dates:
            key=str(day)[:7]
            if key in monthly:
                require(.35<daily[day]/monthly[key]<2.7,ticker+' check split or extreme daily return '+str(day))
            elif monthly and key>=month(start):
                require(.35<daily[day]/monthly[max(monthly)]<2.7,ticker+' check split '+str(day))
            monthly[key]=daily[day]
        prices[ticker]=monthly
    for i in range(start,end):
        k=month(i)
        days=[d.day for d in sessions if str(d)[:7]==k]
        require(len(days)>=17 and min(days)<=5 and max(days)>=calendar.monthrange(2012+i//12,i%12+1)[1]-3,k+' incomplete month')
        factors={}
        for t,p in prices.items():
            v=p[k]/p[month(i-1)]
            lo,hi=(.95,1.05) if t=='CPI' else (.1,5)
            require(lo<v<hi,t+' unusual monthly factor '+str(v))
            factors[t]=round(v,10)
        rows.append([factors[t] for t in BASE+['CPI']])
        for t in EXTRA:
            extra[t].append(factors[t])
        print(k,'validated',len(days),'trading days')
    # Only finished sessions. PriceUSD is a UTC daily observation.
    days=set.intersection(*(set(series) for series in quotes.values()))
    close=max(d for d in days if d<today and str(d) in btc)
    first=close.replace(day=1)
    prior=first-dt.timedelta(days=1)
    base=max(d for d in days if d<first)
    require((prior-base).days<=4 and (today-close).days<=7,'stale daily feed')
    dest=Path('daily.json')
    if dest.exists():
        require(str(close)>=json.loads(dest.read_text())['date'],'daily feed moved backwards')
    factors={'BTC':btc[str(close)]/btc[str(prior)]}
    for ticker,series in quotes.items():
        require(max(d for d in series if d<first)==base,ticker+' inconsistent month end')
        last=series[base]
        for d in sorted(d for d in series if first<=d<=close):
            require(.35<series[d]/last<2.7,ticker+' unusual change '+str(d))
            last=series[d]
        factors[ticker]=series[close]/series[base]
    require(all(.1<x<5 for x in factors.values()),'unusual month to date return')
    snapshot=dict(date=str(close),base=str(prior),session=str(base),
                  cpiMonth=month(end-1),cpi=cpi[month(end-1)],
                  factors=[round(factors[t],10) for t in BASE+EXTRA])
    print(snapshot)
    update_bills(snapshot)
    import instruments
    instruments.refresh(snapshot)
    import dividends
    dividends.refresh(snapshot,len(rows)+324)
    import won_history
    try:
        snapshot['won']=won_history.refresh(won_history.download('https://data.bis.org/static/bulk/WS_XRU_csv_col.zip'),len(rows))
    except Exception as err:
        print('::warning::Keeping prior BIS history',err)
        snapshot['won']=json.loads(dest.read_text())['won']
        require(len(snapshot['won'])>=325+len(rows),'Incomplete BIS history')
    dest.write_text(json.dumps(snapshot,allow_nan=False))
    for name,value in [('months',rows),('extra',extra)]:
        Path(name+'.json').write_text(json.dumps(value,allow_nan=False))

if __name__=='__main__':
    refresh()
    try:
        x=json.loads(fetch('https://open.er-api.com/v6/latest/USD'))
        quote={'rate':float(x['rates']['KRW']),'time':int(x['time_last_update_unix'])}
        require(x['base_code']=='USD' and 100<quote['rate']<10000 and
                json.loads(Path('fx.json').read_text())['time']<=quote['time']<=time.time()+300,'invalid rate')
        Path('fx.json').write_text(json.dumps(quote))
    except (KeyError,ValueError,TypeError,subprocess.SubprocessError) as err:
        print('::warning::Keeping saved USD/KRW rate',err)
