// Shared presentation for backtests and Monte Carlo. Values are unrounded until display.
function allocationTotals(values){
 return values.map((n,i)=>'<b class="'+(Math.abs(n-1)<1e-8?'':'invalid')+'">P'+(i+1)+' · '+Number((n*100).toFixed(2))+'%</b>').join('')
}
function seriesColor(i){return 'var(--p'+i+')'}
function compactAmount(v,wonMode){
 if(wonMode)return axisWon(v).replace(/원$/,'')
 const n=Math.min(4,Math.floor(Math.log10(Math.max(1,v))/3))
 return Number((v/1000**n).toPrecision(3))+['','K','M','B','T'][n]
}
function dashboard(root,items,mc=false){
 let local=true,real=true,log=true,q=1,year=mc?items[0].paths.length-1:0
 const n=items.length
 root.innerHTML='<div class="segments"><button data-fx="1">원화</button><button data-fx="0">달러</button></div><div class="quickGrid"></div><p class="explain"></p><div class="curves"></div>'
 const matrix=root.querySelector('.quickGrid'),chart=root.querySelector('.curves')
 matrix.style.setProperty('--cols',n)
 root.querySelector('.explain').textContent=(mc?'각 지표는 50백분위입니다. ':'')+'잔액은 물가 반영, 수익률은 명목 기준입니다. MDD는 입출금을 제외한 월말 최대 낙폭입니다.'
 const tags=aliases(mc?'mc':'bt').slice(0,n)
 if(tags.some((t,i)=>t!=='P'+(i+1))){
  const legend=document.createElement('div')
  legend.className='aliasKey'
  legend.textContent=tags.map((t,i)=>t==='P'+(i+1)?t:'P'+(i+1)+' '+t).join(' · ')
  root.prepend(legend)
 }
 const updateAnalysis=analysisPanel(root,items,mc)
 function draw(){
  root.querySelectorAll('[data-fx]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.fx)===+local))
  const cell=(key,label,fmt,dir=1)=>{
   const raw=items.map(a=>a[key]),valid=raw.filter(Number.isFinite)
   const best=dir===1?Math.max(...valid):Math.min(...valid)
   const topic={balance:'비교 잔액',growth:'연복리 수익률',mdd:'현재 낙폭과 최대 낙폭',vol:'연환산 변동성',sharpe:'샤프 지수'}[key]
   return '<span>'+label+question(topic)+'</span>'+raw.map(v=>'<b class="'+(v<0?'negative ':'')+(v===best&&valid.length>1&&valid.some(x=>x!==best)?'winner':'')+'">'+(Number.isFinite(v)?fmt(v):'—')+'</b>').join('')
  }
  const pc=x=>(x*100).toFixed(1)+'%'
  matrix.innerHTML='<span>지표</span>'+items.map((a,i)=>'<strong style="color:'+seriesColor(i)+'">P'+(i+1)+'</strong>').join('')+
   cell('balance',local?'잔액(원)':'잔액($)',v=>compactAmount(v,local))+
   cell('growth','연복리',pc)+cell('mdd','MDD',pc)+cell('vol','변동성',pc,-1)+cell('sharpe','샤프',v=>v.toFixed(2))
  updateAnalysis(local)
  if(mc)plot()
 }
 root.querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>{local=!!+b.dataset.fx;draw()})
 function plot(){
  const lines=items.map(a=>a.paths.map(pair=>pair[+real][q]))
  const principal=items[0].paid[+real]
  const same=items.every(a=>a.paid[+real].every((v,i)=>Math.abs(v-principal[i])<.01))
  const all=same?[...lines,principal]:lines
  const vals=all.flat(),pos=vals.filter(v=>v>0),useLog=log&&pos.length>0
  const f=v=>useLog?Math.log10(v):v,hi=f(Math.max(...vals)||1),lo=useLog?f(Math.min(...pos)):0
  const H=vals.includes(0)&&useLog?174:194
  const last=principal.length-1,x=i=>74+230*i/last,y=v=>v===0?210:16+H*(hi-f(v))/(hi-lo||1)
  let svg='<svg viewBox="0 0 320 240" role="img" aria-label="포트폴리오별 연도별 잔액" width="100%">'
  for(let i=0;i<=(hi===lo?0:4);i++){
   const t=hi-(hi-lo)*i/4,v=useLog?10**t:t,h=16+i*H/4
   svg+='<path stroke="var(--rim)" d="M74 '+h+'H304"/><text text-anchor="end" x="68" y="'+(h+4)+'">'+(local?compactAmount(v,true)+'원':'$'+compactAmount(v,false))+'</text>'
  }
  if(H===174)svg+='<text x="60" y="214">0</text>'
  for(const i of new Set([0,Math.round(last/2),last]))svg+='<text x="'+x(i)+'" y="232" text-anchor="middle">'+(i?i+'년':'시작')+'</text>'
  all.forEach((line,i)=>{
   svg+='<polyline fill="none" stroke="'+(i===n?'var(--muted)':seriesColor(i))+'" stroke-width="2.5" stroke-linejoin="round" '+(i===n?'stroke-dasharray="5 4"':'')+' points="'+line.map((v,j)=>x(j)+','+y(v)).join(' ')+'"/>'
  })
  chart.querySelector('.picture').innerHTML=svg+'<path class="cursor" stroke="var(--ink)" opacity=".5" stroke-dasharray="3 3"/></svg>'
  function cursor(){
   chart.querySelector('.cursor').setAttribute('d','M'+x(year)+' 10V210')
   chart.querySelector('output').innerHTML='<b>'+(year?year+'년 후':'시작')+' · '+(real?'실질':'명목')+' 잔액</b>'+all.map((a,i)=>'<div><b style="color:'+(i===n?'var(--muted)':seriesColor(i))+'">'+(i===n?'┄ 누적 투자금':'━ P'+(i+1))+'</b><span>'+(local?won(a[year]):dollar(a[year]))+'</span></div>').join('')
  }
  chart.querySelector('input[type=range]').oninput=e=>{year=+e.target.value;cursor()}
  cursor()
  probeGraph(chart.querySelector('.picture'),chart.querySelector('input[type=range]'),x,y,all,j=>[j?j+'년 후':'시작',...all.map((l,k)=>(k===n?'투자금':'P'+(k+1))+'  '+(local?won(l[j]):dollar(l[j])))].join('\n'))
 }
 if(mc){
  chart.innerHTML='<h3>전체 성장 비교'+question('백분위와 중앙값')+'<span class="english-title">Portfolio Growth</span></h3><div class="segments"><button>하위 10%</button><button>중앙값</button><button>상위 10%</button></div><div class="picture"></div><input type="range" aria-label="비교 시점" min="0" max="'+year+'" value="'+year+'"><output></output><div class="toggles"><label><input type="checkbox" checked> 물가 반영</label>'+question('그래프의 물가 반영')+'<label><input type="checkbox" checked> 로그 눈금</label>'+question('로그 눈금')+'</div><p class="explain">연도별 백분위를 연결한 선입니다. 시작 평가액이 다르면 투자금은 개별 그래프에서 확인하세요.</p>'
  const buttons=chart.querySelectorAll('.segments button')
  const mark=()=>buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===q))
  mark()
  buttons.forEach((b,i)=>b.onclick=()=>{q=i;mark();plot()})
  const [inflation,scale]=chart.querySelectorAll('input[type=checkbox]')
  inflation.onchange=()=>{real=inflation.checked;plot()}
  scale.onchange=()=>{log=scale.checked;plot()}
 }
 root.redraw=draw
 draw()
}

