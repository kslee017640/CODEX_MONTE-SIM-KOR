;(()=>{
let data=__BTDATA__
data.CPI.push(...rows.map(r=>r[8]))
names.forEach((n,i)=>{if(!data[n])data[n]=Array(324).fill(null).concat(i<8?rows.map(r=>r[i]):extra[n])})
const [early,synthetic]=__HISTORY__
for(const [t,[offset,values]] of Object.entries(early))data[t].splice(offset,values.length,...values)
const actual=data, extended={...actual}
for(const [t,[offset,values]] of Object.entries(synthetic)){
 extended[t]=actual[t].slice()
 extended[t].splice(offset,values.length,...values)
}
mcArchive={actual,extended}
const tickers=Object.keys(data).filter(n=>n!=='CPI')
const date=t=>Math.floor(t/12)+1985+'-'+String(t%12+1).padStart(2,'0')
const idx=s=>(Number(s.slice(0,4))-1985)*12+Number(s.slice(5))-1
const latest=data.CPI.length-1
const headingHelp={'자산 간 상관관계':'자산 간 상관관계','보유 기간별 연복리 수익률':'보유 기간별 연복리 수익률'}
const heading=(ko,en)=>'<h3>'+ko+(headingHelp[ko]?question(headingHelp[ko]):ko.endsWith('주요 낙폭')?question('현재 낙폭과 최대 낙폭'):'')+'<span class="english-title" lang="en">'+en+'</span></h3>'
const tab=(ko,en,cols,body)=>heading(ko,en)+table('',cols,body).replace('<h3></h3>','')
const opts=tickers.map(t=>'<option>'+t+'</option>').join('')
const linkWeights={QQQ:40,VGTSX:20,VGSIX:10,VBMFX:30}
const palette=[0,1,2,3].map(seriesColor)
const form=$('btForm')
$('btBench').innerHTML=opts
$('btStart').max=$('btEnd').max=date(latest)
function loadDefaults(){
 const allocations=defaultMix
 $('btBody').replaceChildren()
 $('btN').value=3
 for(const [ticker,weights] of Object.entries(allocations))add(ticker,...weights)
 sync()
}
function add(ticker,weight=0,second=0,third=0){
 const allocation=[weight,second,third]
 const tr=$('btBody').insertRow()
 const list=tr.insertCell()
 list.innerHTML='<select aria-label="종목">'+opts+'</select>'
 list.firstChild.value=ticker
 for(let j=1;j<=3;j++){
  tr.insertCell().innerHTML='<input type=number min=0 max=100 step=any aria-label="포트폴리오 '+j+' 비중" value="'+allocation[j-1]+'">'
 }
 const del=document.createElement('button')
 del.type='button';del.textContent='×';del.setAttribute('aria-label','종목 삭제')
 del.onclick=()=>{tr.remove();sync()}
 tr.insertCell().append(del)
}
function read(){
 const portfolios=Array.from({length:num('btN')},()=>({}))
 for(const row of $('btBody').rows){
  const ticker=row.querySelector('select').value
  portfolios.forEach((p,i)=>{
   const w=Number(row.cells[i+1].firstChild.value)/100
   if(w)p[ticker]=(p[ticker]||0)+w
  })
 }
 const symbols=[...new Set([...portfolios.flatMap(Object.keys),$('btBench').value])]
 const period=$('btPeriod').value
 const months=Number(period)*12
 const from=months?Math.max(0,latest-months+1):period==='link'?384:period==='all'?0:idx($('btStart').value)
 const end=months?latest:period==='link'?502:period==='all'?latest:idx($('btEnd').value)
 data=num('btEstimate')?extended:actual
 const first=t=>data[t].findIndex(x=>x>0)
 const real=t=>actual[t].findIndex(x=>x>0)
 const common=Math.max(...symbols.map(first))
 const start=Math.max(from,common)
 const limiting=symbols.filter(t=>first(t)===common).join(', ')
 const simulated=symbols.filter(t=>start<real(t)&&start<=end)
 const until=Math.min(end+1,Math.max(start,...simulated.map(real)))
 const note=simulated.length?'추정 포함 · '+simulated.map(t=>t+' '+date(start)+' ~ '+date(Math.min(end,real(t)-1))).join(' / '):'실제 자료만 사용'
 const span=start<=end?date(start)+' ~ '+date(end)+' · '+(end-start+1)+'개월':'공통 기간이 없습니다'
 const reason='공통 시작 '+date(common)+' · '+limiting
 return {portfolios,symbols,start,end,from,common,span,reason,note,until,first,real}
}
function sync(){
 $('btOut').hidden=true
 $('btError').textContent=''
 const n=num('btN')
 $('btHead').innerHTML='<tr><th>종목</th>'+Array.from({length:n},(_,i)=>'<th>배분 '+(i+1)+' <span class=unit>(%)</span></th>').join('')+'<th>삭제</th></tr>'
 for(const row of $('btBody').rows)for(let j=1;j<=3;j++){
  row.cells[j].hidden=j>n
  row.cells[j].firstChild.disabled=j>n
 }
 for(const key of ['btStart','btEnd'])$(key).parentElement.hidden=$(key).disabled=$('btPeriod').value!=='custom'
 const {start,end,from,portfolios,common,span,reason,note,symbols,first,real}=read()
 for(const o of $('btPeriod').options){
  const n=Number(o.value)
  if(n)o.textContent='최근 '+n+'년'+(latest+1-12*n<common?' · 제한 '+date(common)+'부터':'')
 }
 $('btSources').textContent=symbols.map(t=>t+' '+date(real(t))+(first(t)<real(t)?' (추정 '+date(first(t))+'부터)':'')).join(' · ')
 $('btCoverage').textContent=(start>from&&$('btPeriod').value!=='all'?'기간 단축 · ':'')+reason+' / '+note
 $('btSum').innerHTML=allocationTotals(portfolios.map(p=>Object.values(p).reduce((a,b)=>a+b,0)))
 $('btHint').textContent='적용 기간 '+span+' · '+reason+' / '+note
}
function load(w){
 $('btBody').replaceChildren()
 for(const [t,v] of Object.entries(w))if(v>0||names.slice(0,8).includes(t))add(t,Number(v.toFixed(6)))
 $('btN').value=1
 sync()
}
function reset(){
 form.reset()
 if($('btCost')){$('btCost').value='0';$('btCost').onchange()}
 $('btPeriod').value='link'
 resetCurrency('bt')
 $('btCapital').value=10000
 $('btCash').value=0
 $('btBench').value='VFINX'
 $('btEnd').value=date(latest)
 load(linkWeights)
}
$('btAdd').onclick=()=>{add(tickers.find(t=>![...$('btBody').querySelectorAll('select')].some(el=>el.value===t))||'QQQ');sync()}
function loadMonte(){
 setAliases('bt',aliases('mc'))
 const sets=groups()
 $('btBody').replaceChildren()
 names.forEach((t,i)=>{
  const values=sets.map(w=>Number((w[i]*100).toFixed(6)))
  if(i<8||values.some(v=>v>0))add(t,...values)
 })
 $('btN').value=sets.length
 sync()
}
$('btCopy').onclick=loadMonte
allocationLibrary(document.querySelector('#btForm .allocations'),tickers,()=>read().portfolios,sets=>{
 $('btN').value=sets.length
 $('btBody').replaceChildren()
 for(const t of new Set(sets.flatMap(Object.keys)))add(t,...sets.map(p=>Number(((p[t]||0)*100).toFixed(10))))
 sync()
})
$('btReset').onclick=reset
form.oninput=sync
const sum=a=>a.reduce((s,x)=>s+x,0)
function corr(a,b){
 const x=sum(a)/a.length,y=sum(b)/b.length
 const norm=Math.sqrt(sum(a.map(v=>(v-x)**2))*sum(b.map(v=>(v-y)**2)))
 return norm? (sum(a.map((v,i)=>(v-x)*(b[i]-y)))/norm).toFixed(2):'—'
}
function draw(results,labels,initial,start,end,until,note){
 const root=$('btGraph')
 const mdd=results.map(r=>{
  let worst=0
  return r.history.map(h=>worst=Math.min(worst,h.dd))
 })
 root.innerHTML=heading('포트폴리오 성장','Portfolio Growth')+'<div class=row><span class=checkPair><label><input id=btReal type=checkbox checked> <span>물가 반영</span></label>'+question('그래프의 물가 반영')+'</span><span class=checkPair><label><input id=btLog type=checkbox checked> <span>로그 눈금</span></label>'+question('로그 눈금')+'</span><span class=checkPair><label><input id=btDD type=checkbox> <span>낙폭 보기</span></label>'+question('현재 낙폭과 최대 낙폭')+'</span></div><div id=btLines></div><input aria-label="조회 월" id=btCursor type=range min=0 max="'+(end-start)+'" value="'+(end-start)+'"><div id=btValue></div><small>최대 낙폭(MDD)은 시작부터 선택한 월까지 월말 기준으로 고점에서 가장 크게 하락한 비율입니다. 입출금과 물가 조정은 제외합니다.</small>'
 if(until>start)$('btLines').insertAdjacentHTML('beforebegin','<p class="btNote">음영 구간은 상장 전 '+note+'</p>')
 function plot(){
  const dd=$('btDD').checked,real=$('btReal').checked,log=!dd&&$('btLog').checked
  $('btReal').disabled=$('btLog').disabled=dd
  const series=results.map(r=>[dd?0:initial,...r.history.map(h=>dd?h.dd:h.balance/(real?h.price:1))])
  const f=v=>log?Math.log(v):v
  const lo=f(Math.min(...series.flat())),hi=f(Math.max(...series.flat()))
  const W=Math.max(180,$('btLines').clientWidth),L=W<500?69:97,N=end-start+1
  const x=i=>L+(W-L-12)*i/N,y=v=>269-246*(f(v)-lo)/(hi-lo||1)
  let svg='<svg role="img" aria-label="월별 성과 비교">'
  if(until>start)svg+='<rect x="'+L+'" y="23" width="'+(x(until-start)-L)+'" height="246" fill="var(--sea)" opacity=".16"/>'
  for(let j=0;j<=(hi===lo?0:5);j++){
   const z=lo+(hi-lo)*j/5,v=log?Math.exp(z):z,Y=y(v)
   svg+='<path stroke="var(--grid)" d="M'+L+' '+Y+'H'+(W-12)+'"/><text text-anchor="end" x="'+(L-7)+'" y="'+(Y+4)+'">'+(dd?(v*100).toFixed(1)+'%':'$'+v.toLocaleString('ko-KR',{notation:'compact',maximumSignificantDigits:3}))+'</text>'
  }
  const steps=Math.min(N,W<500?2:5)
  for(let j=0;j<=steps;j++){
   const i=Math.round(N*j/steps)
   svg+='<text x="'+x(i)+'" y="298" text-anchor="'+(j===steps?'end':j?'middle':'start')+'">'+(i?date(start+i-1):'시작')+'</text>'
  }
  series.forEach((a,k)=>svg+='<polyline fill="none" stroke="'+palette[k]+'" stroke-width="2" points="'+a.map((v,i)=>x(i)+','+y(v)).join(' ')+'"/>')
  $('btLines').innerHTML=svg+'<path id=btMark stroke="var(--axis)" stroke-dasharray="3 4"/></svg>'
  function show(){
   const i=num('btCursor')
   $('btMark').setAttribute('d','M'+x(i+1)+' 16V270')
   $('btValue').innerHTML='<b>'+date(start+i)+(start+i<until?' · 추정 포함':'')+'</b><div class=btSummary>'+series.map((a,k)=>'<div><i class=btColor style="background:'+palette[k]+'"></i>'+labels[k]+'<strong>'+(dd?pct(a[i+1]):results[k].expenses?dollar(a[i+1])+'<span class="krw">당시 환율 · '+won(a[i+1],wonRates[start+i+1])+'</span>':usd(a[i+1]))+'</strong><div class=btMdd>최대 낙폭 (MDD)'+question('현재 낙폭과 최대 낙폭')+'<b>'+pct(mdd[k][i])+'</b></div></div>').join('')+'</div>'
  }
  $('btCursor').oninput=show
  show()
  probeGraph($('btLines'),$('btCursor'),x,y,series,j=>[date(start+j-1),...series.map((l,k)=>labels[k]+'  '+(dd?pct(l[j]):dollar(l[j])))].join('\n'))
 }
 for(const id of ['btDD','btLog','btReal'])$(id).onchange=plot
 plot()
 chartRedraw.bt=plot
}
function run(scroll){
 sync()
 const {portfolios,start,end,symbols,span,reason,note,until,common,real}=read()
 const initial=cashValue('btCapital'),bench=$('btBench').value
 try{
  if(!(start<=end&&end<=latest))throw Error('분석 기간을 확인해 주세요.')
  palette[portfolios.length]=seriesColor(3)
  for(let j=0;j<portfolios.length;j++)palette[j]=seriesColor(j)
  const labels=portfolios.map((_,i)=>'포트폴리오 '+(i+1)).concat(bench)
  const unique=new Map()
  function evaluate(p,from){
   const key=from+':'+JSON.stringify(Object.entries(p).filter(([,v])=>v>0).sort(([a],[b])=>a.localeCompare(b)))
   if(!unique.has(key))unique.set(key,backtest(data,from,end,p,initial,cashValue('btCash'),num('btReb'),!!num('btAdjust'),num('btRf')/100,costConfig('bt',Object.keys(p).filter(t=>p[t]>0),wonRates[from])))
   return unique.get(key)
  }
  const results=[...portfolios,{[bench]:1}].map(p=>evaluate(p,start))
  const ref=results.at(-1)
  const summary=[['최종 잔액 (명목)',r=>usd(r.balance)],['최종 잔액 (실질)',r=>usd(r.real)],['연복리 수익률',r=>pct(r.cagr)],['연환산 변동성',r=>r.returns.length>1?pct(r.vol):'—'],['최대 낙폭 (입출금 제외)',r=>pct(r.mdd)],['샤프 지수',r=>r.sharpe?.toFixed(2)??'—'],['소르티노 지수',r=>r.sortino?.toFixed(2)??'—'],['벤치마크 상관계수',r=>corr(r.returns,ref.returns)]]
  $('btOverview').innerHTML=heading('백테스트 결과','Portfolio Analysis Results')+'<p>'+span+(ref.expenses?' · 비용·세금 적용':' · 세전 총수익')+'<br>'+reason+'<br>'+note+'</p>'+tab('성과 요약','Performance Summary',['지표',...labels],summary.map(([k,fn])=>[k,...results.map(fn)]))
  const annual=results[0].years.map((y,i)=>[y.year+'년'+(y.months===12?'':' ('+y.months+'개월)'),...results.flatMap(r=>[pct(r.years[i].factor-1),usd(r.years[i].balance)])]).reverse()
  const monthly=results[0].history.map((h,i)=>[date(h.t),...results.flatMap(r=>[pct(r.history[i].r),usd(r.history[i].balance)]),...symbols.filter(t=>t!==bench).map(t=>pct(data[t][h.t]-1))]).reverse()
  const cols=['기간',...labels.flatMap(n=>[n+' 수익률',n+' 잔액'])]
  const roll=[1,3,5,7,10,15,20].filter(n=>12*n<=end-start+1).map(n=>[n+'년',...results.map(r=>{
   const a=r.history.slice(n*12-1).map((h,i)=>(h.unit/(i?r.history[i-1].unit:1))**(1/n)-1)
   return [sum(a)/a.length,Math.min(...a),Math.max(...a)].map(pct).join(' / ')
  })])
  const ret=symbols.map(t=>data[t].slice(start,end+1).map(v=>v-1))
  const match=!ref.expenses&&start===384&&end===502&&num('btReb')===12&&initial===10000&&!cashValue('btCash')&&Object.keys(linkWeights).every(t=>Math.abs((portfolios[0][t]||0)-linkWeights[t]/100)<1e-9)
  if(match&&bench==='VFINX'){
   $('btOverview').innerHTML+=tab('공유 원본과 비교 · 최종 잔액','Original Report Comparison',['구분','원본','앱 계산'],[['포트폴리오 1',usd(28388),usd(results[0].balance)],['VFINX',usd(38043),usd(ref.balance)]])+'<p>시세 출처와 수익률 정밀도에 따라 결과가 다를 수 있습니다. 원본 금액은 공유 링크 조회 당시 수치입니다.</p>'
  }
  const income=[[2017,2.29,229],[2018,2.10,252],[2019,2.38,275],[2020,1.86,270],[2021,1.77,318],[2022,1.61,336],[2023,2.44,392],[2024,2.39,491],[2025,2.48,570],[2026,1.67,451]]
  $('btReport').innerHTML=tab('연도별 수익률','Annual Returns',cols,annual)+
   (match?tab('공유 원본의 분배금 · 포트폴리오 1','Portfolio Income · Original Report',['연도','분배율','분배금'],income.map(([y,p,v])=>[y,p.toFixed(2)+'%',usd(v)]))+'<p>원본 표의 참고 수치입니다. 2026년은 11월까지입니다. 분배금은 총수익에 이미 포함됩니다.</p>':'')+
   '<details><summary>월별 수익률 · Monthly Returns</summary>'+tab('월별 성과','Monthly Performance',[...cols,...symbols.filter(t=>t!==bench)],monthly)+'</details>'+
   (roll.length?tab('보유 기간별 연복리 수익률','Rolling Returns',['평균 / 최저 / 최고',...labels],roll):'')+
   results.map((r,i)=>tab(labels[i]+' 주요 낙폭','Drawdowns',['하락 시작','저점','회복','낙폭'],r.drawdowns.slice(0,10).map(d=>[date(d.start),date(d.trough),d.recovered?date(d.recovered):'미회복',pct(d.dd)]))).join('')+
   tab('자산 간 상관관계','Asset Correlations',['종목',...symbols],ret.map((a,i)=>[symbols[i],...ret.map(b=>corr(a,b))]))
  const box=$('btOverview')
  const full=fold('상세 성과 및 벤치마크 비교',[...box.children].slice(2))
  full.insertAdjacentHTML('beforebegin','<div id="btDash"></div>')
  dashboard($('btDash'),results.slice(0,-1).map((r,i)=>{
   const principal=initial+sum(r.history.map(h=>Math.max(0,h.cash)))
   const profit=r.balance+sum(r.history.map(h=>Math.max(0,-h.cash)))-principal
   const d=r.drawdowns[0],weights=portfolios[i]
   let streak=0,longest=0
   for(const h of r.history){streak=h.dd<0?streak+1:0;longest=Math.max(longest,streak)}
   return {longest,balance:r.real,growth:r.cagr,mdd:r.mdd,vol:r.vol,sharpe:r.sharpe,sortino:r.sortino,
    calmar:r.mdd<0?r.cagr/-r.mdd:NaN,exposure:exposure(Object.keys(weights),Object.values(weights)),
    principal,profit,recovery:d?d.recovered-d.trough:0}
  }))
  if(ref.expenses)full.insertAdjacentHTML('beforebegin',costReport(results,false,bench,start,end))
  const estimated=[]
  const comparison=portfolios.map(p=>{
   const periods={}
   for(const y of [5,10,15,20]){
    const from=end-12*y+1
    if(from<common||from<0){periods[y]={error:'자료 부족'};continue}
    if(symbols.some(t=>from<real(t))&&!estimated.includes(y))estimated.push(y)
    try{
     const r=evaluate(p,from),d=r.drawdowns[0]
     periods[y]={balance:r.real,cagr:r.cagr,dd:r.mdd,recovery:!d?0:d.recovered==null?null:d.recovered-d.trough}
    }catch(err){
     if(!err.message.includes('고갈'))throw err
     periods[y]={error:'잔액 고갈'}
    }
   }
   return {periods}
  })
  periodComparison($('btDash'),comparison,false,date(end)+' 종료 · 기간마다 같은 초기 투자금으로 시작합니다. 실질 잔액은 각 시작월의 구매력 기준입니다.'+(estimated.length?' 추정 포함 · '+estimated.join('년, ')+'년':''),(end-start+1)/12)
  $('btOut').hidden=false
  draw(results,labels,initial,start,end,until,note)
  if(scroll)$('btOut').scrollIntoView()
 }catch(e){$('btError').textContent=e.message}
}
form.onsubmit=async e=>{
 e.preventDefault()
 if(!busyCard.hidden)return
 form.inert=true
 showBusy('백테스트 계산 중','과거 수익률과 포트폴리오를 비교합니다.')
 try{await paintBusy();run(true)}
 finally{form.inert=false;busyCard.hidden=true}
}
$('btBench').value='QQQ'
$('btEnd').value=date(latest)
let taps=[]
$('btPreset').onclick=e=>{
 e.preventDefault()
 const now=performance.now()
 taps=taps.filter(t=>now-t<=1500)
 taps.push(now)
 if(taps.length<3)return
 taps=[]
 resetCurrency('bt')
 $('btCapital').value=quickCapital
 $('btCash').value=400
 $('btAdjust').value=0
 $('btReb').value=3
 $('btBench').value='QQQ'
 $('btRf').value=0
 sync()
}
let first=true
const subtitle=document.querySelector('.hero p'),oldSub=subtitle.textContent
const originalLink=document.querySelector('header a'),mcLink=originalLink.href
function openBT(open){
 $('bt').hidden=!open
 $('btTab').classList.toggle('active',open)
 subtitle.textContent=open?'월별 과거 실적 · 분배금 재투자 · '+date(latest)+'까지':oldSub
 originalLink.href=open?document.querySelector('#bt a:last-child').href:mcLink
 if(open){
  if(first){loadDefaults();run(false);first=false}
  else chartRedraw.bt?.()
 }
}
$('btTab').onclick=()=>{showMode(3);openBT(true)}
for(const id of ['calc','photo','linkData','marketTab'])$(id).addEventListener('click',()=>{openBT(false);if(id==='calc')chartRedraw.mc?.()})
window.addEventListener('hashchange',()=>$(location.hash==='#backtest'?'btTab':'calc').click())
if(location.hash==='#backtest')$('btTab').click()
})()
