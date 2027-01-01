const assert=require('node:assert/strict'),sim=require('./engine'),rows=require('./months.json')
const opts={initial:100,weights:[.5,.5],count:1,amount:0,years:1}
const a=Array.from({length:12},()=>[1,1,1])
a[2][0]=2;a[3][1]=2
assert.equal(sim(a,opts).metrics[2][0],225)
assert.equal(sim(a,{...opts,rebalance:0}).metrics[2][0],200)
const b=Array.from({length:12},()=>[1,1,1])
b[0][2]=2
assert.equal(sim(b,{...opts,amount:10,years:2}).metrics[2][0],820)
assert.equal(sim(b,{...opts,amount:10,years:2}).metrics[3][0],205)
b[0][0]=b[0][1]=2
assert.ok(Math.abs(sim(b,{...opts,amount:10}).metrics[2][0]-440)<1e-8)
assert.equal(sim([...a,...b],{...opts,random:()=>.99}).metrics[2][0],200)
assert.throws(()=>sim(a,{...opts,weights:[.4,.4]}))
let seed=9
const referenceRows=rows.slice(0,168)
const r=sim(referenceRows,{weights:[.45,.25,.1,.05,.05,.05,.025,.025],random:()=> (seed=seed*16807%2147483647)/2147483647})
assert.ok(Math.abs(r.history.cagr-.5744)<.001)
assert.ok(Math.abs(r.metrics[0][5000]-.5882)<.02)
console.log(r.metrics.map(a=>a[5000]))
const flat=Array.from({length:12},()=>[1,1,1])
const gone=sim(flat,{...opts,flow:'withdraw',amount:20})
assert.equal(gone.survival,0)
assert.equal(gone.metrics[0][0],0)
assert.equal(gone.metrics[4][0],-1)
assert.equal(gone.metrics[5][0],0)
assert.equal(sim(flat,{...opts,years:10}).metrics[10][0],.1)
assert.equal(sim(flat,{...opts,flow:'percent',frequency:12,rate:.1}).metrics[2][0],90)
assert.equal(sim([...flat,...a],{...opts,years:2,mode:'block',minBlock:2,maxBlock:2,circular:false}).metrics[2][0],225)
assert.equal(sim([...flat,...a],{...opts,mode:'month',random:()=>0}).metrics[2][0],100)
assert.equal(sim(b,{...opts,adjust:false,amount:10,frequency:3}).metrics[2][0],240)
assert.equal(sim(b,{...opts,flow:'withdraw',amount:10,frequency:3}).metrics[2][0],120)
assert.equal(sim(b,{...opts,amount:10,frequency:12}).metrics[2][0],220)
// Reproduce the public FAQ's sequence-of-returns example.
const example=[.01,.05,-.02,-.07,.04].flatMap(r=>Array.from({length:12},(_,i)=>[i?1:1+r,1]))
function sequence(worst){
 let j=0
 return sim(example,{years:5,weights:[1],count:1,initial:100,amount:0,worst,random:()=>j++/5})
}
const stress=sequence(2)
assert.ok(Math.abs(stress.series[1][0][0]-93)<1e-9)
assert.ok(Math.abs(stress.series[2][0][0]-91.14)<1e-9)
assert.ok(Math.abs(stress.series[3][0][0]-92.0514)<1e-9)
assert.ok(Math.abs(stress.metrics[0][0]-sequence(0).metrics[0][0])<1e-9)
assert.equal(gone.depletionMonth,5)
assert.equal(gone.depletedCount,1)
assert.equal(sim(flat,opts).depletionMonth,null)
assert.equal(sim.percentile([1,2,3,4],50),2)
assert.equal(sim.percentile([1,2,3,4],100),4)
assert.equal(sim.percentile([1,2,3,4],0),1)
assert.equal(sim.percentile([1,2,NaN],100),2)
assert.equal(sim.probability([0,.05,.1,.1],.1),.5)
assert.equal(sim.probability([0, .3-.2],.1),.5)
assert.throws(()=>sim(flat,{...opts,worst:2}))
assert.throws(()=>sim(flat,{...opts,frequency:0}))
assert.ok(Math.abs(sim.expectedAnnual(.01)-.12682503)<1e-7)
const btcMean=referenceRows.reduce((s,r)=>s+r[2]-1,0)/referenceRows.length
assert.equal((sim.expectedAnnual(btcMean)*100).toFixed(2),'222.77')
const draw={...opts,years:3,frequency:12,rate:.1}
const regular=sim(flat,{...draw,flow:'percent'})
assert.equal(regular.spending[0][0][0],10)
assert.equal(regular.spending[1][0][0],9)
assert.equal(regular.spending[2][0][0],8.1)
assert.equal(gone.spending[0][0][0],100)
assert.equal(sim(flat,{...draw,flow:'withdraw',amount:120}).spending[1][0][0],0)
assert.deepEqual(sim(flat,{...opts,years:2,amount:10,frequency:3}).principal,[[100,140,180],[100,140,180]])
const doubled=flat.map(a=>a.slice());doubled[0][2]=2
assert.deepEqual(sim(doubled,{...opts,amount:10}).principal,[[100,340],[100,220]])
assert.deepEqual(sim(doubled,{...opts,amount:10,adjust:false}).principal,[[100,220],[100,160]])
assert.deepEqual(gone.principal,[[100,100],[100,100]])
assert.equal(r.principal[1][15],142000)

