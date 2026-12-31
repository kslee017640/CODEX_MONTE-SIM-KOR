if(typeof module!=='undefined')var account=require('./ledger')
// Each period applies market returns, then cash flows and calendar rebalancing.
function backtest(data, start, end, weights, initial, payment=0, rebalance=12, adjust=false, rf=0,cost=null){
 const symbols=Object.keys(weights).filter(s=>weights[s]>0)
 const target=symbols.map(s=>weights[s])
 const sum=a=>a.reduce((s,x)=>s+x,0)
 if(Math.abs(sum(target)-1)>1e-8||Object.values(weights).some(w=>!Number.isFinite(w)||w<0))throw Error('각 포트폴리오의 비중 합계를 100%로 맞춰 주세요.')
 if(!(initial>0&&Number.isFinite(initial)&&Number.isFinite(payment)&&end>=start&&start>=0))throw Error('투자금과 날짜를 확인하세요.')
 let assets=target.map(x=>x*initial),balance=initial,unit=1,peak=1,price=1
 const book=cost?account(cost,target,initial):null
 const history=[],years=[],returns=[],drawdowns=[]
 let episode
 for(let t=start;t<=end;t++){
  const y=1985+Math.floor(t/12),m=t%12+1
  if(!years.length||m===1)years.push({year:y,factor:1,months:0})
  const annual=years.at(-1)
  if(!book)for(let j=0;j<assets.length;j++){
   const g=data[symbols[j]][t]
   if(!(g>0&&Number.isFinite(g)))throw Error('선택 종목의 월별 자료가 부족합니다.')
   assets[j]*=g
  }
  price*=data.CPI[t]
  let cash=payment*(adjust?price:1)
  const market=sum(assets),before=balance
  if(book){
   const row=symbols.map(s=>data[s][t])
   if(!row.every(v=>Number.isFinite(v)&&v>0))throw Error('종목 자료 부족')
   cash=book.step(row,1,cost.history[t+1],cash,0,rebalance&&m%rebalance===0,m===12,t===end,t)
   balance=book.value
  }else balance=market+cash
  const factor=(balance-cash)/before
  returns.push(factor-1)
  unit*=factor
  if(balance<=0)throw Error(y+'년 '+m+'월에 잔액이 고갈됩니다. 인출액을 낮춰 주세요.')
  if(!book)assets=rebalance&&m%rebalance===0?target.map(w=>w*balance):assets.map(v=>v/market*balance)
  peak=Math.max(unit,peak)
  const dd=unit/peak-1
  if(dd<0){
   if(!episode){episode={start:t,dd:0};drawdowns.push(episode)}
   if(dd<episode.dd)Object.assign(episode,{dd,trough:t})
  }else if(episode){episode.recovered=t;episode=null}
  annual.factor*=factor
  annual.months++
  annual.balance=balance
  history.push({t,balance,price,dd,unit,r:factor-1,cash})
 }
 const n=returns.length,mean=sum(returns)/n
 const vol=n>1?Math.sqrt(12*sum(returns.map(r=>(r-mean)**2))/(n-1)):0
 const hurdle=(1+rf)**(1/12)-1,excess=(mean-hurdle)*12
 const down=Math.sqrt(12*sum(returns.map(r=>Math.min(0,r-hurdle)**2))/n)
 return {expenses:book?.report(),history,years,returns,drawdowns:drawdowns.sort((a,b)=>a.dd-b.dd),balance,real:balance/price,cagr:unit**(12/n)-1,vol,mdd:drawdowns[0]?.dd||0,sharpe:vol?excess/vol:null,sortino:down?excess/down:null}
}
if(typeof module!=='undefined')module.exports=backtest
