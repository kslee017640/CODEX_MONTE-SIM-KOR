const sim=require('./engine'),rows=require('./months.json').slice(0,168),weights=[.45,.25,.1,.05,.05,.05,.025,.025]
const out=[]
function add(name,ref,fn){out.push({name,ref,fn,values:[]})}
const labels=['명목 수익률','실질 수익률','명목 잔액 $','실질 잔액 $','최대 낙폭','입출금 제외 낙폭','연평균','변동성','샤프','소르티노','안전 인출률','영구 인출률']
;[[17.52,13.97,1357264,878140,-92.38,-93.32,45.74,42.29,.54,.87,5.97,12.38],[26,22.40,3402931,2209310,-88.10,-89.96,53.62,44.04,.68,1.12,10.13,18.34]].forEach((a,j)=>a.forEach((v,i)=>add(labels[i]+' '+(j+1)*5+'백분위',v,r=>sim.percentile(r.metrics[i],5*(j+1))*([2,3,8,9].includes(i)?1:100))))
const periods=[1,3,5,10]
;[[-72.40,-20,-7.06,10.07],[-25.38,-6.88,6.01,19.66],[7.96,3.81,15.83,26.55],[7.96,17.17,24.02,32.52],[34.45,26.05,30.57,37.92],[49.91,66.46,61.81,59.84]].forEach((a,i)=>a.forEach((v,j)=>add(periods[j]+'년 수익률 '+[5,10,15,20,25,50][i]+'백분위',v,r=>100*sim.percentile(r.series[periods[j]][2],[5,10,15,20,25,50][i]))))
const prob=(a,t)=>sim.probability(a,t)*100
;[[86.59,87.96,92.88,97.78],[86.59,86.14,91.80,97.32],[86.59,84.29,90.56,96.74],[86.59,83.26,89.55,95.89],[79.43,82.86,88.14,95.02],[79.43,82.20,86.84,93.87]].forEach((a,i)=>a.forEach((v,j)=>add(periods[j]+'년 '+i*2.5+'% 이상 확률',v,r=>prob(r.series[periods[j]][2],i/40))))
;[[58.78,.81,52.32,.18],[53.23,.78,51.25,.18],[53.09,.76,50.43,.17],[52.6,.74,50.30,.16],[51.25,.69,50.1,.15],[51.01,.66,45.19,.14],[46.78,.64,44.78,.11],[39.82,.63,37.41,.11],[39.48,.62,33.95,.1],[38.90,.6,33.4,.1],[34.85,.59,33,.09],[34.62,.56,25.74,.09],[28.28,.53,25.33,.06],[27.32,.5,24.72,.05],[27.17,.46,24.18,.04],[18.94,.46,16.23,.04]].forEach((a,i)=>a.forEach((v,j)=>add((i+1)*2.5+'% 손실 '+['제외 기간중','제외 만기','포함 기간중','포함 만기'][j],v,r=>prob(r.metrics[12+j],(i+1)/40))))
const link=require('./reference.json')[1][0][2]
for(const [row,idx] of [0,1,2,3,6,7,8,9,4,5,10,11].entries()){
 const ref=Number(link[row][6].replace(/[$%,]/g,''))
 add(labels[idx]+' 50백분위',ref,r=>sim.percentile(r.metrics[idx],50)*([2,3,8,9].includes(idx)?1:100))
}
for(let i=0;i<100;i++){
 const r=sim(rows,{weights})
 for(const o of out)o.values.push(o.fn(r))
}
console.log('자료,지표,원본,앱 100회 중앙값,앱 5백분위,앱 95백분위')
out.forEach(({name,ref,values},i)=>{
 values.sort((a,b)=>a-b)
 function q(p){
  const x=p*99,k=Math.floor(x)
  return (values[k]+(x-k)*(values[k+1]-values[k])).toFixed(2)
 }
 console.log([i<136?'캡처':'공유 링크',name,ref,q(.5),q(.05),q(.95)].join(','))
})
