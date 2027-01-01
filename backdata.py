"""Monthly total return factors from January 1985. Append newly confirmed months."""
import calendar, json, re, time
from pathlib import Path
from update import equity, recent_equity, fetch, require, CPI
TICKERS=['QQQ','VGTSX','VGSIX','VBMFX','VFINX']
def update(end=None,save=True):
    path=Path('backdata.json')
    old=json.loads(path.read_text()) if path.exists() else {}
    start=len(old.get('QQQ',[]))
    if end is None:end=324+len(json.loads(Path('months.json').read_text()))
    if start==end:return old
    require(end>start,'Invalid dates')
    keys=[f'{1985+i//12}-{i%12+1:02}' for i in range(start-1,end)]
    for symbol in TICKERS:
        series=recent_equity(symbol) if start else equity(symbol,int(keys[0][:4]))
        bymonth={str(d)[:7]:d for d in sorted(series)}
        values=old.setdefault(symbol,[])
        for a,b in zip(keys,keys[1:]):
            if a<min(bymonth) and not start:
                values.append(None)
                continue
            d=bymonth[b]
            require(calendar.monthrange(d.year,d.month)[1]-d.day<=4,symbol+' missing close')
            ratio=series[d]/series[bymonth[a]]
            require(.3<ratio<2.5,symbol+' invalid return')
            values.append(round(ratio,10))
        time.sleep(5)
    if not start:
        from market_inputs import inflation
        cpi=inflation()
        old['CPI']=[round(cpi[b]/cpi[a],10) for a,b in zip(keys[:324],keys[1:325])]
    if save:path.write_text(json.dumps(old,allow_nan=False,separators=(',',':')))
    return old
if __name__=='__main__':update()
