# CODEX_MONTE-SIM-KOR

[한국어 몬테카를로 시뮬레이션 실행](https://kslee017640.github.io/CODEX_MONTE-SIM-KOR/)

초기 투자금과 납입·인출 조건을 입력하고 자산 비중을 합계 100%로 맞춘 뒤 **시뮬레이션 실행**을 누르세요. 시뮬레이션 횟수는 1만·5만·10만 회 중 선택하며 기본값은 5만 회입니다. 재실행할 때마다 선택한 수만큼 경로를 새로 추출합니다. 저장된 원본 표는 비교용입니다.

2012년부터 14개 자산과 미국 물가의 월별 자료를 사용합니다. 계산은 브라우저에서 실행되며 입력값을 서버에 보내지 않습니다. 원본과 데이터 및 추출 방식에 차이가 있습니다. 과거 결과는 미래 수익을 보장하지 않습니다.

## 개발 및 검증

- 오프라인 실행은 index.html을 브라우저로 여세요.
- template.html, engine.js, months.json, extra.json, reference.json 수정 후 `python3 build.py`로 index.html과 dist 폴더의 배포 파일을 생성합니다.
- Node.js로 `node test.js`와 `node compare.js`를 실행해 계산을 검증합니다.
- [방법론 및 한계](analysis.md) · [반복 검증 결과](ranges.csv)

구 FNGA를 제외한 추가 종목의 월별 총수익 배수는 Total Real Returns의 월말 배당 재투자 평가액 비율로 계산했습니다. extra.json의 null은 자료가 없는 달입니다. QLD와 USD는 2012년 1월, BULZ는 2021년 9월, FNGU는 연결 기준 2018년 2월, BITU는 2024년 5월, BITX는 2023년 7월부터 사용합니다. 신규 종목 때문에 공통 자료가 온전한 두 해에 못 미치면 월별로 추출합니다.

FNGU 연결은 2018년 2월부터 2025년 2월까지 [FNGA 월별 조정 종가](https://stockanalysis.com/api/symbol/e/FNGA/history?range=Max&period=Monthly)의 전월 대비 수익률을 사용합니다. 2025년 2월 말 전액 교체를 가정해 3월부터 현 상품 수익률을 사용합니다. 두 ETN의 비용 조건이 다르며 교체 비용은 제외합니다. 현 상품만 선택할 수도 있습니다. [BMO 티커 변경 공시](https://microsectors.com/wp-content/uploads/FNGB-ETNs-PS-Amendment-11-with-Addendum.pdf)

## 월별 업데이트

한국 시간 매월 17일과 24일 12시 37분에 갱신을 시도합니다. 월별 수익률은 2012년 1월부터 미국 CPI와 모든 자산의 월말 자료가 확보된 최근 완료 월까지 사용합니다. 기본값은 모든 연속 12개월 구간의 균등 복원추출입니다. 시작 월이 겹치는 구간이 있어 양끝 월의 추출 빈도는 낮습니다. 여러 해 추출은 마지막 공통 월부터 역산해 12개월씩 나누며, 한 해씩은 1~12월이 완료된 해만 사용합니다. 2년치 미만이면 월별로 전환합니다. 화면의 버전 날짜는 앱 수정일이고 데이터 기준일은 마지막 수록 월의 말일입니다. 내려받은 파일은 자동으로 바뀌지 않습니다.

2026년부터 BTC는 Coin Metrics Community API의 PriceUSD를 사용합니다. 미국 주식과 ETF·ETN은 Total Real Returns의 배당 재투자 평가액을 사용하며 분할 보정은 제공처를 따릅니다. 거래일 불일치, 극단적인 변동, 누락, 계산 테스트 오류가 발생하면 배포하지 않습니다. 이상치 검사는 모든 분할 오류를 판별할 수 없습니다. 과거 확정분은 자동 수정하지 않습니다. 원본 비교는 2025년 말까지로 고정합니다.

수동 검증은 저장소 루트에서 `python3 update.py && python3 build.py && node test.js && node compare.js`로 실행합니다.
