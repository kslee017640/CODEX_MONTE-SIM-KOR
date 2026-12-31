// Dollar holdings, moving-average KRW cost basis. Each account is independent.
function account(c,w,initial){
 const n=w.length,a=new Float64Array(n),basis=new Float64Array(n)
 const fee=c.fee+c.spread
 let fx=c.fx,realized=0,fees=0,divTax=0,gainTax=0,exchange=0,value=0
 function buy(i,amount,rate){
  const net=amount/(1+rate)
  fees+=amount-net
  a[i]+=net
  basis[i]+=amount*fx
  value+=net
 }
 function sell(i,gross,rate){
  if(gross<=0)return
  const cost=basis[i]*(gross/a[i])
  if(c.taxable[i])realized+=gross*(1-rate)*fx-cost
  fees+=gross*rate
  basis[i]-=cost
  a[i]-=gross
  value-=gross
 }
 function liquidate(part){
  for(let i=0;i<n;i++)sell(i,a[i]*part,fee)
  if(part>=1)value=0
 }
 function deposit(amount){
  exchange+=amount*c.exchange
  for(let i=0;i<n;i++)buy(i,w[i]*amount*(1-c.exchange),fee)
 }
 deposit(initial)
 function step(row,drag,rate,cash,percent,reb,settle,last,month){
  fx=rate
  value=0
  for(let i=0;i<n;i++){
   // Total return already includes gross dividends. Deduct withholding only.
   const gross=a[i]*row[i]*drag
   const portion=c.dividends?.[i]?.[month]
   const div=portion==null?Math.min(gross,a[i]*c.yields[i]/12):gross*portion
   divTax+=div*c.div
   basis[i]+=div*(1-c.div)*fx
   a[i]=gross-div*c.div
   value+=a[i]
  }
  if(percent)cash=-value*percent
  if(cash<0&&value>0){
   const net=value*(1-fee)*(1-c.exchange)
   const fraction=Math.min(1,-cash/net)
   cash=-net*fraction
   exchange+=value*fraction*(1-fee)*c.exchange
   liquidate(fraction)
  }else if(cash>0)deposit(cash)
  if(reb&&value>0&&!(last&&c.exit)){
   const r=fee+c.reb
   // Solve for the net value after fees on both legs.
   let target=value
   for(let k=0;k<8;k++){
    let volume=0
    for(let i=0;i<n;i++)volume+=Math.abs(a[i]-w[i]*target)
    target=value-r*volume
   }
   for(let i=0;i<n;i++)sell(i,a[i]-w[i]*target,r)
   for(let i=0;i<n;i++)if(a[i]<w[i]*target)buy(i,(w[i]*target-a[i])*(1+r),r)
  }
  if(last&&c.exit){
   const net=value*(1-fee)
   liquidate(1)
   exchange+=net*c.exchange
   value=net*(1-c.exchange)
  }
  if(settle||last||value===0){
   // Solve sale proceeds = tax on YTD gains plus the additional sale itself.
   let tax=Math.max(0,realized-c.free)*c.gain/fx
   if(tax>0&&value>0&&!(last&&c.exit)){
    let embedded=0
    for(let i=0;i<n;i++)if(c.taxable[i])embedded+=a[i]*(1-fee)-basis[i]/fx
    const fraction=Math.min(1,tax/Math.max(Number.EPSILON,value*(1-fee)-c.gain*embedded))
    const proceeds=value*fraction*(1-fee)
    liquidate(fraction)
    tax=Math.max(0,realized-c.free)*c.gain/fx
    if(tax>proceeds&&cash<0)cash=Math.min(0,cash+tax-proceeds)
   }else if(tax>0){
    if(tax>value&&cash<0)cash=Math.min(0,cash+tax-value)
    value=Math.max(0,value-tax)
   }
   gainTax+=tax
   realized=0
  }
  return cash
 }
 return {step,get value(){return value},report:()=>[fees,exchange,divTax,gainTax,value*fx]}
}
if(typeof module!=='undefined')module.exports=account
