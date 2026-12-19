"""Monthly total return factors from January 1985. Append newly confirmed months."""
import calendar, json, re, time
from pathlib import Path
from update import equity, fetch, require, CPI
TICKERS=['QQQ','VGTSX','VGSIX','VBMFX','VFINX']
def update():
    path=Path('backdata.json')
    old=json.loads(path.read_text()) if path.exists() else {}
    start=len(old.get('QQQ',[]))
    end=324+len(json.loads(Path('months.json').read_text()))
    if start==end:return
    require(end>start,'Invalid dates')
    keys=[f'{1985+i//12}-{i%12+1:02}' for i in range(start-1,end)]
    for symbol in TICKERS:
        series=equity(symbol,int(keys[0][:4]))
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
        cpi={}
        for y,row in re.findall(r'<strong>(\d{4})</strong>(.*?)</tr>',fetch(CPI),re.S):
            if 1984<=int(y)<=2011:
                for i,v in enumerate(re.findall('<td[^>]*>(.*?)</td>',row,re.S)[:12]):
                    cpi[f'{y}-{i+1:02}']=float(v)
        old['CPI']=[round(cpi[b]/cpi[a],10) for a,b in zip(keys[:324],keys[1:325])]
    path.write_text(json.dumps(old,allow_nan=False,separators=(',',':')))
if __name__=='__main__':update()
