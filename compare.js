const rows=require('./months.json'),simulate=require('./engine')
const weights=[.45,.25,.10,.05,.05,.05,.025,.025]
// Shared report: first-year percentiles 5, 10, 15, 25. 20 repeats 15.
const tests=[[2022,-.7240,22653.61,21280.11],[2018,-.2538,55748.41,54703.48],[2015,.0796,80773.62,80188.63],[2025,.3445,100615.40,97992.07]]
for(const [year,ret,nom,real] of tests){
 const start=(year-2012)*12,block=rows.slice(start,start+12)
 const r=simulate(block,{weights,years:1,count:1})
 let price=1
 const values=[0,0,0]
 r.history.monthly.forEach((v,m)=>{
  const prev=price;price*=block[m][8]
  ;[1,prev,price].forEach((mult,k)=>values[k]=values[k]*(1+v)+400*mult)
 })
 console.log(year,'inflation',price-1,nom/real-1,'implied returns',values.map(v=>((nom-v)/70000-1)*100),'original',ret*100,'error',r.metrics[2][0]-nom)
}
const assert=require('node:assert/strict')
for(const [year,ret,nom,real] of tests){
 const start=(year-2012)*12,block=rows.slice(start,start+12)
 const r=simulate(block,{weights,years:1,count:1})
 const flows=r.metrics[2][0]-70000*(1+r.history.cagr)
 assert.ok(Math.abs((nom-flows)/70000-1-ret)<.00005)
 assert.ok(Math.abs(nom/real-r.metrics[2][0]/r.metrics[3][0])<.000001)
}