function fold(title,nodes,where=nodes[0]){
 const d=document.createElement('details')
 d.className='fold'
 d.innerHTML='<summary>'+title+'</summary>'
 where.before(d)
 d.append(...nodes)
 return d
}
function arrange(){
 allocationLibrary($('weights'),names,()=>groups().map(w=>Object.fromEntries(names.flatMap((t,i)=>w[i]?[[t,w[i]]]:[]))),sets=>{
  $('mcN').value=sets.length
  names.forEach((t,i)=>sets.forEach((p,j)=>$(weightId(i,j)).value=Number(((p[t]||0)*100).toFixed(10))))
  $('mcN').dispatchEvent(new Event('input',{bubbles:true}))
 })
 const hints={rfModel:'무위험 수익률과 초과수익률',seedInput:'난수 번호',archive:'장기 자료',btPeriod:'백테스트 분석 기간',btCash:'월말 순납입액',btEstimate:'상장 전 지수·레버리지 추정',btAdjust:'납입·인출액의 물가 반영',btReb:'리밸런싱',btBench:'벤치마크',btRf:'무위험 수익률과 초과수익률',latest:'최신 종가 반영',stress:'스트레스 테스트',drag:'연간 성장배수 차감률'}
 for(const [id,key] of Object.entries(hints)){
  const field=$(id),label=field.parentElement
  label.htmlFor=id
  const title=label.querySelector('.english-title')||field
  title.insertAdjacentHTML('beforebegin',question(key))
 }

 const tools=fold('환율 · 용어 · 원본 자료',[$('fxBox'),$('guide'),$('photo'),$('linkData')],$('tabs'))
 $('tabs').after(tools)
 for(const id of ['photo','linkData','btTab','calc'])$(id).addEventListener('click',()=>tools.open=false)
 const form=$('config'),base=form.querySelector('.inputs')
 const advanced=fold('고급 설정 <small></small>',[form.querySelector('p'),$('quoteInfo'),...Array.from(form.children).slice(Array.from(form.children).indexOf(base)+1,Array.from(form.children).indexOf($('intervals'))+1)],base.nextElementSibling)
 advanced.querySelector('.inputs').insertAdjacentHTML('beforeend','<label>최초 달성 목표 (억 원)<input id="firstTarget" type="number" step="any" min="0.0001" max="1000000" placeholder="추가 목표 · 예시 5"></label>')
 const basics=['initial','amount','rate','years','reb','flow','count','freq']
 const row=id=>$(id).parentElement
 advanced.querySelector('.inputs').prepend(row('latest'),row('adjust'))
 base.append(...basics.map(row))
 base.classList.add('basicGrid')
 $('valuation').hidden=!num('latest')
 $('coverage').before($('valuation'),$('rateInfo'))
 const presets=document.createElement('div')
 presets.className='presets'
 presets.innerHTML=[5,10,15,20,25,30].map(n=>'<button type="button">'+n+'년</button>').join('')
 presets.style.gridColumn='1/-1'
 row('reb').after(presets)
 base.append($('mcN').parentElement)
 presets.querySelectorAll('button').forEach(b=>b.onclick=()=>{
  $('years').value=parseInt(b.textContent)
  $('years').dispatchEvent(new Event('input',{bubbles:true}))
 })
 const bt=$('btForm'),btBase=bt.querySelector('.inputs')
 const btAdvanced=fold('고급 설정 <small></small>',[bt.querySelector('p'),row('btEstimate'),row('btAdjust'),row('btRf'),$('btSources').closest('details')],btBase.nextElementSibling)
 addCosts('mc',advanced);addCosts('bt',btAdvanced)
 btBase.classList.add('basicGrid')
 btBase.append($('btCoverage').parentElement)
 allocationTools('mc',$('weights'))
 allocationTools('bt',bt.querySelector('.allocations'))
 currencyTools('mc',base)
 currencyTools('bt',btBase)
 $('config').oninput()
 function reflect(){
  $('valuation').hidden=!num('latest')
  presets.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',parseInt(b.textContent)===num('years')))
  for(const group of [advanced,btAdvanced]){
   const changed=Array.from(group.querySelectorAll('input,select')).filter(el=>!el.disabled&&el.value!==el.dataset.start)
   group.querySelector('small').textContent=changed.length?' · '+changed.length+'개 변경':''
  }
 }
 for(const group of [advanced,btAdvanced])group.querySelectorAll('input,select').forEach(el=>el.dataset.start=el.value)
 for(const f of [bt,form]){
  f.addEventListener('input',reflect)
  f.addEventListener('click',()=>queueMicrotask(reflect))
  f.addEventListener('invalid',e=>{const d=e.target.closest('details');if(d)d.open=true},true)
 }
 reflect()
 const methodology=$('results').nextElementSibling
 if(methodology)fold('계산 방법과 자료',[methodology])
 fold('분석 조건과 자산 구성',[$('stats'),$('mix')])
 fold('상세 성과 분석',[$('summaryTable').previousElementSibling,$('summaryTable')])
 fold('잔액 및 낙폭 분포',[$('distributions')])
 fold('자산별 상관관계',[$('corr')])
 fold('연도별 잔액 및 확률 분석',[$('tables').parentElement])
 fold('연도별 수익률 · 낙폭 · 상관관계',[$('btReport')])
 for(const [id,target] of [['results','config'],['btOut','btForm']]){
  const back=document.createElement('button')
  back.className='returnEdit';back.textContent='↑ 설정 수정'
  back.onclick=()=>$(target).scrollIntoView()
  $(id).prepend(back)
  $(id).append(back.cloneNode(true))
  $(id).lastElementChild.onclick=back.onclick
 }
}

