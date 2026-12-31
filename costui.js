const wonRates=daily.won
termTitles['거래비용']='Trading Costs'
glossary['거래비용']=['편도는 매수나 매도 한 번을 뜻합니다. 호가 비용은 원하는 가격과 체결 가격의 차이를 추정한 값입니다.','수수료 0.07%와 호가 비용 0.02%라면 1,000달러 매도에 0.90달러가 듭니다. 리밸런싱 추가 비용은 이 금액에 더해집니다.','환전 비용은 입출금과 최종 전량 매도 시 적용합니다. ETF 내부 보수는 이미 수익률에 반영되어 있습니다.']
termTitles['원화 양도차익']='Realized Gains in KRW'
glossary['원화 양도차익']=['매도대금과 평균 취득원가를 각각 거래 시점의 원화 금액으로 비교합니다.','한 해 순실현이익이 350만 원이고 공제액이 250만 원이면 22% 가정 시 22만 원을 차감합니다.','달러 가격이 같아도 환율로 손익이 생깁니다. 실제 결제일 환율, 증권사 원가 계산, 다른 계좌에 따라 세액은 달라집니다.']
function addCosts(tab,group){
 const box=document.createElement('details')
 box.className='fold'
 const field=(key,label,value,max=100)=>'<label>'+label+'<input type=number id="'+tab+key+'" required step=any min=0 max='+max+' value='+value+'></label>'
 const dividends={TQQQ:.8,SOXL:.5,QQQ:.6,SOXX:.8,SCHD:3.5,AAPL:.5,QLD:.5,USD:.5,VFINX:1.5,VGTSX:3,VGSIX:4,VBMFX:3}
 box.innerHTML='<summary>비용·세금·환율 <small></small></summary><label>계산 방식<select id="'+tab+'Cost"><option value="1">적용 · 국내 거주자 예시</option><option value="0">끄기 · 세전 비교</option></select></label>'+
 '<div><p>아래 값은 직접 바꿀 수 있는 예시입니다. 공제액 외 단위는 %입니다.</p><p>거래비용 '+question('거래비용')+' · 원화 양도차익 '+question('원화 양도차익')+'</p><div class="inputs">'+
 field('Fee','편도 매매 수수료',.07,5)+field('Spread','편도 호가 비용',.02,5)+field('RebFee','리밸런싱 추가 비용',0,5)+field('Exchange','편도 환전 비용',.05,5)+
 field('Gain','양도세율 · 지방세 포함',22)+field('Free','연간 기본공제 (만원)',250,100000)+field('Div','배당 원천징수율',15)+
 '<label>마지막 달<select id="'+tab+'Exit"><option value=0>보유 유지</option><option value=1>전량 매도 후 환전</option></select></label></div>'+
 '<details><summary>배당 이력과 연 배당률 (%)</summary><label>배당 자료<select id="'+tab+'DivMode"><option value="1">과거 배당 우선</option><option value="0">고정 배당률</option></select></label><p>배당락일의 배당금과 종가로 재투자분을 추정합니다. 이력이 없는 기간과 고정 방식은 아래 연 배당률의 1/12을 적용합니다. 총수익에서 원천세만 뺍니다. 미지정 종목은 0%입니다.</p><div class="inputs">'+
 [...new Set([...names,'VFINX','VGTSX','VBMFX','VGSIX'])].filter(t=>t!=='^BTC').map(t=>field('Yield'+t,t,dividends[t]||0,30)).join('')+'</div></details>'+
 '<details><summary>계산 방법과 한계</summary><p>원화 이동평균 취득원가로 매도 손익을 합산합니다. 포트폴리오별로 매년 공제 후 세액을 연말과 분석 종료 시 비례 차감합니다. 납세용 비례 매도 비용과 추가 양도차익을 반영합니다. 타 계좌, 금융소득 종합과세, 직접 보유 BTC 과세는 제외합니다. 세무 신고용이 아닙니다.</p><p>매매 비용은 매수·매도 양쪽에, 추가 비용은 리밸런싱 거래에만 적용합니다. 입출금은 원화 환전을 가정하며 원화로 입력해도 입력 환율로 환산한 달러 금액을 기준으로 합니다. 보유 유지 시 미실현 차익과 최종 환전은 제외합니다.</p></details></div>'
 group.before(box)
 const select=$(tab+'Cost')
 function reflect(){
  const original=tab==='mc'&&($('mode').dataset.previous||$('mode').value)==='original'
  select.disabled=original
  const enabled=!original&&+select.value
  box.querySelector('small').textContent=original?'원본 · 세전':enabled?'적용':'끄기'
  box.lastElementChild.hidden=!enabled
  box.lastElementChild.querySelectorAll('input,select').forEach(el=>el.disabled=!enabled)
 }
 select.onchange=reflect
 if(tab==='mc')$('config').addEventListener('input',reflect)
 reflect()
}
function costConfig(tab,symbols,fx){
 if(!num(tab+'Cost')||tab==='mc'&&($('mode').dataset.previous||$('mode').value)==='original')return null
 const rate=k=>num(tab+k)/100
 const dividends=num(tab+'DivMode')?symbols.map(t=>{
  const data=daily.dividends[t]
  if(!data)return null
  const [first,end,events]=data
  const result=Array(end).fill(null)
  for(let i=first;i<end;i++)result[i]=events[i]??0
  return result
 }):null
 return {fx,dividends,history:tab==='bt'?wonRates:null,fee:rate('Fee'),spread:rate('Spread'),reb:rate('RebFee'),exchange:rate('Exchange'),
 gain:rate('Gain'),free:num(tab+'Free')*10000,div:rate('Div'),exit:num(tab+'Exit'),
 taxable:symbols.map(t=>t!=='^BTC'),yields:symbols.map(t=>t==='^BTC'?0:rate('Yield'+t))}
}
function costReport(items,mc,bench,start,end){
 const title=mc?'경로별 중앙값 · 항목별 집계':'백테스트 · 누적 금액'
 return '<details class="fold costs"><summary>비용·세금 적용 · 원화 평가액</summary><p>'+title+'</p><div class="scroll"><table><thead><tr><th>항목</th>'+items.map((_,i)=>'<th>'+(!mc&&i===items.length-1?bench:'P'+(i+1))+'</th>').join('')+'</tr></thead><tbody>'+
 ['매매·리밸런싱','환전','배당세 추정','양도세 추정','최종 원화(명목)'].map((label,j)=>'<tr><th>'+label+'</th>'+items.map(r=>'<td>'+(j===4?won(r.expenses[j],1):'$'+r.expenses[j].toLocaleString('en-US',{maximumFractionDigits:2}))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><p>BIS 월말 환율 · '+(mc?'시작 환율에 표본과 같은 달의 환율 변동률을 누적합니다. 각 항목의 중앙값은 서로 다른 경로일 수 있습니다.':'시작 '+wonRates[start].toFixed(2)+'원 → 종료 '+wonRates[end+1].toFixed(2)+'원')+'</p><p>위 원화 평가액과 세금에는 경로별 환율을 사용합니다. 백테스트 성장 그래프에도 당시 환율을 적용합니다. 그 밖의 표와 목표 금액은 고정 환율 환산입니다. 배당 이력 또는 설정한 가정에 따른 추정 세액입니다.</p></details>'
}
