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
 const hints={btPeriod:'백테스트 분석 기간',btCash:'월말 순납입액',btEstimate:'상장 전 지수·레버리지 추정',btAdjust:'납입·인출액의 물가 반영',btReb:'리밸런싱',btBench:'벤치마크',btRf:'무위험 수익률과 초과수익률',latest:'최신 종가 반영',stress:'스트레스 테스트',drag:'연간 성장배수 차감률'}
 for(const [id,key] of Object.entries(hints)){
  const field=$(id),label=field.parentElement
  const title=label.querySelector('.english-title')||field
  title.insertAdjacentHTML('beforebegin',question(key))
 }

 const tools=fold('환율 · 용어 · 원본 자료',[$('fxBox'),$('guide'),$('photo'),$('linkData')],$('tabs'))
 $('tabs').after(tools)
 for(const id of ['photo','linkData','btTab','calc'])$(id).addEventListener('click',()=>tools.open=false)
 const form=$('config'),base=form.querySelector('.inputs')
 const advanced=fold('고급 설정 <small></small>',[form.querySelector('p'),$('quoteInfo'),...Array.from(form.children).slice(Array.from(form.children).indexOf(base)+1,Array.from(form.children).indexOf($('intervals'))+1)],base.nextElementSibling)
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
 btBase.classList.add('basicGrid')
 btBase.append($('btCoverage').parentElement)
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