function exposure(symbols,weights){
 const leverage={TQQQ:3,SOXL:3,BULZ:3,FNGU:3,USD:2,QLD:2,BITX:2,BITU:2}
 return symbols.reduce((a,t,i)=>a+weights[i]*(leverage[t]||1),0)
}
function analysisPanel(root,items,mc){
 const panel=document.createElement('details')
 panel.className='fold analysisPanel'
 panel.innerHTML='<summary>원금 · 순수익 · 회복 기간 · 위험 지표</summary><div class="quickGrid"></div><p class="explain"></p>'
 root.querySelector('.curves').before(panel)
 const grid=panel.querySelector('.quickGrid')
 grid.style.setProperty('--cols',items.length)
 const head='<span>지표</span>'+items.map((_,i)=>'<strong style="color:'+seriesColor(i)+'">P'+(i+1)+'</strong>').join('')
 const row=(label,key,fmt,topic)=>'<span>'+label+(topic?question(topic):'')+'</span>'+items.map(a=>'<b class="'+(a[key]<0?'negative':'')+'">'+(Number.isFinite(a[key])?fmt(a[key]):key==='recovery'?'미회복':'—')+'</b>').join('')
 const ratio=v=>v.toFixed(2),percent=v=>(v*100).toFixed(1)+'%'
 function money(local){
  panel.querySelector('p').textContent=(mc?'원금·순수익·지수는 경로별 중앙값입니다. 미회복 경로는 회복 기간 중앙값에서 제외합니다. ':'')+(local?'원화':'달러')+' 명목 기준이며 순수익은 인출액을 포함합니다. 목표 노출은 설정 비중 기준입니다.'
  const amount=v=>(v<0?'−':'')+compactAmount(Math.abs(v),local)
  grid.innerHTML=head+row('납입 원금','principal',amount,'납입 원금과 순수익')+row('순수익','profit',amount,'납입 원금과 순수익')+
   (mc?row('원금 손실','loss',pct,'원금 손실 확률'):'')+
   row('회복 기간','recovery',v=>v+'개월','최대 낙폭 회복 기간')+(mc?row('미회복','unrecovered',percent,'최대 낙폭 회복 기간'):'')+
   row('최장 미회복','longest',v=>v+'개월','최장 미회복')+row('소르티노','sortino',ratio,'소르티노 지수')+row('칼마','calmar',ratio,'칼마 지수')+row('목표 노출','exposure',v=>ratio(v)+'배','목표 노출 배수')
 }
 if(!mc)return money
 pathReport(panel,items,head)
 const goals=document.createElement('details')
 goals.className='fold targets'
 goals.innerHTML='<summary>목표 자산 달성 확률</summary><div class="goalRow">투자 만기 기준 '+question('목표 달성 확률')+'</div><div class="segments"><button type="button">실질 · 현재 가치</button><button type="button">명목 · 미래 가치</button></div><label>목표 금액 (억 원)<input type="number" min="0.0001" step="any" placeholder="직접 입력 · 예시 5"></label><div class="quickGrid"></div><p class="explain"></p>'
 panel.before(goals)
 const field=goals.querySelector('input'),output=goals.querySelector('.quickGrid')
 output.style.setProperty('--cols',items.length)
 let real=1
 function update(){
  const targets=[10,30,50,100],fxRate=manualRate||fx.rate
  if(field.valueAsNumber>0&&!targets.includes(field.valueAsNumber))targets.unshift(field.valueAsNumber)
  goals.querySelectorAll('.segments button').forEach((b,i)=>b.setAttribute('aria-pressed',i!==real))
  output.innerHTML=head.replace('지표','목표')+targets.map(t=>'<span>'+t+'억</span>'+items.map(a=>'<b>'+pct(probability(a.terminal[real],t*1e8/fxRate))+'</b>').join('')).join('')
  goals.querySelector('p').textContent=(field.value&&!field.validity.valid?'0.0001억 원 이상으로 입력하세요. ':'')+'환율 '+fxRate.toLocaleString('ko-KR')+'원 고정 · 만기 잔액 기준이며 인출액은 제외합니다.'
 }
 goals.querySelectorAll('.segments button').forEach((b,i)=>b.onclick=()=>{real=1-i;update()})
 field.oninput=update
 return local=>{money(local);update()}
}

