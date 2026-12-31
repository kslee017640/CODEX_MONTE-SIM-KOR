import update,history,datetime as dt,json,math,statistics as s,zipfile,csv
from pathlib import Path
import sys
cache=Path(sys.argv[1]) if len(sys.argv)>1 else None
if cache:update.fetch=lambda u:(cache/u.split('/')[-1]).read_text()
prices={t:update.equity(t,1984) for t in 'QQQ SOXX TQQQ SOXL TSLA SCHD QLD USD AAPL'.split()}
rf=dict(enumerate(json.load(open('daily.json'))['bills'],138))
for t in ('NDX','SOX'):
 r=(json.loads((cache/(t+'-34')).read_text()) if cache else json.loads(update.fetch(f'https://api.nasdaq.com/api/quote/{t}/historical?assetclass=index&fromdate=1996-01-01&todate=2025-12-31&limit=10000')))['data']['tradesTable']['rows']
 prices[t]={dt.datetime.strptime(x['date'],'%m/%d/%Y').date():float(x['close'].replace(',','')) for x in r}
def monthly(t,n=1):
 d={}
 for day,x in sorted(prices[t].items()):
  i=history.index(day)
  if i>=324+len(rows):break
  if d:d[i]=d.get(i,1)*(1+n*(x/prev-1))
  else:d[i]=1
  prev=x
 del d[min(d)]
 return d
def compare(a,b):
 x,y=zip(*[(a[i],b[i]) for i in sorted(a.keys()&b.keys())])
 return [len(x),round(s.correlation(x,y),5),round(100*s.mean(abs(j-k) for j,k in zip(x,y)),4),round(100*max(abs(j-k) for j,k in zip(x,y)),4),round(1200*s.mean(math.log(j/k) for j,k in zip(x,y)),3)]
rows=json.load(open('months.json'))
for j,t in enumerate('TQQQ SOXL X TSLA AAPL SCHD QQQ SOXX'.split()):
 if t!='X':print(t,compare(monthly(t),{i+324:r[j] for i,r in enumerate(rows)}))
for t,b,n in [('QQQ','NDX',1),('SOXX','SOX',1),('QLD','QQQ',2),('USD','SOXX',2),('TQQQ','QQQ',3),('SOXL','SOXX',3)]:
 print(t,b)
 for start,end in [(0,420),(420,492)]:
  ref={i:v for i,v in monthly(t).items() if start<=i<end}
  for style in (['flat','rf'] if n>1 else ['flat']):
   pred={i:v*math.exp(-((.01/12+(n-1)*(.03/12 if style=='flat' else rf[i]))) if n>1 else 0) for i,v in monthly(b,n).items() if 138<=i<492}
   print(style,compare(pred,ref))

  if t in history.RESIDUAL:
   model=monthly(b,n)
   if start==0:
    fit=12*s.mean(math.log(pred[i]/ref[i]) for i in ref)
    print('fitted annual log residual',fit,'stored',history.RESIDUAL[t])
   else:
    assert len(ref)==72
    revised={i:model[i]*math.exp(-(.01+history.RESIDUAL[t])/12-(n-1)*rf[i]) for i in ref}
    print('revised',compare(revised,ref))

# Compare equal month weight with calendar-day funding residuals.
import calendar
for t,b,n in [('TQQQ','QQQ',3),('SOXL','SOXX',3),('QLD','QQQ',2)]:
 ref=monthly(t);base=monthly(b,n)
 def days(i):return calendar.monthrange(i//12+1985,i%12+1)[1]/365.25
 for scale in [lambda i:1/12,days]:
  train=[i for i in ref if i<420]
  residual=s.mean(math.log(base[i]/ref[i])-(n-1)*rf[i] for i in train)/s.mean(scale(i) for i in train)
  print(t,residual,*[compare({i:base[i]*math.exp(-residual*scale(i)-(n-1)*rf[i]) for i in range(a,z)},ref) for a,z in [(420,492),(492,502)]])
