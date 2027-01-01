"""USD ex-date distributions as fractions of end-month total-return value."""
import datetime as dt,json,subprocess,sys,time
from pathlib import Path
symbols='TQQQ SOXL QQQ SOXX QLD USD AAPL SCHD TSLA BITU BITX VFINX VGSIX VBMFX VGTSX'.split()
def index(d):return (d.year-1985)*12+d.month-1
def parse(raw,t,end):
    a=json.loads(raw)['chart']['result'][0]
    if a['meta']['symbol']!=t or a['meta']['currency']!='USD':raise ValueError(t)
    dates=[dt.datetime.fromtimestamp(x,dt.timezone.utc).date() for x in a['timestamp']]
    q=a['indicators']
    close=dict(zip(dates,q['quote'][0]['close']))
    levels={}
    for d,v in zip(dates,q['adjclose'][0]['adjclose']):
        if v and v>0:levels[index(d)]=v
    start=max(0,index(dates[0])+1)
    if end<=start or index(dates[-1])<end:raise ValueError(t+' stale')
    events={}
    for event in a.get('events',{}).get('dividends',{}).values():
        d=dt.datetime.fromtimestamp(event['date'],dt.timezone.utc).date()
        if start<=index(d)<end:
            cash=event['amount']
            if not close.get(d) or not 0<=cash<close[d]:raise ValueError(str(d))
            events[d]=events.get(d,0)+cash
    out={}
    for d,cash in events.items():
        k=index(d)
        out[k]=1-(1-out.get(k,0))*close[d]/(close[d]+cash)
    for i in range(start,end):
        if i not in levels or i-1 not in levels:raise ValueError('gap '+t)
    return [start,end,{str(k):round(v,10) for k,v in out.items()}],levels

def refresh(snapshot,end):
    stored=json.loads(Path('daily.json').read_text()).get('dividends',{})
    snapshot['dividends']=stored
    for t in symbols:
        prev=stored.get(t)
        if prev and prev[1]>=end:continue
        try:
            url=f'https://query1.finance.yahoo.com/v8/finance/chart/{t}?period1=0&period2={int(time.time())}&interval=1d&events=div,splits'
            raw=subprocess.check_output(['curl','-fsSL','-A','Mozilla/5.0','--retry','1','--retry-max-time','10','--max-time','10',url])
            new,_=parse(raw,t,end)
            if prev and (prev[0]!=new[0] or not prev[2].keys()<=new[2].keys()):raise ValueError('history shortened')
            stored[t]=new
        except Exception as err:print('::warning::Dividend fallback',t,err)
        time.sleep(1)
if __name__=='__main__':
    from update import BASE,EXTRA
    rows=json.load(open('months.json'));end=324+len(rows)
    extra=json.load(open('extra.json'));back=json.load(open('backdata.json'))
    snapshot=json.load(open('daily.json'));result={}
    for t in symbols:
        item,p=parse((Path(sys.argv[1])/t).read_bytes(),t,end)
        result[t]=item
        col=[r[BASE.index(t)] for r in rows] if t in BASE else extra[t] if t in EXTRA else back[t][324:]
        errors=[(abs(v-p[i]/p[i-1])*100,i) for i,v in enumerate(col,324) if v and i>=item[0]]
        print(t,item[0],len(item[2]),len(errors),round(max(errors)[0],4),max(errors)[1],sum(e>.1 for e,i in errors))
    snapshot['dividends']=result
    Path('daily.json').write_text(json.dumps(snapshot,allow_nan=False))