// Save only weights, never balances or cash flow settings.
function allocationLibrary(anchor,symbols,readWeights,restore){
 const box=document.createElement('details')
 box.className='fold library'
 box.innerHTML='<summary>배분 저장 · 불러오기</summary><p>이 브라우저에 종목과 비중만 저장합니다. 투자금과 납입금은 저장하지 않습니다.</p><label>저장 이름<input maxlength="40" placeholder="예시 · 장기 투자"></label><button type="button">현재 배분 저장</button><select aria-label="저장한 배분"></select><button type="button">불러오기</button><button type="button">삭제</button><p role="status"></p>'
 anchor.before(box)
 const [save,load,del]=box.querySelectorAll('button'),field=box.querySelector('input'),list=box.querySelector('select'),msg=box.querySelector('[role=status]')
 const tab=anchor.id==='weights'?'mc':'bt'
 const key='portfolio.allocations.v1'
 function entries(){
  const arr=JSON.parse(localStorage.getItem(key)||'[]')
  if(!Array.isArray(arr))throw Error()
  return arr
 }
 function refresh(id=list.value){
  list.replaceChildren(...entries().map(o=>new Option(o.name,o.id)))
  list.value=id
  if(list.selectedIndex<0)list.selectedIndex=0
  load.disabled=del.disabled=!list.length
 }
 function safe(fn){
  try{fn()}catch{msg.textContent='브라우저 저장 공간을 확인해 주세요. 기존 배분은 그대로 유지됩니다.'}
 }
 box.ontoggle=()=>{if(box.open)safe(()=>refresh())}
 field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save.click()}}
 save.onclick=()=>safe(()=>{
  const name=field.value.trim(),sets=readWeights()
  if(!name)return msg.textContent='저장 이름을 입력해 주세요.'
  if(sets.some(p=>Object.values(p).some(x=>!Number.isFinite(x)||x<0)||Math.abs(Object.values(p).reduce((a,b)=>a+b,0)-1)>1e-8))return msg.textContent='각 배분의 합계를 100%로 맞춰 주세요.'
  const arr=entries()
  if(arr.some(o=>o.name===name))return msg.textContent='이미 있는 이름입니다. 다른 이름을 입력해 주세요.'
  const id=String(Date.now())
  localStorage.setItem(key,JSON.stringify([...arr,{name,sets,id,tags:aliases(tab)}]))
  refresh(id);field.value='';msg.textContent='저장했습니다.'
 })
 load.onclick=()=>safe(()=>{
  const {sets,tags}=entries().find(o=>o.id===list.value)
  if(!Array.isArray(sets)||!sets.length||sets.length>3||sets.some(p=>Object.entries(p).some(([t,x])=>!symbols.includes(t)||!Number.isFinite(x)||x<0)||Math.abs(Object.values(p).reduce((a,b)=>a+b,0)-1)>1e-8))return msg.textContent='이 탭에서 지원하지 않는 종목이나 잘못된 비중이 있습니다.'
  setAliases(tab,tags);restore(sets);msg.textContent='저장한 배분을 적용했습니다.'
 })
 del.onclick=()=>safe(()=>{
  if(!confirm('선택한 저장 배분을 삭제하시겠습니까?'))return
  localStorage.setItem(key,JSON.stringify(entries().filter(o=>o.id!==list.value)))
  refresh();msg.textContent='삭제했습니다.'
 })
}