for(const [ticker,data] of Object.entries(require('./extra.json'))){
 assert.equal(data.length,rows.length)
 const start=data.findIndex(Number.isFinite)
 const sample=rows.slice(start).map((r,i)=>[data[start+i],r.at(-1)])
 const result=sim(sample,{mode:'month',weights:[1],count:10})
 assert.equal(result.history.monthly.length,sample.length,ticker)
 assert.ok(Number.isFinite(result.metrics[2][5]))
}

const linked=require('./extra.json').FNGU
assert.equal(linked.findIndex(Number.isFinite),73)
assert.ok(Math.abs(linked.slice(73,158).reduce((a,b)=>a*b,1)-523.5/58.2)<1e-7)
assert.equal(linked[158],0.6836720306)

for(const mode of ['month','year','block']){
 const sample=mode==='month'?rows:rows.slice(0,Math.floor(rows.length/12)*12)
 const result=sim(sample,{mode,weights:[.45,.25,.1,.05,.05,.05,.025,.025],count:100})
 assert.equal(result.history.monthly.length,sample.length)
 assert.ok(result.metrics[2].every(Number.isFinite))
}

// The first and last windows each retain paired monthly CPI and asset factors.
const windows=Array.from({length:13},()=>[1,1,1])
windows[0]=[3,3,1]
windows[12]=[2,2,4]
for(const rebalance of [0,3,12]){
 const pick=random=>sim(windows,{...opts,mode:'rolling',random,rebalance})
 assert.equal(pick(()=>0).metrics[2][0],300)
 const last=pick(()=>.999999)
 assert.equal(last.metrics[2][0],200)
 assert.equal(last.metrics[3][0],50)
}
assert.throws(()=>sim(windows.slice(0,11),{...opts,mode:'rolling'}))

const quote=require('./daily.json')
assert.equal(quote.factors.length,14)
assert.ok(quote.factors.every(x=>Number.isFinite(x)&&x>.1&&x<5))
assert.ok(quote.session<=quote.base&&quote.base<quote.date)
assert.equal(new Date(quote.base+'T00:00Z').getTime()+86400000,Date.parse(quote.date.slice(0,7)+'-01T00:00Z'))
assert.equal(quote.cpiMonth,new Date(Date.UTC(2012,rows.length-1,1)).toISOString().slice(0,7))
assert.ok(quote.cpi>0)

const archive=require('./stress.json')
assert.equal(archive.length,120)
assert.ok(archive.every(r=>r.length===15&&r.every(v=>v>0&&Number.isFinite(v))))
const shock=flat.map((r,i)=>i===0?[.25,.75,1.25]:r)
for(const mode of ['year','month','block','rolling']){
 const forced=sim(flat,{...opts,mode,crisis:shock,years:2})
 assert.equal(forced.metrics[2][0],50)
 assert.equal(forced.metrics[3][0],40)
 assert.equal(forced.history.cagr,0)
 assert.ok(Math.abs(sim(flat,{...opts,mode,drag:.2}).metrics[2][0]-80)<1e-8)
}
assert.throws(()=>sim(flat,{...opts,crisis:shock,worst:1}))

