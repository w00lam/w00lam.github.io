# 윤문 A등급 자체 점검 기록

- 장르: 기술 학습 블로그
- 대상: 2026-12-07 Gemini Enterprise·기업 데이터·AI Agent·권한 기반 검색 TIL
- 게시글: `_posts/2026-12-07-Gemini-Enterprise-기업-데이터와-AI-Agent는-어떻게-연결될까.md`
- 적용 원칙: 2026-12-03·2026-12-04 TIL의 Front Matter, 제목 — 설명 형식, 번호형 섹션, 표·코드 블록, 관련 글·참고 자료 구조를 유지
- 사실성 기준: 사용자가 제공한 학습 범위를 바탕으로 작성하고, Gemini Enterprise의 구성 요소·Connector와 Data Store·Data Federation과 Data Ingestion·Identity Provider·IAM 접근 제어는 공개 Google Cloud 문서로 교차 확인
- 제외 사항: 회사 내부 정보, 교육 계정 정보, 실제 기업 데이터와 개인정보, 확인하지 않은 API 코드·실행 결과, 공개되지 않은 내부 구현 추측
- 윤문 방향: 번역투와 기계적인 연결어를 줄이고, 데이터 연결·검색·권한·Agent 실행의 책임 경계를 기술 블로그 문체로 분명히 정리
- 자체검증: 고유명사·수치·날짜·인용·기술 용어 보존 / 기술 블로그 장르 유지 / 격식체 유지 / S1 표현과 과장된 경험 서술 점검 / 확인한 게시글·공식 자료만 연결 / 시각화의 교육용 예시 구분 — 6/6 통과
- 등급: A — 잔존 S1 핵심 패턴 없음, S2 수준의 기계적 표현을 최소화했고, 내용 추가 없이 개념 간 경계와 권한 모델을 자연스럽게 다듬었다. 신규 작성 원고라 기존 원문 대비 변경률은 산정하지 않았다.

## 구현 및 검증 기록

- 시각화 1: 기업 데이터 통합 구조 — Data Source, Data Connector, Data Store, Gemini Enterprise App, User
- 시각화 2: 쿼리 처리 과정 — Query Input, Intelligent Routing, Agent Selection, Search·Agent Invocation, Output Generation
- 시각화 3: 사용자별 데이터 접근 권한 — Domingo와 설명용 가상 전체 접근 사용자 비교
- 재사용 코드: 기존 `rag-visualization.html`, `rag-visualization.js`, `_rag-visualization.scss`, `interactive-layout.js`
- 연결한 이전 TIL: `/posts/rag-pdf-chatbot/`, `/posts/react-agent/`, `/posts/rag-search-not-generation/`
- `node --check assets/js/rag-visualization.js`: 통과
- `npm run lint:js`: 통과
- `npx stylelint _sass/components/_rag-visualization.scss`: 통과
- `bundle exec jekyll build`: 통과. 기존 Sass deprecation 및 tag destination conflict 경고는 있었으나 빌드는 완료됐다.
- 생성 페이지: `_site/posts/gemini-enterprise/index.html`에 게시글과 세 시각화 마크업 포함 확인
- 브라우저 상호작용: 로컬 서버를 띄웠으나 CUA 브라우저 런타임에서 로컬 주소 연결이 시간 초과되어 실제 모바일·PC 클릭 검증은 완료하지 못했다.

## 변경 하이라이트

- 일반 LLM 챗봇과 기업용 AI 플랫폼의 차이를 모델 성능이 아니라 데이터 연결·검색·권한·업무 실행의 책임으로 구분했다.
- Data Connector와 Data Store를 고정된 물리 시스템으로 단정하지 않고 Data Federation과 Data Ingestion에 따른 차이를 설명했다.
- Intelligent Routing과 Agent Selection, RAG와 Grounding, Authentication과 Authorization을 각각 다른 책임으로 나누었다.
- 권한 없는 데이터를 최종 답변에서만 숨기는 방식의 한계를 설명하고, 검색과 context 단계부터 권한을 반영해야 한다는 일반 설계 원칙을 정리했다.

<!-- HUMANIZE-SUMMARY original/polished: 신규 작성 원고라 변경률 산정 불가; category counts: D-1 0→0, A-7 0→0, A-8 0→0, C-7 1→0, H-1 0→0, I-4 0→0; 자체검증 6/6; 등급 A; 주요 변경: 기계적 결론어와 권고형 종결을 평서형으로 정리하고, 권한·검색·Agent의 책임 경계를 분명히 함. -->
