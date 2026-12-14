// Gross monthly total return factors followed by CPI ratio. January 2012 first.
function simulate(rows,{weights,initial=70000,amount=400,years=15,frequency=1,adjust=true,rebalance=3,count=10000,random=Math.random,mode='year',minBlock=1,maxBlock=1,circular=true,flow='deposit',rate=.04}) {
 const n=weights.length,blocks=rows.length/12
 if(!rows.length||rows.length%12||rows.some(row=>row.length!==n+1||row.some(v=>!Number.isFinite(v)||v<=0)))throw Error('월별 자료 오류')
 if(weights.some(w=>!Number.isFinite(w)||w<0)||Math.abs(weights.reduce((a,b)=>a+b,0)-1)>1e-8)throw Error('배분 비중 합계를 100%로 맞춰 주세요.')
 if(mode==='block'&&(minBlock>maxBlock||minBlock<1||maxBlock>blocks))throw Error('블록 길이는 선택한 자료 기간 이내로 지정하세요.')
 const series=Array.from({length:years+1},()=>Array.from({length:4},()=>new Float64Array(count)))
 const metrics=Array.from({length:16},()=>new Float64Array(count))
 let survivors=0
 function run(id,historical){
  // Track unit NAV separately so withdrawals, including depletion, never affect TWR.
  let balance=initial,price=1,growth=1,peak=initial,unitPeak=1,dd=0,unitDD=0,annual=[],monthly=[]
  let low=1,lowCash=1,sum=0,squares=0,down=0,annualSum=0,pv=0,offset=0,left=0
  const assets=weights.slice()
  if(!historical)series[0][0][id]=series[0][1][id]=initial
  for(let y=0;y<(historical?blocks:years);y++){
   if(historical)offset=y
   else if(mode!=='month'){
    if(!left){
     left=mode==='block'?minBlock+Math.floor(random()*(maxBlock-minBlock+1)):1
     offset=Math.floor(random()*(circular?blocks:blocks-left+1))
    }else offset=(offset+1)%blocks
    left--
   }
   const start=growth
   for(let m=1;m<=12;m++){
    const row=rows[!historical&&mode==='month'?Math.floor(random()*rows.length):12*offset+m-1]
    let factor=0
    for(let i=0;i<n;i++)factor+=assets[i]*=row[i]
    const ret=factor-1
    if(historical)monthly.push(ret)
    sum+=ret;squares+=ret*ret;down+=Math.min(0,ret-.0159/12)**2
    growth*=factor
    price*=row[n]
    balance*=factor
    if(!historical&&m%frequency===0){
     const cash=amount*(adjust?price:1)
     if(flow==='deposit')balance+=cash
     if(flow==='withdraw')balance=Math.max(0,balance-cash)
     if(flow==='percent')balance*=1-rate
    }
    if(rebalance && m%rebalance===0){
     for(let i=0;i<n;i++)assets[i]=weights[i]
    }else{
     for(let i=0;i<n;i++)assets[i]/=factor
    }
    peak=Math.max(peak,balance);unitPeak=Math.max(unitPeak,growth)
    low=Math.min(low,growth);lowCash=Math.min(lowCash,balance/initial)
    dd=Math.min(dd,balance/peak-1);unitDD=Math.min(unitDD,growth/unitPeak-1)
   }
   annualSum+=growth/start-1
   // Discount each inflation-indexed year-end withdrawal to the beginning.
   pv+=price/growth
   if(historical)annual.push(growth/start-1)
   else{
    const s=series[y+1]
    s[0][id]=balance;s[1][id]=balance/price
    s[2][id]=growth**(1/(y+1))-1;s[3][id]=(growth/price)**(1/(y+1))-1
   }
  }
  const months=historical?rows.length:years*12
  const vol=Math.sqrt(Math.max(0,12*(squares-sum*sum/months)/(months-1)))
  if(historical)return {annual,monthly,cagr:growth**(1/blocks)-1,mean:annualSum/blocks,vol}
  if(balance>0)survivors++
  const excess=sum/years-.0159
  const values=[series[years][2][id],series[years][3][id],balance,balance/price,dd,unitDD,
    annualSum/years,vol,vol?excess/vol:NaN,down?excess/Math.sqrt(down/years):NaN,
    1/pv,1-(price/growth)**(1/years),1-low,1-growth,1-lowCash,1-balance/initial]
  values.forEach((v,i)=>metrics[i][id]=v)
 }
 const history=run(0,true)
 for(let i=0;i<count;i++)run(i,false)
 for(const a of [...series.flat(),...metrics])a.sort()
 return {history,series,metrics,survival:survivors/count}
}
if(typeof module!=='undefined')module.exports=simulate
