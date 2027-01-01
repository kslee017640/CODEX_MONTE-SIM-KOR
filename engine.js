if(typeof module!=='undefined')var account=require('./ledger')
// Gross monthly total return factors followed by CPI ratio. January 2012 first.
function simulate(rows,{weights,initial=70000,amount=400,years=15,frequency=1,adjust=true,rebalance=3,count=10000,seed,random=Math.random,mode='year',minBlock=1,maxBlock=1,circular=true,flow='deposit',rate=.04,worst=0,crisis=[],drag=0,targets=[],comparePeriods=false,compactUI=false,progress=null,cost=null,rates=null,crisisRates=[]}) {
 // Mulberry32: replay the same sample draws across allocations and detail views.
 if(seed!==undefined)random=()=>{
  let z=seed=(seed+0x6D2B79F5)|0
  z=Math.imul(z^(z>>>15),z|1)
  z^=z+Math.imul(z^(z>>>7),z|61)
  return ((z^(z>>>14))>>>0)/4294967296
 }
 if(!Number.isInteger(years)||years<1||years>60||!Number.isInteger(count)||count<1||count>100000)throw Error('계산 기간 또는 횟수를 확인하세요.')
 if(!Number.isInteger(worst)||worst<0||worst>years)throw Error('앞으로 옮길 연수는 투자 기간 이내로 설정하세요.')
 if(!['deposit','withdraw','percent','none'].includes(flow)||![1,3,12].includes(frequency)||![0,1,3,6,12].includes(rebalance)||!['month','year','block','rolling'].includes(mode))throw Error('계산 설정을 확인하세요.')
 if(!Number.isFinite(initial)||initial<=0||!Number.isFinite(amount)||amount<0||!Number.isFinite(rate)||rate<0||rate>1)throw Error('금액 또는 인출 비율을 확인하세요.')
 if(crisis.length%12||crisis.some(r=>r.length!==weights.length+1||r.some(v=>!Number.isFinite(v)||v<=0))||(crisis.length&&worst)||!Number.isFinite(drag)||drag<0||drag>=1)throw Error('스트레스 설정을 확인하세요.')
 if(rates&&(rates.length!==rows.length||crisisRates.length!==crisis.length||[...rates,...crisisRates].some(v=>!Number.isFinite(v)||v<=-1)))throw Error('월별 무위험 수익률 자료를 확인하세요.')
 const checkpoints=comparePeriods?[5,10,15,20]:[]
 const horizon=comparePeriods?Math.max(20,years):years
 const periods={}
 for(const y of checkpoints)periods[y]=Array.from({length:4},()=>new Float64Array(count))
 const hurdles=new Float64Array(12*horizon)
 const draws=new Int32Array(12*horizon)
 const expenses=cost?Array.from({length:5},()=>new Float64Array(count)):[]
 const haircut=(1-drag)**(1/12)
 const rolling=mode==="rolling"
 const n=weights.length,blocks=rows.length/12
 if(rows.length<2||(rolling?rows.length<12:mode!=="month"&&rows.length%12)||rows.some(row=>row.length!==n+1||row.some(v=>!Number.isFinite(v)||v<=0)))throw Error('월별 자료 오류')
 if(weights.some(w=>!Number.isFinite(w)||w<0)||Math.abs(weights.reduce((a,b)=>a+b,0)-1)>1e-8)throw Error('배분 비중 합계를 100%로 맞춰 주세요.')
 if(mode==='block'&&(!Number.isInteger(minBlock)||!Number.isInteger(maxBlock)||minBlock>maxBlock||minBlock<1||maxBlock>blocks))throw Error('블록 길이는 선택한 자료 기간 이내로 지정하세요.')
 const series=Array.from({length:years+1},()=>Array.from({length:4},()=>new Float64Array(count)))
 // Extra metrics: nominal principal, net gain, trough-to-recovery months, full-period Calmar.
 const paired=new Float64Array(count)
 const hits=targets.map(()=>new Float64Array(count).fill(NaN))
 const metrics=Array.from({length:21},()=>new Float64Array(count))
 // A complete calendar year always starts at target weights after December rebalancing.
 const cached=!crisis.length&&rebalance&&!rolling&&mode!=='month'?new Float64Array(rows.length):null
 const withdrawals=['withdraw','percent'].includes(flow)
 const spending=withdrawals?Array.from({length:years},()=>[new Float64Array(count),new Float64Array(count)]):[]
 // Only one of the two contribution series varies with each simulated CPI path.
 const depositing=flow==='deposit'&&amount>0
 const variablePaid=depositing?Array.from({length:years},()=>new Float64Array(count)):[]
 const depleted=[]
 const factors=new Float64Array(12*horizon),inflations=new Float64Array(12*horizon)
 function stressPath(){
  // Reorder whole simulated portfolio years, retaining the associated monthly CPI.
  const ranked=worst?[]:null,assets=weights.slice()
  let left=0,offset=0
  for(let y=0;y<horizon;y++){
   const forced=y*12<crisis.length
   if(forced)offset=0
   else if(rolling)offset=Math.floor(random()*(rows.length-11))
   else if(mode!=='month'){
    if(!left){
     left=mode==='block'?minBlock+Math.floor(random()*(maxBlock-minBlock+1)):1
     offset=Math.floor(random()*(circular?blocks:blocks-left+1))
    }else offset=(offset+1)%blocks
    left--
   }
   let gross=1
   for(let m=1;m<=12;m++){
    const ix=forced?y*12+m-1:mode==='month'?Math.floor(random()*rows.length):(rolling?offset:12*offset)+m-1
    if(cost)draws[y*12+m-1]=forced?~ix:ix
    const row=forced?crisis[ix]:rows[ix]
    let factor=cached?cached[ix]:0
    if(!cached){
    for(let i=0;i<n;i++)factor+=assets[i]*=row[i]
    for(let i=0;i<n;i++)assets[i]=rebalance&&m%rebalance===0?weights[i]:assets[i]/factor
    }
    if(!forced)factor*=haircut
    gross*=factor
    factors[y*12+m-1]=factor
    inflations[y*12+m-1]=row[n]
    if(rates)hurdles[y*12+m-1]=forced?crisisRates[ix]:rates[ix]
   }
   if(worst)ranked.push({y,gross})
  }
  if(!worst)return null
  return ranked
 }
 function ordered(ranked,limit){
  if(!ranked)return null
  ranked=ranked.slice(0,limit)
  const sorted=ranked.slice().sort((a,b)=>a.gross-b.gross).slice(0,worst)
  const first=new Set(sorted.map(x=>x.y))
  return [...first,...ranked.filter(x=>!first.has(x.y)).map(x=>x.y)]
 }
 function run(id,historical,limit=years,order=null,extra=false){
  // Track unit NAV separately so withdrawals, including depletion, never affect TWR.
  const book=cost&&!historical?account(cost,weights,initial):null
  let spot=cost?.fx
  let balance=initial,price=1,growth=1,peak=initial,unitPeak=1,dd=0,unitDD=0,annual=[],monthly=[]
  let premium=0,premiumSq=0
  let low=1,lowCash=1,sum=0,squares=0,down=0,annualSum=0,pv=0
  const assets=weights.slice()
  let streak=0,longest=0,next=0
  if(!historical&&!extra)while(next<targets.length&&initial>=targets[next])hits[next++][id]=0
  let invested=initial,exhausted=false,principalPaid=initial,received=0,trough=0,recovery=0
  if(!historical&&!extra)series[0][0][id]=series[0][1][id]=initial
  for(let y=0;y<(historical?blocks:limit);y++){
   const start=growth
   let paid=0,realPaid=0
   for(let m=1;m<=12;m++){
    if(historical&&12*y+m>rows.length)break
    const k=12*(order?order[y]:y)+m-1
    let factor=factors[k]
    if(historical){
     factor=0
     for(let i=0;i<n;i++)factor+=assets[i]*=rows[k][i]
     for(let i=0;i<n;i++)assets[i]=rebalance&&m%rebalance===0?weights[i]:assets[i]/factor
    }
    if(historical&&cached)cached[k]=factor
    if(book){
     const draw=draws[k],forced=draw<0
     const row=forced?crisis[~draw]:rows[draw]
     spot*=forced?cost.forced[~draw]:cost.moves[draw]
     price*=inflations[k]
     const due=m%frequency===0,cash=due?amount*(adjust?price:1):0
     const actual=book.step(row,forced?1:haircut,spot,depositing?cash:flow==='withdraw'?-cash:0,
       due&&flow==='percent'?rate:0,rebalance&&m%rebalance===0,m===12,y===limit-1&&m===12,forced?cost.crisisStart+(~draw):cost.start+draw)
     if(actual>0){principalPaid+=actual;invested+=actual/price}
     if(actual<0){received-=actual;paid-=actual;realPaid-=actual/price}
     if(balance>0)factor=Math.max(1e-12,(book.value-actual)/balance)
     balance=book.value
    }
    const ret=factor-1
    if(historical)monthly.push(ret)
    sum+=ret;squares+=ret*ret
    const delta=ret-(rates&&!historical?hurdles[k]:.0159/12)
    premium+=delta;premiumSq+=delta*delta
    down+=Math.min(0,delta)**2
    growth*=factor
    if(!book){
    price*=historical?rows[k][n]:inflations[k]
    balance*=factor
    if(!historical&&m%frequency===0){
     const cash=amount*(adjust?price:1)
     if(flow==='deposit'){balance+=cash;principalPaid+=cash;invested+=adjust?cash:cash/price}
     if(withdrawals&&balance>0){
      const desired=flow==='withdraw'?cash:balance*rate
      const actual=Math.min(desired,balance)
      balance=flow==='percent'?balance*(1-rate):balance-actual
      received+=actual;paid+=actual
      realPaid+=actual/price
     }
    }
    }
    if(balance===0&&!exhausted&&!historical&&!extra&&y<years){depleted.push(12*y+m);exhausted=true}
    peak=Math.max(peak,balance);unitPeak=Math.max(unitPeak,growth)
    low=Math.min(low,growth);lowCash=Math.min(lowCash,balance/initial)
    dd=Math.min(dd,balance/peak-1);const decline=growth/unitPeak-1
    streak=decline<0?streak+1:0
    longest=Math.max(longest,streak)
    if(!historical&&!extra&&y<years)while(next<targets.length&&balance>=targets[next]*price)hits[next++][id]=12*y+m
    if(decline<unitDD){
     unitDD=decline
     trough=12*y+m
     recovery=NaN
    }else if(decline===0&&Number.isNaN(recovery))recovery=12*y+m-trough
   }
   if(historical&&12*(y+1)>rows.length)break
   annualSum+=growth/start-1
   // Discount each inflation-indexed year-end withdrawal to the beginning.
   pv+=price/growth
   if(historical)annual.push(growth/start-1)
   else{
    const point=periods[y+1]
    if(point&&(!separate||y+1===limit)){
     point[0][id]=balance/price
     point[1][id]=growth**(1/(y+1))-1
     point[2][id]=unitDD
     point[3][id]=recovery
    }
    if(extra||y>=years)continue
    if(withdrawals){
     spending[y][0][id]=paid
     spending[y][1][id]=realPaid
    }
    if(depositing)variablePaid[y][id]=invested
    const s=series[y+1]
    s[0][id]=balance;s[1][id]=balance/price
    s[2][id]=growth**(1/(y+1))-1;s[3][id]=(growth/price)**(1/(y+1))-1
    if(y+1===years)saveMain()
   }
  }
  if(historical){
   const vol=Math.sqrt(Math.max(0,12*(squares-sum*sum/monthly.length)/(monthly.length-1)))
   return {annual,monthly,cagr:growth**(1/blocks)-1,mean:Number.isInteger(blocks)?annualSum/blocks:null,vol}
  }
  function saveMain(){
   const months=years*12
   const vol=Math.sqrt(Math.max(0,12*(squares-sum*sum/months)/(months-1)))
  const excess=rates?premium/years:sum/years-.0159
  const excessVol=rates?Math.sqrt(Math.max(0,12*(premiumSq-premium*premium/months)/(months-1))):vol
  if(book)book.report().forEach((v,i)=>expenses[i][id]=v)
  paired[id]=balance
  const values=[series[years][2][id],series[years][3][id],balance,balance/price,dd,unitDD,
    annualSum/years,vol,excessVol>1e-12?excess/excessVol:NaN,down?excess/Math.sqrt(down/years):NaN,
    1/pv,1-(price/growth)**(1/years),1-low,1-growth,1-lowCash,1-balance/initial,
    principalPaid,balance+received-principalPaid,recovery,unitDD<0?series[years][2][id]/(-unitDD):NaN,longest]
  values.forEach((v,i)=>metrics[i][id]=v)
  }
 }
 const separate=!!(cost?.exit||worst)
 const history=run(0,true)
 const interval=Math.ceil(count/100)
 for(let i=0;i<count;i++){
  const ranked=stressPath()
  const limit=separate?years:horizon
  run(i,false,limit,ordered(ranked,limit))
  // Liquidation and worst-year reordering depend on the individual endpoint.
  if(separate)for(const y of checkpoints)if(y!==years)run(i,false,y,ordered(ranked,y),true)
  if(progress&&((i+1)%interval===0||i+1===count))progress(i+1)
 }
 for(const a of [...series.flatMap(row=>compactUI?row.slice(0,3):row),...metrics,...expenses,...hits,...spending.flat()])a.sort()
 depleted.sort((a,b)=>a-b)
 if(compactUI)for(const row of series)row.length=3
 const mid=Math.floor(depleted.length/2)
 const depletionMonth=depleted.length?(depleted[mid]+depleted[Math.floor((depleted.length-1)/2)])/2:null
 const fixed=Array.from({length:years+1},(_,i)=>initial+(depositing?amount*i*(12/frequency):0))
 const varying=depositing?[initial,...variablePaid.map(a=>{
  a.sort()
  return (a[Math.floor((count-1)/2)]+a[Math.floor(count/2)])/2
 })]:fixed
 const principal=adjust?[varying,fixed]:[fixed,varying]
 for(const y of checkpoints){
  const [real,cagr,dd,recover]=periods[y]
  for(const a of periods[y])a.sort()
  let valid=count
  while(valid&&Number.isNaN(recover[valid-1]))valid--
  const mid=Math.ceil(count/2)-1
  periods[y]={balance:real[mid],low:real[Math.ceil(.05*count)-1],cagr:cagr[mid],dd:dd[mid],recovery:valid?recover[Math.ceil(valid/2)-1]:null,open:1-valid/count}
 }
 return {periods,expenses:expenses.map(a=>a[Math.floor((count-1)/2)]),history,series,metrics,paired,hits,spending,principal,survival:1-depleted.length/count,depletionMonth,depletedCount:depleted.length}
}
if(typeof module!=='undefined')module.exports=simulate

// Sorted distributions use nearest rank, excluding undefined ratios.
function percentile(a,p){
 let n=a.length
 while(n&&!Number.isFinite(a[n-1]))n--
 return n?a[Math.max(0,Math.ceil(n*p/100)-1)]:NaN
}
function probability(a,t){
 let lo=0,hi=a.length
 while(lo<hi){
  const mid=(lo+hi)>>>1
  if(a[mid]<t-1e-12)lo=mid+1
  else hi=mid
 }
 return (a.length-lo)/a.length
}
function expectedAnnual(mean){return Math.expm1(12*Math.log1p(mean))}
if(typeof module!=='undefined')Object.assign(module.exports,{percentile,probability,expectedAnnual})
