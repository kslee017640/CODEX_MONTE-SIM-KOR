"""Independent dated quote and holding snapshots. Preserve last good data per component."""
import datetime as dt,html,json,re,subprocess,time,sys
from pathlib import Path
tickers='TQQQ SOXL QLD USD QQQ SOXX SCHD BULZ FNGU BITU BITX AAPL TSLA VFINX VGSIX VGTSX VBMFX ^BTC'.split()
def fetch(url):
    return subprocess.check_output(['curl','-fsSL','-A','Mozilla/5.0','--retry','1','--retry-max-time','8','--max-time','8',url]).decode()
def clean(s):
    return ' '.join(html.unescape(re.sub('<[^>]*>',' ',re.sub(r'<(script|style).*?</\1>','',s,flags=re.S))).split())
def day(d):return dt.datetime.strptime(d,'%b %d, %Y').date().isoformat()
def quote(raw,t):
    text=clean(raw)
    if '('+t+')' not in text[:1050]:raise ValueError('symbol')
    price,change,date=re.search(r'Compare ([\d,.]+) [+-]?[\d,.]+ \(([+-]?[\d.]+)%\) (?:At close: )?(\w{3} \d+, \d{4})',text).groups()
    def number(key):
        m=re.search(key+r' \$?([\d,.]+)',text[:1700])
        return float(m[1].replace(',','')) if m else None
    result=dict(date=day(date),price=float(price.replace(',','')),change=float(change),volume=number('Volume'),lo=number('52-Week Low'),hi=number('52-Week High'),fee=number('Expense Ratio'))
    if not result['price']>0 or (t not in ('TSLA','AAPL') and result['fee'] is None):raise ValueError('quote')
    span=re.search(r'52-Week Range ([\d,.]+) - ([\d,.]+)',text)
    if span:result['lo'],result['hi']=[float(v.replace(',','')) for v in span.groups()]
    return result
def holdings(raw,t):
    text=clean(raw)
    if t not in text[:1050]:raise ValueError('symbol')
    stamp=day(re.search(r'(?:Updated|As of) (\w{3} \d+, \d{4})',text)[1])
    items=[]
    for row in re.findall('<tr.*?</tr>',raw,re.S):
        cells=[clean(v) for v in re.findall('<td.*?>(.*?)</td>',row,re.S)]
        if len(cells)<4 or cells[3]=='n/a' or not cells[0].isdigit():continue
        name=cells[2]
        weight=float(cells[3].replace('%','').replace(',',''))
        if not -500<weight<500 or not name:raise ValueError('invalid holding')
        items.append([cells[1],name,weight])
    if not 1<=len(items)<=1000:raise ValueError('empty holdings')
    n=re.search('Total Holdings ([0-9,]+)',text)
    return dict(asof=stamp,items=items[:25],total=int(n[1].replace(',','')) if n else None)
def bitcoin(raw):
    a=json.loads(raw)['chart']['result'][0]
    q=a['indicators']['quote'][0]
    days=[dt.datetime.fromtimestamp(d,dt.timezone.utc).date() for d in a['timestamp']]
    i=max(i for i,d in enumerate(days) if q['close'][i] and q['close'][i-1] and d<dt.datetime.now(dt.timezone.utc).date())
    return dict(date=str(days[i]),price=q['close'][i],change=100*(q['close'][i]/q['close'][i-1]-1),volume=q['volume'][i],lo=min(filter(None,q['low'][i-363:i+1])),hi=max(filter(None,q['high'][i-363:i+1])))
def refresh(snapshot,cache=None):
    store=json.loads(Path('daily.json').read_text()).get('instruments',{})
    misses=[]
    for t in tickers:
        typ='stocks' if t in ('AAPL','TSLA') else 'quote/mutf' if t.startswith('V') else 'etf'
        base='https://stockanalysis.com/'+typ+'/'+t.lower()+'/'
        item=store.setdefault(t,{})
        for part in ['o'] if typ=='stocks' or t=='^BTC' else ['o','h']:
            try:
                if t=='^BTC':
                    raw=(cache/'btc').read_text() if cache else fetch('https://query1.finance.yahoo.com/v8/finance/chart/BTC-USD?interval=1d&range=2y')
                    result=bitcoin(raw)
                else:
                    raw=(cache/(t+'.'+part)).read_text() if cache else fetch(base+('holdings/' if part=='h' else ''))
                    result=(holdings if part=='h' else quote)(raw,t)
                key='date' if part=='o' else 'asof'
                if result[key]<item.get(key,''):raise ValueError('stale')
                item.update(result)
                if not cache:time.sleep(.35)
            except Exception as err:
                misses.append(t+':'+part)
                print('::warning::Keeping prior snapshot',t,part,err)
        if t in ('TQQQ','QLD','USD','SOXL'):
            try:
                url='https://www.direxion.com/product/daily-semiconductor-bull-bear-3x-etfs' if t=='SOXL' else 'https://www.proshares.com/our-etfs/leveraged-and-inverse/'+t.lower()
                details=clean((cache/(t+'.p')).read_text() if cache else fetch(url))
                match=re.search(r'Expense Ratio \(gross/net %\) ([\d.]+) / ([\d.]+)' if t=='SOXL' else r'Gross Expense Ratio ([\d.]+)% Net Expense Ratio ([\d.]+)%',details)
                if float(match[2])==item['fee']:item.update(gross=float(match[1]),grossFor=item['fee'])
            except Exception as err:print('::warning::Gross expense unavailable',t,err)
        if cache:print(t,item.get('date'),item.get('fee'),item.get('volume'),item.get('asof'),len(item.get('items',[])))
    snapshot['instruments']=store
    snapshot['instrumentMisses']=misses
if __name__=='__main__':
    p=Path('daily.json')
    data=json.loads(p.read_text())
    refresh(data,Path(sys.argv[1]))
    p.write_text(json.dumps(data,allow_nan=False))
