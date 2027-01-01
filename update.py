"""Append complete months only. Existing historical reference data stays fixed."""
import time,zipfile,csv
import base64, calendar, datetime as dt, itertools, json, math, re, struct, subprocess
from pathlib import Path

BASE = 'TQQQ SOXL BTC TSLA AAPL SCHD QQQ SOXX'.split()
EXTRA = 'QLD USD BULZ FNGU BITU BITX'.split()
CPI = 'https://www.usinflationcalculator.com/inflation/consumer-price-index-and-annual-percent-changes-from-1913-to-2008/'
CM = 'https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2025-12-31&page_size=10000'

def fetch(url):
    return subprocess.check_output(['curl','-fsSL','--retry','1','--max-time','10','--retry-max-time','9',url]).decode()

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

def load(name):
    return json.loads(Path(name+'.json').read_text())

def write(name,obj):
    path=Path(name+'.json')
    tmp=path.with_suffix('.tmp')
    tmp.write_text(json.dumps(obj,allow_nan=False))
    tmp.replace(path)

def adjusted(ticker):
    url='https://query1.finance.yahoo.com/v8/finance/chart/'+ticker+'?range=2y&interval=1d'
    raw=subprocess.check_output(['curl','-fsSL','-A','Mozilla/5.0','--retry','1','--max-time','12',url])
    a=json.loads(raw)['chart']['result'][0]
    require(a['meta']['symbol']==ticker and a['meta']['currency']=='USD','ticker mismatch')
    series={}
    for stamp,price in zip(a['timestamp'],a['indicators']['adjclose'][0]['adjclose']):
        if price is None:continue
        require(math.isfinite(price) and price>0,'invalid adjusted close')
        series[dt.datetime.fromtimestamp(stamp,dt.timezone.utc).date()]=price
    require(len(series)>30,'missing prices')
    return series

def recent_equity(ticker):
    try:
        series=equity(ticker)
        require(series and (dt.datetime.now(dt.timezone.utc).date()-max(series)).days<=7,'stale prices')
        return series
    except (ValueError,KeyError,IndexError,TypeError,AttributeError,subprocess.SubprocessError):
        print('Using Yahoo adjusted closes',ticker)
        return adjusted(ticker)

def collect_prices():
    btc={r['time'][:10]:float(r['PriceUSD']) for r in json.loads(fetch(CM))['data'] if r.get('PriceUSD')}
    quotes={}
    for ticker in BASE+EXTRA:
        if ticker!='BTC':
            quotes[ticker]=recent_equity(ticker)
            time.sleep(5)
    return btc,quotes

def complete(rows,extra,start,end,cpi,btc,quotes):
    prices={'CPI':cpi,'BTC':{}}
    for i in range(start-1,end):
        k=month(i)
        day=calendar.monthrange(2012+i//12,i%12+1)[1]
        prices['BTC'][k]=btc[f'{k}-{day}']
    sessions=None
    for ticker in BASE+EXTRA:
        if ticker=='BTC':
            continue
        daily=quotes[ticker]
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
def closing(today,btc,quotes):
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
    return dict(date=str(close),base=str(prior),session=str(base),
                factors=[round(factors[t],10) for t in BASE+EXTRA])

def latest_fx():
    x=json.loads(fetch('https://open.er-api.com/v6/latest/USD'))
    quote={'rate':float(x['rates']['KRW']),'time':int(x['time_last_update_unix'])}
    require(x['base_code']=='USD' and 100<quote['rate']<10000 and
            load('fx')['time']<=quote['time']<=time.time()+300,'invalid rate')
    write('fx',quote)

def refresh():
    import market_inputs,won_history,backdata,dividends,instruments
    from copy import deepcopy
    snapshot=load('daily')
    rows,extra=load('months'),load('extra')
    start=len(rows)
    require(list(extra)==EXTRA and all(len(v)==start for v in extra.values()),'column mismatch')
    require(month(start-1)==snapshot['cpiMonth'],'CPI/months mismatch')
    today=dt.datetime.now(dt.timezone.utc).date()
    issues=[]
    def attempt(tag,task):
        try:
            return task()
        except (ValueError,KeyError,TypeError,IndexError,AttributeError,ArithmeticError,OSError,StopIteration,csv.Error,zipfile.BadZipFile,subprocess.SubprocessError) as e:
            issues.append(tag)
            print('::warning::Keeping previously validated data for',tag,str(e)[:150])
            return None

    attempt('fx',latest_fx)
    attempt('bills',lambda:market_inputs.update_bills(snapshot))
    result=attempt('cpi',lambda:market_inputs.recent_cpi(snapshot['cpiMonth'],snapshot['cpi']))
    if result:
        snapshot['cpiSource'],cpi=result
    else:
        cpi={snapshot['cpiMonth']:snapshot['cpi']}
    limit=(today.year-2012)*12+today.month-1
    end=start
    while end<limit and month(end) in cpi:end+=1
    prices=attempt('prices',collect_prices)
    if prices:
        daily=attempt('prices',lambda:closing(today,*prices))
        if daily:snapshot.update(daily)
    def advance():
        # Only publish a complete, aligned month across all historical series.
        newrows,newextra=rows.copy(),deepcopy(extra)
        complete(newrows,newextra,start,end,cpi,*prices)
        won=won_history.refresh(won_history.download('https://data.bis.org/static/bulk/WS_XRU_csv_col.zip'),end)
        back=backdata.update(end=324+end,save=False)
        require(len(won)==325+end and all(len(back[t])==324+end for t in backdata.TICKERS),'monthly alignment')
        return newrows,newextra,won,back
    if prices and end>start:
        batch=attempt('months',advance)
        if batch:
            rows,extra,snapshot['won'],back=batch
            snapshot.update(cpiMonth=month(end-1),cpi=cpi[month(end-1)])
            write('backdata',back)
            write('months',rows)
            write('extra',extra)
    for tag,job in [('dividends',lambda x:dividends.refresh(x,len(rows)+324)),('instruments',instruments.refresh)]:
        candidate=deepcopy(snapshot)
        def run():
            job(candidate)
            json.dumps(candidate,allow_nan=False)
            return candidate
        updated=attempt(tag,run)
        if updated:snapshot=updated
    if any(d[1]<len(rows)+324 for d in snapshot['dividends'].values()) and 'dividends' not in issues:
        issues.append('dividends')
    if snapshot.get('instrumentMisses') and 'instruments' not in issues:
        issues.append('instruments')
    snapshot['status']={'checked':str(today),'issues':issues}
    write('daily',snapshot)

if __name__=='__main__':
    refresh()