function aliases(tab){
 return [1,2,3].map(j=>$(tab+'Alias'+j)?.value.trim()||'P'+j)
}
function setAliases(tab,values=[]){
 for(let i=0;i<3;i++)$(tab+'Alias'+(i+1)).value=String(values[i]||'').slice(0,16)
}
function allocationTools(tab,anchor){
 const mc=tab==='mc',box=document.createElement('details')
 box.className='fold editMix'
 box.innerHTML='<summary>이름 · 비중 복사 · 100% 조정</summary>'+[1,2,3].map(i=>'<div><label>P'+i+'<input id="'+tab+'Alias'+i+'" maxlength="16" placeholder="이름 입력"></label><button type="button">100% 조정</button></div>').join('')+
 '<div class="duplicate"><select aria-label="복사 원본"></select> → <select aria-label="복사 대상"></select><button type="button">비중 복사</button></div><small role="status"></small>'
 anchor.before(box)
 const size=$(tab+'N'),msg=box.querySelector('small')
 const fields=i=>Array.from($(mc?'mcRows':'btBody').rows,r=>r.cells[i+1].querySelector('input'))
 const [source,dest]=box.querySelectorAll('select')
 function setup(){
  const n=Number(size.value)
  box.querySelectorAll('div').forEach((r,i)=>r.hidden=i===3?n<2:i>=n)
  for(const select of [source,dest])select.replaceChildren(...Array.from({length:n},(_,i)=>new Option('P'+(i+1),i)))
  dest.selectedIndex=n>1?1:0
 }
 box.ontoggle=setup
 size.addEventListener('input',setup)
 const update=text=>{size.dispatchEvent(new Event('input',{bubbles:true}));msg.textContent=text}
 box.querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{
  if(i===3){
   const from=+source.value,to=+dest.value
   if(from===to)return msg.textContent='다른 포트폴리오를 선택하세요.'
   const a=fields(from),b=fields(to)
   if(!confirm('P'+(to+1)+' 비중을 P'+(from+1)+' 비중으로 바꾸시겠습니까?'))return
   b.forEach((el,k)=>el.value=a[k].value)
   return update('P'+(to+1)+'에 비중을 복사했습니다.')
  }
  const inputs=fields(i),v=inputs.map(el=>+el.value),sum=v.reduce((a,b)=>a+b,0)
  if(!sum||v.some(x=>x<0))return msg.textContent='양수 비중을 하나 이상 입력하고 음수는 제거해 주세요.'
  const scaled=v.map(x=>x/sum*10000),units=scaled.map(Math.floor)
  const order=v.map((_,j)=>j).sort((a,b)=>(scaled[b]-units[b])-(scaled[a]-units[a]))
  for(let j=0,left=10000-units.reduce((a,b)=>a+b,0);j<left;j++)units[order[j]]++
  inputs.forEach((el,j)=>el.value=units[j]/100)
  update('P'+(i+1)+' 비중을 기존 비율에 따라 조정했습니다.')
 })
 setup()
}
function cashValue(id){return num(id)/Number($(id).dataset.exchange||1)}
function resetCurrency(tab){$(tab+'Currency')?.convert(false)}
function currencyTools(tab,base){
 const ids=tab==='mc'?['initial','amount']:['btCapital','btCash']
 const bar=document.createElement('div')
 bar.className='currencyBar'
 bar.id=tab+'Currency'
 bar.innerHTML='<span>입력 통화</span><button type="button" aria-pressed="true">달러</button><button type="button" aria-pressed="false">원화</button><small></small>'
 base.before(bar)
 const buttons=bar.querySelectorAll('button')
 for(const id of ids){
  const el=$(id)
  el.step='any'
  el.dataset.max=el.max
  el.dataset.min=el.min
 }
 bar.convert=local=>{
  const rate=local?manualRate||fx.rate:1
  for(const id of ids){
   const el=$(id),value=cashValue(id)
   el.dataset.exchange=rate
   if(el.dataset.max)el.max=Number(el.dataset.max)*rate
   if(el.dataset.min)el.min=Number(el.dataset.min)*rate
   if(el.value!=='')el.value=Number((value*rate).toFixed(local?2:8))
  }
  bar.querySelector('small').textContent=local?'입력 환율 '+rate.toLocaleString('ko-KR')+'원 고정':''
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===+local))
 }
 function labels(){
  const local=buttons[1].getAttribute('aria-pressed')==='true'
  for(const id of ids){
   const node=id==='initial'?$('initialLabel').firstChild:id==='btCapital'?$('btPreset').firstChild:($(id).labels[0]||$(id).parentElement).firstChild
   node.data=node.data.replace(/\((?:\$|원)\)/,local?'(원)':'($)')
  }
 }
 const convert=bar.convert
 bar.convert=local=>{convert(local);labels()}
 buttons.forEach((b,i)=>b.onclick=()=>{bar.convert(!!i);$(ids[0]).dispatchEvent(new Event('input',{bubbles:true}))})
 $(ids[0]).form.addEventListener('input',labels)
}
function pathReport(panel,items,head){
 const d=document.createElement('details')
 d.className='fold riskReport'
 panel.after(d)
 const row=(name,values)=>'<span>'+name+'</span>'+values.map(x=>'<b>'+x+'</b>').join('')
 const grid=body=>'<div class="quickGrid" style="--cols:'+items.length+'">'+body+'</div>'
 const section=key=>'<h4>'+key+question(key)+'</h4>'
 const labels=items[0].goals
 let html='<summary>하락 위험 · 최초 달성'+(items.length>1?' · 승률':'')+'</summary>'+section('고점 대비 하락 확률')+grid(head+[30,40,50,60,70,80,90].map((v,j)=>row('−'+v+'% 이상',items.map(a=>pct(a.crashes[j])))).join(''))
 html+=section('최초 달성')+'<p>현재 구매력 기준 · 도달한 경로의 중앙값과 도달 확률입니다. 계산 시 환율 '+items[0].goalRate.toLocaleString('ko-KR')+'원을 적용합니다.</p>'+
 grid(head+labels.map((v,j)=>row(v+'억',items.map(a=>{
  const {median:m,rate}=a.hits[j]
  return (Number.isFinite(m)?(m===0?'시작':m+'개월'):'미달')+'<br>'+pct(rate)
 }))).join(''))
 if(items.length>1){
  html+=section('포트폴리오 승률')+'<p>명목 만기 잔액 기준 · 각 행에서 왼쪽과 오른쪽 조합을 비교합니다.</p>'
  let body='<span>대결</span><strong>왼쪽 승</strong><strong>동률</strong><strong>오른쪽 승</strong>'
  items.forEach(({paired:a},i)=>items.slice(i+1).forEach(({paired:b},j)=>{
   let win=0,tie=0
   for(let k=0;k<a.length;k++){
    const delta=a[k]-b[k]
    if(Math.abs(delta)<=1e-12*Math.max(1,a[k],b[k]))tie++
    else if(delta>0)win++
   }
   body+=row('P'+(i+1)+' : P'+(i+j+2),[win,tie,a.length-win-tie].map(v=>pct(v/a.length)))
  }))
  html+='<div class="quickGrid" style="--cols:3">'+body+'</div>'
 }
 d.innerHTML=html
}

