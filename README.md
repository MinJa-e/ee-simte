# 이이심테 (ee-simte)

심심할 때 1분 만에 끝내는 무료 심리테스트 웹 플랫폼(현재 **280종 · 1,120개 유형**, 전체 8문항 기준).
GitHub Pages 자동 배포 + 쿠팡 파트너스 연동 + 구글 애드센스 확장 구조.

- 라이브 주소: `https://minja-e.github.io/ee-simte/`

## 주요 기능
- 8문항 빠른 테스트 진행 (이전 질문 복귀, PC 숫자키 1~4 단축키, 부드러운 전환)
- 가독성 중심 결과 화면 (핵심 3줄 요약 + 한 줄 팁 + 4유형 성향 비율 그래프 + 잘 맞는 조합 + 전체 유형 아코디언)
- 카카오톡·인앱 브라우저 최적화 결과 카드 이미지(길게 눌러 저장 지원) 및 친구 케미 비교 링크(`?r=...`)
- 홈 화면 실시간 검색, 카테고리·인기·미완료 필터, 내 성향 요약 카드, 매일 바뀌는 오늘의 추천
- 테스트별 JS 코드 분할(`js/catalog.js` + `js/tests/<id>.js`)로 모바일 초경량 로딩

## 폴더 구조
- `public/index.html` — 홈 화면 (검색·필터·FAQ·구조화 데이터)
- `public/<id>.html` — 개별 심리테스트 페이지 (280종)
- `public/js/app.js` — 테스트 진행·결과·공유·케미 비교 로직
- `public/js/catalog.js`, `public/js/tests/<id>.js` — 페이지별 분할 데이터
- `data/tests.json` — 마스터 테스트 데이터 (배포 번들 외부 관리)
- `scripts/sync_site.js` — 분할 JS 생성·SEO 구조화 데이터 동기화·전수 검증 스크립트
- `PROMO_KIT.md`, `promo_images/` — 소셜 미디어·블로그 홍보 문구 및 1080×1080 카드 이미지
- `AUTOPILOT_LOG.md` — 자율 운영 작업 기록

## 새 테스트 추가 및 검증
1. `data/tests.json`에 8문항·4유형 테스트 블록 추가
2. `public/<id>.html` 생성 및 `public/index.html`, `public/sitemap.xml` 등록
3. `node scripts/sync_site.js <버전>` 실행으로 분할 JS·SEO·무결성 일괄 검증
4. `main` 브랜치에 푸시하면 `.github/workflows/pages.yml`이 자동 배포

## 애드센스 신청 전 체크리스트
- [ ] `public/privacy.html`, `public/terms.html`에 실제 운영자 이메일 기입
- [ ] 구글 서치콘솔·네이버 서치어드바이저에 `sitemap.xml` 등록
- [ ] 애드센스 신청 → 승인 후 `index.html`의 `#ad-home-bottom` 및 `app.js`의 `#ad-result-bottom`에 광고 코드 삽입
