// Real ETF observations only for walk-forward testing. No pre-launch residual fit.
const sim=require('./engine'), {percentile:q}=sim, rows=require('./months.json')
const [actual,est]=require('./history.json')
const observed=rows.map(r=>[r[0],r[1],r[8]])
const weights=[.8,.2]
const opts={weights,initial:1,amount:0,flow:'none',rebalance:3,seed:3801,count:10000,years:3}
const percent=x=>+(100*x).toFixed(2)
function stats(sample,block){
 const r=sim(sample,{...opts,minBlock:block,maxBlock:block,mode:block===1?'year':'block',circular:false})
 const x=r.metrics[0]
 return [q(x,5),q(x,50),q(x,95),x.filter(v=>v<0).length/x.length,q(r.metrics[5],5)].map(percent)
}
for(let year=2017;year<=2023;year++){
 const i=12*(year-2012)
 const train=observed.slice(0,i),test=observed.slice(i,i+36)
 const r=sim(test,{...opts,count:1}).history
 console.log(year,percent(r.cagr),stats(train,1),stats(train,3))
}
const val=(t,i)=>{
 if(i>=324)return observed[i-324][t==='TQQQ'?0:1]
 const [start,v]=i>=actual[t][0]?actual[t]:est[t]
 return v[i-start]
}
const all=Array.from({length:29*12},(_,j)=>[val('TQQQ',144+j),val('SOXL',144+j),1])
for(const sample of [all,observed.slice(0,168)]){
 console.log('years',sample.length/12,stats(sample,1),stats(sample,3))
 const annual=sim(sample,{...opts,count:1}).history.annual
 const p=annual.filter(x=>x<0).length/annual.length
 const runs=annual.slice(2).filter((x,i)=>x<0&&annual[i]<0&&annual[i+1]<0).length
 console.log('three consecutive negative years',percent(p**3),percent(runs/(annual.length-2)))
}

// Enumerate every possible block path with equal probability; no simulation noise.
// Complete calendar years, quarter-end resets, no costs or cashflows.
function annualPath(row){
 let a=.8,b=.2,nav=1,peak=1,min=1,dd=0
 for(const [i,[x,y]] of row.entries()){
  a*=x;b*=y;nav=a+b;peak=Math.max(peak,nav);min=Math.min(min,nav);dd=Math.min(dd,nav/peak-1)
  if(i%3===2){a=.8*nav;b=.2*nav}
 }
 return {nav,peak,min,dd}
}
function roll(path){
 let nav=1,peak=1,dd=0
 for(const y of path){
  dd=Math.min(dd,y.dd,nav*y.min/peak-1)
  peak=Math.max(peak,nav*y.peak);nav*=y.nav
 }
 return [(nav**(1/path.length)-1)*100,dd*100]
}
function score(train,test,k,circular){
 const outcomes=[[],[]],actual=roll(test)
 function recur(a){
  if(a.length===test.length){
   roll(a).forEach((x,j)=>outcomes[j].push(x));return
  }
  for(let i=0;i<=(circular?train.length-1:train.length-k);i++){
   const next=a.slice()
   for(let j=0;j<k&&next.length<test.length;j++)next.push(train[(i+j)%train.length])
   recur(next)
  }
 }
 recur([])
 return outcomes.flatMap((x,j)=>{
  x.sort((a,b)=>a-b)
  const n=x.length,v=actual[j],median=q(x,50)
  const crps=x.reduce((s,u,i)=>s+Math.abs(u-v)-(2*i-n+1)*u/n,0)/n
  return [Math.abs(v-median),crps,Number(v>=q(x,5)&&v<=q(x,95))]
 })
}
const annual=Array.from({length:14},(_,i)=>annualPath(observed.slice(i*12,i*12+12)))
for(const horizon of [3,5])for(const circular of [true,false]){
 console.log('horizon',horizon,'circular',circular,'CAGR MAE,CRPS,hits / MDD MAE,CRPS,hits')
 for(let k=1;k<=5;k++){
  const scores=[]
  for(let i=5;i+horizon<=annual.length;i++)scores.push(score(annual.slice(0,i),annual.slice(i,i+horizon),k,circular))
  console.log(k,scores[0].map((_,j)=>+(scores.reduce((s,r)=>s+r[j],0)/(j%3===2?1:scores.length)).toFixed(2)))
 }
}
// Sensitivity only. Undo fitted residuals for synthetic months to avoid post-cutoff calibration.
const long=all.map(([x,y,c],j)=>[x*Math.exp(j+144<302?.005125273378069084/12:0),y*Math.exp(j+144<303?.010601474693677036/12:0),c])
for(const circular of [true,false]){
 console.log('15y long proxy, circular',circular)
 for(let k=1;k<=5;k++){
  const totals=[0,0,0,0,0,0]
  for(let i=5;i<=14;i++){
   const train=long.slice(0,i*12),test=long.slice(i*12,(i+15)*12)
   const truth=roll(Array.from({length:15},(_,j)=>annualPath(test.slice(j*12,j*12+12))))
   const r=sim(train,{...opts,years:15,mode:k===1?'year':'block',minBlock:k,maxBlock:k,circular})
   for(const [j,a] of [r.metrics[0],r.metrics[5]].entries()){
    const v=truth[j],n=a.length
    totals[3*j]+=Math.abs(q(a,50)*100-v)/10
    totals[3*j+1]+=a.reduce((s,u,i)=>s+Math.abs(100*u-v)-(2*i-n+1)*100*u/n,0)/n/10
    totals[3*j+2]+=Number(v>=q(a,5)*100&&v<=q(a,95)*100)
   }
  }
  console.log(k,totals.map(v=>+v.toFixed(2)))
 }
}
for(const h of [3,5,15]){
 const data=h===15?long:observed.slice(0,168)
 for(const mode of ['month','rolling','year','block2','block3','block4','block5']){
  const k=Number(mode.at(-1))||1
  const scores=[]
  for(let i=5;i<=data.length/12-h;i++){
   const sample=data.slice(12*i,12*(i+h))
   const truth=roll(Array.from({length:h},(_,j)=>annualPath(sample.slice(j*12,j*12+12))))
   const r=sim(data.slice(0,i*12),{...opts,years:h,mode:k===1?mode:'block',minBlock:k,maxBlock:k})
   scores.push([r.metrics[0],r.metrics[5]].map((a,j)=>a.reduce((s,u,l)=>s+Math.abs(100*u-truth[j])-(2*l-a.length+1)*100*u/a.length,0)/a.length))
  }
  const avg=arr=>[0,1].map(j=>+(arr.reduce((s,v)=>s+v[j],0)/arr.length).toFixed(2))
  console.log(h,mode,avg(scores),h===15?avg(scores.slice(5)):'')
 }
}