function periodComparison(anchor,items,mc,caption,selected){
 const box=document.createElement('details')
 box.className='fold periodCompare'
 const money=v=>'<span class="periodFull">'+dollar(v)+krw(v)+'</span><span class="periodShort" title="'+dollar(v)+'">$'+v.toLocaleString('ko-KR',{notation:'compact',maximumSignificantDigits:3})+'<span class="krw" data-axis="'+v+'">'+axisWon(v)+'</span></span>'
 const metrics=[['balance',mc?'실질 잔액 중앙값':'실질 잔액',money],
  ...(mc?[['low','실질 잔액 하위 5%',money]]:[]),
  ['cagr','연복리 수익률 · 명목',pct],['dd','최대 낙폭 · MDD',pct],
  ['recovery','최대 낙폭 회복 기간',v=>v==null?'미회복':v+'개월'],
  ...(mc?[['open','최대 낙폭 미회복 비율',pct]]:[])]
 box.innerHTML='<summary>기간별 비교 · 5 / 10 / 15 / 20년</summary><label>비교 지표<select>'+metrics.map(([k,name])=>'<option value="'+k+'">'+name+'</option>').join('')+'</select></label><div class="scroll"></div><p></p>'
 const select=box.querySelector('select')
 function render(){
  const [k,,format]=metrics[select.selectedIndex]
  box.querySelector('.scroll').innerHTML='<table><thead><tr><th>기간</th>'+items.map((_,i)=>'<th>P'+(i+1)+'</th>').join('')+'</tr></thead><tbody>'+
   [5,10,15,20].map(y=>'<tr'+(y===selected?' class="selectedPeriod"':'')+'><th>'+y+'년</th>'+items.map(item=>{
    const p=item.periods[y]
    return '<td>'+(p.error||format(p[k]))+'</td>'
   }).join('')+'</tr>').join('')+'</tbody></table>'
  const help=k==='recovery'?' 최대 낙폭 저점에서 전고점까지의 개월 수입니다.'+(mc?' 회복한 경로와 무낙폭 경로(0개월)의 중앙값입니다.':''):k==='open'?' 최대 낙폭 이후 만기까지 전고점을 회복하지 못한 경로의 비율입니다.':mc&&['dd','cagr'].includes(k)?' 경로별 중앙값입니다.':''
  box.querySelector('p').textContent=caption+help
 }
 select.onchange=render
 render()
 anchor.after(box)
}

