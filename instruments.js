;(()=>{
 const profiles={
 TQQQ:['ProShares UltraPro QQQ','나스닥 100 일간 3배',3],
 SOXL:['Direxion Daily Semiconductor Bull 3X','미국 반도체 지수 일간 3배',3],
 QLD:['ProShares Ultra QQQ','나스닥 100 일간 2배',2],
 USD:['ProShares Ultra Semiconductors','미국 반도체 일간 2배',2],
 QQQ:['Invesco QQQ','나스닥 100 대형 비금융주'],
 SOXX:['iShares Semiconductor ETF','미국 상장 반도체 기업'],
 SCHD:['Schwab U.S. Dividend Equity ETF','미국 배당주'],
 BULZ:['MicroSectors Solactive FANG Innovation','기술 혁신 지수 일간 3배',3],
 FNGU:['MicroSectors FANG+','NYSE FANG+ 지수 일간 3배',3],
 BITX:['2x Bitcoin Strategy ETF','비트코인 선물 기반 일간 2배',2],
 BITU:['ProShares Ultra Bitcoin ETF','비트코인 일간 2배',2],
 '^BTC':['Bitcoin','비트코인 현물 · 미국 달러 기준'],
 AAPL:['Apple','아이폰·맥·서비스 사업'],TSLA:['Tesla','전기차·에너지 저장 사업'],
 VFINX:['Vanguard 500 Index Investor','미국 S&P 500 지수'],
 VGTSX:['Vanguard Total International Stock Index Investor','미국 제외 글로벌 주식'],
 VGSIX:['Vanguard Real Estate Index Investor','미국 부동산·리츠'],
 VBMFX:['Vanguard Total Bond Market Index Investor','미국 투자등급 채권']
 }
 const root=$('market'),tab=$('marketTab')
 root.innerHTML='<section><label>종목 정보<span class="english-title">Instrument Overview</span><select id="instrument">'+Object.entries(profiles).map(([t,p])=>'<option value="'+t+'">'+t+' · '+p[1]+'</option>').join('')+'</select></label><div id="snapshot"></div></section><div id="components"></div><section id="ownershipCost"></section>'
 const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const money=v=>'$'+v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:3})
 const colors=['#367cd3','#0baf99','#9964da','#e39534','#dd6374','#51bde6','#8492a7']
 const link=(url,label)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+label+' ↗</a>'
 let investment=10000
 function draw(){
  const t=$('instrument').value,x=daily.instruments[t], [name,description,multiple]=profiles[t]
  const btc=t==='^BTC',stock=['AAPL','TSLA'].includes(t),fund=t.startsWith('V'),note=['FNGU','BULZ'].includes(t)
  const kind=btc?'현물':stock?'미국 주식':fund?'뮤추얼 펀드':note?'ETN':'ETF'
  const url=btc?'https://finance.yahoo.com/quote/BTC-USD/':'https://stockanalysis.com/'+(stock?'stocks':fund?'quote/mutf':'etf')+'/'+t.toLowerCase()+'/'
  const cell=(k,v)=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>'
  $('snapshot').innerHTML='<p>'+kind+' · '+name+'</p><h2>'+description+'</h2>'
  $('components').innerHTML=$('ownershipCost').innerHTML=''
  if(!x?.date){$('snapshot').innerHTML+='<p>시세를 확인할 수 없습니다.</p>';return}
  $('snapshot').innerHTML+='<div class="quoteLine"><b>'+money(x.price)+'</b><strong class="'+(x.change<0?'negative':'')+'">'+(x.change>0?'+':'')+x.change.toFixed(2)+'%</strong></div>'+krw(x.price)+
   '<p>'+x.date+' · '+(fund?'기준가':btc?'UTC 일 마감':'미국 장 마감')+' · '+link(url,'시세 출처')+'</p>'+
   '<div class="facts">'+cell(btc?'일 거래대금 (USD)':'일 거래량',x.volume==null?'미제공':(btc?'$':'')+x.volume.toLocaleString('ko-KR')+(btc?'':'주'))+
   cell(note?'연간 투자자 수수료':'연간 비용률',x.fee==null?'해당 없음':x.fee.toFixed(2)+'%')+
   cell('52주 최저',x.lo?money(x.lo):'—')+cell('52주 최고',x.hi?money(x.hi):'—')+'</div>'
  if(Date.now()-Date.parse(x.date+'T23:59:59Z')>7*86400000)$('snapshot').insertAdjacentHTML('beforeend','<p>시세 갱신이 지연되어 마지막 확인값을 표시합니다.</p>')
  if(x.items?.length){
   const holdingTitle=note?'기초지수 구성':multiple?'보유 자산과 파생계약':'보유 종목'
   const positive=x.items.filter(r=>r[2]>0),total=positive.reduce((s,r)=>s+r[2],0)
   const relative=!!multiple&&!note||total>100.1||x.items.some(r=>r[2]<0)
   const scale=relative?total:Math.max(100,total)
   const slices=positive.slice(0,6).map(([code,n,w])=>[code==='n/a'?n:code,100*w/scale])
   const remainder=100-slices.reduce((s,r)=>s+r[1],0)
   if(remainder>.005)slices.push([relative?'표시 목록 내 기타':'기타',remainder])
   let angle=0
   const gradient=slices.map(([,v],i)=>colors[i]+' '+angle+'% '+(angle+=v)+'%').join(',')
   const legend=slices.map(([n,v],i)=>'<li><i style="background:'+colors[i]+'"></i><span>'+safe(n)+'</span><b>'+v.toFixed(2)+'%</b></li>').join('')
   const rows=x.items.map(([code,n,v])=>'<tr><td>'+(code==='n/a'?'':'<b>'+safe(code)+'</b> ')+safe(n)+'</td><td>'+v.toFixed(2)+'%</td></tr>').join('')
   $('components').innerHTML='<section><h2>'+holdingTitle+'<span class="english-title">'+(note?'Index Constituents':'Holdings')+'</span></h2><p>'+x.asof+' 기준 · '+x.items.length+'개 표시'+(x.total?' / 총 '+x.total+'개':'')+'</p>'+
    (note?'<p>발행사의 신용위험을 부담하는 채권입니다. 아래는 수익률이 연동되는 지수 구성입니다.</p>':'')+
    (relative?'<p class="mixNote">파생계약으로 공시 비중 합계가 100%를 넘을 수 있습니다. 원형 차트는 아래 표의 양수 비중 합계 '+total.toFixed(2)+'%를 100%로 환산했습니다.</p>':'')+
    '<div class="mixView"><div aria-hidden="true" class="ring" style="background:conic-gradient('+gradient+')"><b>'+(relative?'표시분 기준':note?'지수 비중':'보유 비중')+'</b></div><ul>'+legend+'</ul></div>'+
    '<details class="fold"><summary>공시 비중 보기 · '+x.items.length+'개</summary><table><thead><tr><th>종목·계약</th><th>공시 비중</th></tr></thead><tbody>'+rows+'</tbody></table></details>'+link(url+'holdings/','구성 자료')+'</section>'
  }else $('components').innerHTML='<section>'+(stock?'개별 기업 주식입니다.':btc?'비트코인 자체의 시세입니다.':'보유 자료를 확보하지 못했습니다.')+'</section>'
  if(['TQQQ','QLD'].includes(t)&&daily.instruments.QQQ?.items){
   const ref=daily.instruments.QQQ
   $('components').querySelector('section').insertAdjacentHTML('beforeend','<details class="fold"><summary>나스닥 100 주요 기업 · QQQ 기준</summary><p>'+ref.asof+' · QQQ의 상위 편입 비중입니다. '+t+'의 직접 보유 비중과 다릅니다.</p><table><tbody>'+ref.items.filter(r=>r[0]!=='n/a').slice(0,10).map(([code,n,v])=>'<tr><td><b>'+safe(code)+'</b> '+safe(n)+'</td><td>'+v.toFixed(2)+'%</td></tr>').join('')+'</tbody></table></details>')
  }
  const gross=x.grossFor===x.fee&&x.gross!=null
  const issuer=t==='SOXL'?'https://www.direxion.com/product/daily-semiconductor-bull-bear-3x-etfs':'https://www.proshares.com/our-etfs/leveraged-and-inverse/'+t.toLowerCase()
  $('ownershipCost').innerHTML='<h2>1년 보유 비용<span class="english-title">Estimated Cost of Ownership</span></h2>'+
   (gross?'<p>감면 전 총비용률 '+x.gross.toFixed(2)+'% · 감면 후 '+x.fee.toFixed(2)+'% · '+link(issuer,'운용사')+'</p>':'')+
   '<label>투자금 ($)<input id="holdingAmount" type="number" min="1" max="1000000000000" inputmode="decimal" step="any" value="'+investment+'"></label>'+
   (multiple?'<label>추가 금융비용 가정 · 투자금 대비 연 (%)<input id="extraCarry" type="number" min="0" max="100" step="any" value="0" inputmode="decimal"></label>':'')+
   '<div class="facts" id="annualCost"></div><p>평가액 일정, 매수·매도 각 1회와 왕복 환전 가정입니다. 거래 단가는 몬테카를로 비용 설정의 입력값을 사용합니다. 세금과 리밸런싱은 제외합니다.</p>'+
   (multiple?'<p>공시 비용률에 포함되지 않은 금융비용만 직접 입력하세요. 기본값 0%는 미반영입니다. 선물 교체 손익과 세금은 합계에서 제외합니다. 일간 배수는 장기 수익률과 다를 수 있습니다.</p>':'')+
   '<p>이 계산은 참고용입니다. 시뮬레이션 수익률에서 비용률을 다시 차감하지 않습니다.</p>'
  function cost(){
   const v=$('holdingAmount').valueAsNumber
   if(!$('holdingAmount').validity.valid||!Number.isFinite(v))return $('annualCost').textContent='투자금을 확인해 주세요.'
   investment=v
   const extra=multiple?$('extraCarry').valueAsNumber:0
   if(multiple&&(!Number.isFinite(extra)||!$('extraCarry').validity.valid))return $('annualCost').textContent='추가 금융비용은 0~100% 이내로 입력하세요.'
   const trade=2*(num('mcFee')+num('mcSpread')),exchange=2*num('mcExchange'),fee=x.fee||0
   const amount=r=>money(v*r/100)+krw(v*r/100)
   $('annualCost').innerHTML=cell('상품 비용',amount(fee))+cell('매매·호가 비용',amount(trade))+cell('환전 비용',amount(exchange))+(multiple?cell('추가 금융비용',amount(extra)):'')+cell('예상 합계 · '+(extra+fee+trade+exchange).toFixed(2)+'%',amount(extra+fee+trade+exchange))
  }
  if(multiple)$('extraCarry').oninput=cost
  $('holdingAmount').oninput=cost
  cost()
 }
 $('instrument').onchange=draw
 for(const id of ['calc','photo','linkData','btTab'])$(id).addEventListener('click',()=>{root.hidden=true;tab.classList.remove('active')})
 tab.onclick=()=>{
  showMode(4)
  root.hidden=false
  tab.classList.add('active')
  draw()
 }
})()
