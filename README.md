# 이이심테 (ee-simte)

심심할 때 1분 만에 끝내는 심리테스트 웹 플랫폼. 정적 사이트 + Cloudflare Workers 정적 자산 배포. 수익화는 결과 페이지 중심 배너 광고(애드센스).

## 폴더 구조
- public/index.html — 홈(테스트 목록)
- public/hoesik.html — 첫 테스트(연말 회식 성향)
- public/js/data.js — 테스트 콘텐츠(질문·유형·해설). 새 테스트는 여기에 추가
- public/js/app.js — 진행 로직 + 결과 카드(canvas) 생성
- public/privacy.html, public/terms.html — 애드센스 승인용 정책 페이지
- wrangler.jsonc — Cloudflare 배포 설정

## 로컬에서 확인
브라우저에서 public/index.html 을 바로 열거나:
python3 -m http.server 8787 --directory public
-> http://localhost:8787

## 새 테스트 추가
1. public/js/data.js 에 기존 hoesik과 같은 구조의 새 블록 추가 (questions 10개, types 4개, 해설 300자 이상 권장)
2. public/ 에 새 html 파일 추가 (hoesik.html 복사 후 __TEST_ID__ 만 변경, title/description 교체)
3. index.html 테스트 목록에 카드 추가

## Cloudflare 배포
node v26 확인됨.
1) npx wrangler login  (브라우저 인증)
2) npx wrangler deploy
-> https://ee-simte.<계정>.workers.dev 로 배포됨

## 애드센스 TODO
- [ ] 도메인 연결 (권장: eesimte.com — 도메인에는 언더스코어(_)를 쓸 수 없음)
- [ ] 테스트 3~5개 확보 + 각 결과 해설 300자 이상 유지
- [ ] 개인정보처리방침에 실제 연락처 기입
- [ ] 애드센스 신청 -> 승인 후 app.js/index.html의 ad-slot 위치에 코드 삽입

## GitHub Pages (무료 호스팅)
- 저장소: https://github.com/<username>/ee-simte (public)
- 배포 방식: main 브랜치에 push하면 .github/workflows/pages.yml이 public/ 폴더를 자동 배포
- 주소: https://<username>.github.io/ee-simte/
- 설정: Settings > Pages > Source = GitHub Actions (저장소 생성 직후 gh api로 설정됨)
- 참고: GitHub Pages는 콘텐츠+광고 사이트 허용. 상거래(결제) 중심 사이트만 금지라 애드센스 배너는 문제없음.