function probeGraph(box,slider,x,y,lines,caption){
 const svg=box.querySelector('svg'),tip=document.createElement('div')
 tip.className='probe';tip.hidden=true;box.append(tip)
 const markers=[...svg.querySelectorAll('polyline')].map(line=>{
  const dot=document.createElementNS(svg.namespaceURI,'circle')
  dot.setAttribute('r',4);dot.setAttribute('stroke','var(--panel)')
  dot.setAttribute('stroke-width',1.5);dot.setAttribute('fill',line.getAttribute('stroke'))
  dot.style.filter='drop-shadow(0 1px 3px #32999480)'
  svg.append(dot);return dot
 })
 function paint(){
  slider.style.setProperty("--fill",100*(slider.value-slider.min)/(slider.max-slider.min||1)+"%")
  const j=+slider.value+lines[0].length-1-Number(slider.max)
  markers.forEach((p,k)=>{p.setAttribute('cx',x(j));p.setAttribute('cy',y(lines[k][j]))})
  return j
 }
 slider.oninput=(fn=>e=>{fn(e);paint()})(slider.oninput)
 paint()
 function track(e){
  const u=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
  const last=lines[0].length-1
  const old=slider.value
  slider.value=Math.round((u.x-x(0))*last/(x(last)-x(0)))+Number(slider.max)-last
  if(old!==slider.value)slider.oninput({target:slider})
  const j=+slider.value+last-Number(slider.max)
  tip.textContent=caption(j);tip.hidden=false
  const right=e.clientX-box.getBoundingClientRect().left>box.clientWidth/2
  tip.style.left=right?'4px':'auto';tip.style.right=right?'auto':'4px'
 }
 svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);track(e)}
 svg.onpointermove=track
 svg.onpointerleave=svg.onpointercancel=svg.onpointerup=()=>tip.hidden=true
}