const bt=require('./backtest'),btData=require('./backdata.json')
btData.CPI.push(...rows.map(r=>r[8]))
for(const x of Object.values(btData))assert.equal(x.length,324+rows.length)
const linkedBt=bt(btData,384,502,{QQQ:.4,VGTSX:.2,VGSIX:.1,VBMFX:.3},10000)
assert.ok(Math.abs(linkedBt.balance-28388)<2)
assert.ok(Math.abs(linkedBt.mdd+.2569)<.0001)
assert.ok(Math.abs(bt(btData,384,502,{VFINX:1},10000).balance-38043)<150)
const twoMonths={a:[2,1],b:[1,2],CPI:[1,1.2]}
assert.equal(bt(twoMonths,0,1,{a:.5,b:.5},100,0,0).balance,200)
assert.equal(bt(twoMonths,0,1,{a:.5,b:.5},100,0,1).balance,225)
assert.equal(bt(twoMonths,0,1,{a:1},100,10,1,true).balance,222)
assert.throws(()=>bt(twoMonths,0,1,{a:1},100,-300))

// Monthly path tests for principal, net profit, recovery and Calmar.
{
 const path=(f,settings={})=>sim(Array.from({length:12},(_,i)=>[f[i]??1,1]),{...opts,weights:[1],adjust:false,...settings}).metrics.map(m=>m[0])
 const recovered=path([1.25,.5,1,2,1.2])
 assert.equal(recovered[18],2)
 assert.equal(recovered[19],1)
 assert.equal(recovered[17],50)
 const open=path([.5,2,.25])
 assert.ok(Number.isNaN(open[18]))
 assert.equal(open[17],-75)
 const deposits=path([],{amount:10,flow:'deposit'})
 assert.equal(deposits[16],220)
 assert.equal(deposits[17],0)
 assert.equal(deposits[18],0)
 assert.ok(Number.isNaN(deposits[19]))
 assert.equal(path([.5],{amount:40,flow:'withdraw'})[17],-50)
 assert.equal(path([],{amount:15,flow:'withdraw'})[17],0)
 const projected=sim(Array.from({length:12},()=>[1,2]),{...opts,weights:[1],amount:1,adjust:true}).metrics
 assert.equal(projected[16][0],8290)
 assert.equal(projected[17][0],0)
}

// Same draw order, first hits and consecutive months below the prior high.
{
 const track=[.5,1,2,2,.5,2,1,1,1,1,1,1].map(x=>[x,1])
 const r=sim(track,{...opts,weights:[1],targets:[100,150,201],count:2})
 assert.deepEqual([...r.paired],[200,200])
 assert.deepEqual(r.hits.map(a=>a[0]),[0,4,NaN])
 assert.equal(r.metrics[20][0],2)
 const inflation=sim(Array.from({length:12},()=>[1.02,1.02]),{...opts,weights:[1],targets:[101]})
 assert.ok(Number.isNaN(inflation.hits[0][0]))
 const annualRows=track.concat(Array.from({length:12},()=>[1,1]))
 const paths=sim(annualRows,{...opts,weights:[1],count:50,seed:31})
 assert.deepEqual([...paths.paired].sort((x,y)=>x-y),[...paths.metrics[2]])
 assert.notDeepEqual([...paths.paired],[...paths.metrics[2]])
}

{
 const data=Array.from({length:12},()=>[1.02,1])
 const rates=data.map((_,i)=>i%2?.03:0)
 const settings={...opts,weights:[1],seed:123,rates}
 const base=sim(data,settings).metrics
 const forced=sim(data,{...settings,rates:rates.map(()=>0),crisis:data,crisisRates:rates}).metrics
 for(const result of [base,forced]){
  assert.ok(Math.abs(result[8][0]-.06/Math.sqrt(144*.015**2/11))<1e-9)
  assert.ok(Math.abs(result[9][0]-.06/Math.sqrt(.0006))<1e-9)
 }
 assert.throws(()=>sim(data,{...settings,rates:[]}))
 for(const mode of ['year','rolling','month','block']){
  const input=data.concat(data).map((_,i)=>[1.005+i*.001,1])
  const p={...settings,mode,worst:1,years:4,count:20,rates:input.map(([x])=>x-1)}
  const result=sim(input,p).metrics
  assert.ok(result[9].every(Number.isNaN))
  assert.deepEqual(result,sim(input,p).metrics)
  assert.deepEqual(result[2],sim(input,{...p,rates:null}).metrics[2])
 }
}

