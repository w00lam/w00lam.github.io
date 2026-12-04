윤문 A등급 자체 점검 기록

- 장르: 기술 학습 블로그
- 대상: 2026-12-04 ReAct Agent·Retriever Tool·Scratchpad·ConversationManager·Gradio 메시지 형식 TIL
- 적용 원칙: 2026-12-03 게시글의 Front Matter, 제목 — 설명 형식, 번호형 섹션, 코드 블록, 관련 글·참고 자료 구조를 유지
- 사실성 기준: Ch03 Notebook의 파일명, 도구 이름, 정규식, max_iters, 단일·복합 질문의 저장 실행 로그를 확인해 반영하고, 확인하지 않은 실행 환경의 Gradio 버전과 오류 메시지는 단정하지 않음
- 윤문 방향: 번역투와 기계적인 연결어를 줄이고, LLM의 출력·Python 도구 실행·Observation의 책임을 분리해 사람이 쓴 학습 기록의 리듬으로 정리
- 자체검증: 고유명사·수치·날짜·코드 보존 / 기술 블로그 장르 유지 / 격식체 유지 / S1 표현 및 과장된 경험 서술 점검 / 실제 자료 링크 확인 / 시각화의 교육용 예시 구분
- 등급: A — S1 잔존 표현을 점검했고, 기술적 사실과 코드·로그를 보존하면서 설명형 문장을 과도하게 바꾸지 않았다. 신규 작성 원고이므로 기존 원문 대비 변경률은 산정하지 않음.

주요 윤문 하이라이트:

- Action 문자열 자체가 검색을 실행하는 것이 아니라 애플리케이션이 tool_map에서 도구를 찾아 실행한다는 문장으로 책임 경계를 분명히 함.
- scratchpad는 현재 실행에서 초기화되고 chat_history는 다음 요청에도 남는다는 생명주기 차이를 짧은 정의와 코드로 연결함.
- 어제의 튜플 오류를 특정 버전이나 오류 메시지로 확대하지 않고, Ch02의 UI 반환 대상과 Ch03의 내부 기록 대상을 비교함.
- 시각화의 고정 단계와 실제 LLM 실행 결과를 구분하고, Scratchpad·대화 기록은 내부 스크롤과 공통 높이 측정으로 표시함.

구현 및 검증 기록:

- 게시글: _posts/2026-12-04-ReAct-Agent-도구-선택과-실행-결과로-이어지는-반복-루프.md
- 시각화: RAG와 ReAct 비교, ReAct 실행 루프, 내부 대화 기록과 Gradio history 비교
- 재사용 코드: 기존 rag-visualization.html, rag-visualization.js, _rag-visualization.scss, interactive-layout.js
- 연결한 이전 TIL: /posts/rag-pdf-chatbot/
- 참고 Notebook: Ch03과 Ch02 원문 및 저장 출력 확인
- 브라우저 검증: 사용자 요청에 따라 생략
- 정적 검증: `node --check assets/js/rag-visualization.js`, 새 SCSS stylelint, Jekyll build 통과

<!-- HUMANIZE-SUMMARY original/polished: 신규 작성 원고라 변경률 산정 불가; 자체검증 6/6; 등급 A -->