// Keep the lens visual only. The original buttons handle navigation and focus.
function glassNavigation(){
 const bar=document.querySelector('#tabs .switcher')
 const tabs=['calc','btTab','marketTab'].map(id=>document.getElementById(id))
 const paths=['M2 17Q8 2 13 12T22 5M2 11Q8 21 14 9T22 12','M3 3V21H21M7 15L12 9L16 12L22 4','M10 3a9 9 0 1 0 11 11H10ZM14 2V10H22A9 9 0 0 0 14 2Z']
 tabs.forEach((b,i)=>{
  b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>')
 })
 let drag=null,suppress=false
 bar.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return
  suppress=false
  drag={id:e.pointerId,start:e.clientX,rect:bar.getBoundingClientRect(),moving:false}
 })
 bar.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(!e.buttons){drag=null;bar.classList.remove("sliding");return}
  if(!drag.moving&&Math.abs(e.clientX-drag.start)<7)return
  drag.moving=true
  bar.setPointerCapture(e.pointerId)
  const pos=Math.min(2,Math.max(0,3*(e.clientX-drag.rect.left)/drag.rect.width-.5))
  drag.index=Math.round(pos)
  bar.style.setProperty('--travel',pos*100+'%')
  bar.classList.add('sliding')
 })
 function finish(e){
  if(!drag||drag.id!==e.pointerId)return
  const d=drag;drag=null;bar.classList.remove('sliding')
  if(d.moving&&e.type==='pointerup'){
   suppress=true
   tabs[d.index].click()
   setTimeout(()=>suppress=false,400)
  }
 }
 bar.addEventListener('click',e=>{if(suppress&&e.isTrusted&&e.detail){e.stopImmediatePropagation();e.preventDefault()}},true)
 for(const type of ['pointerup','pointercancel','lostpointercapture'])bar.addEventListener(type,finish)
 document.addEventListener('pointerdown',e=>{
  const b=e.target.closest('button.active,#theme,.presets button,.segments button')
  if(b)b.style.setProperty('--shine',(e.clientX-b.getBoundingClientRect().left)+'px')
 },{passive:true})
}
glassNavigation()