// Moving-average KRW basis, tax on sales only, and transaction expenses.
{
 const account=require('./ledger'),bt=require('./backtest')
 const c={fx:1000,fee:0,spread:0,exchange:0,reb:0,gain:.22,free:0,div:0,exit:false,taxable:[true],yields:[0]}
 const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y)
 function finish(changes={},factor=1,spot=1000){
  const a=account({...c,...changes},[1],100)
  a.step([factor],1,spot,0,0,false,true,true)
  return a
 }
 close(finish({},2).value,200)
 close(finish({exit:true},2).value,178)
 close(finish({exit:true,free:50000},2).value,189)
 close(finish({exit:true},1,1250).value,95.6)
 close(finish({exit:true,fee:.01,spread:.01,exchange:.01}).value,100*.99**2*.98/1.02)
 close(finish({div:.15,yields:[.12]}).value,99.85)
 const a=account({...c,exit:true},[1],100)
 a.step([1.5],1,1000,-75,0,false,false,false)
 a.step([1/3],1,1000,0,0,false,true,true)
 close(a.report()[3],0)
 const two={...c,taxable:[true,true],yields:[0,0],reb:.01,gain:0}
 const r=account(two,[.5,.5],100)
 r.step([2,1],1,1000,0,0,true,true,true)
 close(r.report()[0],.5)
 const data=Array.from({length:12},(_,i)=>[i%2?1.2:.92,1,1])
 const cost={...two,fee:.001,exchange:.001,gain:.22,exit:true,moves:data.map(()=>1.01),history:Array.from({length:13},(_,i)=>1000*1.01**i)}
 const mc=sim(data,{...opts,cost,amount:20,rebalance:3})
 const result=bt({X:data.map(r=>r[0]),Y:data.map(()=>1),CPI:data.map(()=>1)},0,11,{X:.5,Y:.5},100,20,3,false,0,cost)
 close(mc.metrics[2][0],result.balance)
 close(mc.metrics[0][0],result.cagr)
 mc.expenses.forEach((v,i)=>close(v,result.expenses[i]))
}

{
 const progress=[]
 const settings={...opts,count:250,seed:42}
 const tracked=sim(a,{...settings,progress:n=>progress.push(n)})
 assert.equal(progress.at(-1),settings.count)
 assert.ok(progress.every((v,i)=>v>(progress[i-1]||0)))
 assert.deepEqual(tracked,sim(a,settings))
}

// Historical zero distributions must not fall back to a positive annual yield.
{
 const create=require('./ledger')
 const settings={fx:1000,fee:0,spread:0,exchange:0,reb:0,gain:.2,free:0,div:.15,exit:false,taxable:[true],yields:[.12],dividends:[[0,.01]]}
 const a=create(settings,[1],100)
 a.step([1],1,1000,0,0,false,false,false,0)
 assert.equal(a.value,100)
 a.step([1],1,1000,0,0,false,false,false,1)
 assert.equal(a.value,99.85)
 const b=create(settings,[1],100)
 b.step([2],1,1000,-100,0,false,true,false,0)
 assert.ok(Math.abs(b.value-(100-10/.9))<1e-8)
 const options={...opts,years:3,count:100,seed:38}
 const full=sim(rows.slice(0,168),{...options,weights:[1,0,0,0,0,0,0,0]})
 const light=sim(rows.slice(0,168),{...options,weights:[1,0,0,0,0,0,0,0],compactUI:true})
 assert.deepEqual(full.metrics,light.metrics)
 assert.deepEqual(full.series.map(r=>r.slice(0,3)),light.series)
}

// Check each investment horizon against the same seeded 20-year sample.
{
 const input=rows.slice(0,168).map(r=>[r[0],r[1],r[8]])
 const base={...opts,comparePeriods:true,seed:394,count:150,amount:5,initial:200}
 const cost={fx:1350,fee:.0007,spread:.0002,exchange:.0005,reb:0,gain:.22,free:2500000,div:.15,exit:true,taxable:[true,true],yields:[.008,.005],moves:input.map(()=>1)}
 for(const variant of [{},{cost},{worst:2},{flow:'withdraw',amount:25},{mode:'rolling'}]){
  const full=sim(input,{...base,...variant,years:20})
  for(const years of [5,10,15,20]){
   const r=sim(input,{...base,...variant,years})
   const p=r.periods[years],q=(k,n=50)=>sim.percentile(r.metrics[k],n)
   assert.deepEqual(full.periods,r.periods)
   assert.equal(p.balance,q(3));assert.equal(p.low,q(3,5))
   assert.equal(p.cagr,q(0));assert.equal(p.dd,q(5))
   assert.equal(p.recovery,Number.isFinite(q(18))?q(18):null)
   assert.deepEqual(r.metrics[2],r.series[years][0])
  }
 }
}
