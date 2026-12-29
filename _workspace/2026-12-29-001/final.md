---
title: "RAG — AlloyDB와 Gemini는 바뀐 취소 규정을 어떻게 찾아 답할까?"
date: 2026-12-29
categories: [TIL, AI, Backend]
tags: [RAG, AlloyDB, Gemini, MCP Toolbox, pgvector, Semantic Search, Google Cloud, TIL, Backend]
permalink: /posts/rag-alloydb-gemini/
---

“결제한 상품을 취소하고 싶어.”

어제까지는 발송 전이면 주문을 취소할 수 있었다. 오늘부터는 배송 준비에 들어가면 취소할 수 없다. 쇼핑몰은 안내문을 고쳤다. 마침 이 고객의 주문도 배송 준비에 들어갔다. 챗봇에 최신 규정을 따르라고 한 줄 더 적어 주면 이제 취소가 어렵다고 답할까?

오전에는 Google Skills for Partners에서 생성형 AI와 프롬프트 설계를 공부했다. 오후에 응답 정확도를 높이는 방법을 고르는 문제를 풀었는데 Agent Search를 선택하지 않아 틀렸다. 어떻게 물어볼지만 생각하다가 정작 모델이 오늘 바뀐 규정을 어디서 읽을지는 놓쳤다.

오늘은 가상의 쇼핑몰을 예로 들어 AlloyDB와 Gemini로 검색 증강 생성(RAG)을 어떻게 구성하는지 정리했다. 글 뒷부분에서는 CBL529 실습 명령어를 읽으며 앱과 DB를 어떻게 연결하는지 짚어 봤다. 직접 배포하거나 응답을 확인하지는 않았다.

## 1. 검색할 데이터와 학습할 데이터

Foundation Model의 학습 자료는 불완전하다. 어제 규정만 남아 있을 수도 있고 내부 안내문이라면 처음부터 빠졌을 수도 있다. 그럴듯한 오답을 내놓는 환각이나 유해한 출력도 문제다. 유해한 응답을 걸러 내는 데는 Guardrails를 쓴다. 쇼핑몰마다 모델을 새로 만들고 학습시키려면 비용도 많이 든다.

**Fine-tuning**은 특정 업무에 맞게 모델을 더 학습시켜 파라미터를 조정한다. **Grounding**은 모델이 확인 가능한 자료를 근거로 답하도록 하는 접근이다. 오늘 공부한 RAG는 그중 한 방법이다. 질문이 들어오면 외부에서 규정을 찾아 그 내용을 질문과 함께 모델에 전달한다. 이때 생성 모델의 파라미터는 그대로다.

[데이터 커넥터 글](/posts/gemini-enterprise-connectors/)에서 살펴본 Data Store에 기업 내부 자료를 연결해 두면 Agent Search로 검색할 수 있다. RAG 확인 문제에서도 이 저장소가 나왔다. 저장 대상에 해당하지 않는 항목으로 Structured Data를 골랐다가 틀렸다.

상품 목록처럼 열이 정해진 **Structured Data**도 검색 대상이다. 안내문 파일은 Unstructured Data에, 고객센터 웹페이지는 Website Data에 해당한다. 정답은 **Training Data**였다. 이건 모델 학습에 쓰는 자료를 가리킨다. 안내문을 검색 목록에 올렸다고 모델이 그 내용을 새로 학습하지는 않는다.

여덟 문제 중 일곱 문제를 맞혔다. 87.5%로 합격 기준인 80%를 넘겼는데 다시 읽어 본 건 틀린 첫 문제였다.

## 2. 결제 수단 안내도 검색되는 이유

질문에서 결제, 상품, 취소를 뽑고 제목에 한 단어라도 들어 있으면 검색한다고 해 보자. 결제 수단 등록 방법도 결과에 남는다. 키워드 검색에서도 형태소를 분석하거나 동의어를 적용하면 결과가 달라진다.

**시맨틱 검색(Semantic Search)**은 표현이 달라도 사용자의 의도와 의미가 가까운 자료를 찾는다. 가령 고객이 주문을 물리고 싶다고 써도 취소 안내를 찾는 식이다. 이를 구현하는 대표적인 방법이 **벡터 검색(Vector Search)**이다.

[PDF 챗봇 글](/posts/rag-pdf-chatbot/)에서 문단을 임베딩 모델에 넣어 의미를 숫자 벡터로 표현했다. 질문도 벡터로 바꾼 뒤 문단 벡터와 얼마나 가까운지 거리나 유사도로 비교한다. 두 벡터를 같은 공간에서 비교하려면 모델과 출력 차원이 호환돼야 한다. 모델에 따라 검색 목적에 맞게 문서용과 질문용 Task Type을 따로 지정하기도 한다.

문단이 많아지면 벡터 인덱스를 만들어 검색 시간을 줄인다. ANN(Approximate Nearest Neighbor)은 가까운 이웃을 근사해서 찾는다. 탐색 범위를 줄이면 빨라지는 대신 실제로 가장 가까운 문단을 놓칠 수도 있다. AlloyDB에서 이런 유사도 검색에 쓰는 기술 중 하나가 ScaNN이다.

{% include interactive/context.html kind='retrieval' %}

## 3. 안내문을 고칠 때와 질문이 들어올 때

Google Cloud 구성도에서 임베딩 모델이 두 번 눈에 띄었다. 안내문 한 건을 고친 뒤 고객 열 명이 질문하면 그때마다 문서를 다시 읽어서 벡터로 바꿔야 할까?

**Data Ingestion**은 안내문이 바뀔 때 시작한다. Cloud Storage에 새 파일을 올리면 Pub/Sub이 업로드 소식을 전한다. 이 구성에서는 이벤트를 받은 Cloud Run 함수가 원문을 읽고 문단을 나눈다. 임베딩 모델이 문단마다 벡터를 만들면 함수가 원문이나 원문을 찾을 참조 정보와 함께 AlloyDB에 저장한다.

**Serving**은 고객이 질문할 때 시작한다. 앱은 질문을 벡터로 바꾸고 AlloyDB에서 가까운 문단을 찾는다. 여기서 벡터의 역할은 끝난다. 앱이 Gemini에 보낼 입력(Augmented Prompt)에는 질문과 **검색한 문단의 원문**이 들어간다.

**Evaluation**에서는 답이 맞는지와 질문에 답했는지를 나눠 본다. 배송 준비 중에도 취소가 가능하다고 답하면 문의에는 맞지만 규정과 어긋난다. 결제 수단 등록 절차를 정확하게 설명해도 취소를 묻는 고객에게는 소용없다. 앞의 답은 사실 정확도(Factual Accuracy), 뒤의 답은 질문과의 관련성(Relevance)에서 문제가 된다.

학습 자료를 보면 나중에 분석할 수 있게 평가 결과를 BigQuery에 남긴다. 고객에게 답을 보내기 전에 매번 채점할 필요는 없다. 운영 중에는 Cloud Logging에서 처리 기록을 보고 Cloud Monitoring으로 오류와 지연 시간을 살핀다. 유해한 내용이 섞이지 않았는지도 Responsible AI checks로 점검한다.

{% include interactive/context.html kind='alloy' %}

## 4. 벡터로 정렬하고 원문을 꺼내기

AlloyDB는 PostgreSQL과 호환되는 관계형 데이터베이스 서비스다. pgvector와 호환되는 확장을 켜면 안내문 ID나 본문 같은 열 옆에 벡터도 저장할 수 있다. 이 구성이라면 벡터 전용 DB를 따로 운영할 필요가 없다.

```sql
CREATE EXTENSION vector;
```

이 SQL은 현재 데이터베이스에서 벡터 타입과 연산자를 쓸 수 있게 한다. 임베딩을 만들거나 인덱스를 생성하는 작업은 별도다. CBL529에서는 미리 만든 768차원 임베딩을 썼다. 출력 차원은 모델과 설정에 따라 달라진다.

아래는 검색 원리를 설명하려고 만든 SQL이다. 테이블 이름과 열 이름은 예시로 정했다.

```sql
SELECT content
FROM documents
ORDER BY embedding <=> :query_embedding
LIMIT 3;
```

`:query_embedding` 자리에 앱이 질문 벡터를 넣는다. `<=>`는 코사인 거리 연산자다. `ORDER BY`로 거리가 작은 순서대로 정렬하고 `LIMIT 3`으로 최대 세 건만 가져온다.

내가 다시 본 건 첫 줄의 **`SELECT content`**였다. 거리는 `embedding`으로 재지만 Gemini에 건넬 값은 안내문에 적힌 취소 조건이다.

## 5. 앱과 AlloyDB 사이에 Toolbox를 두는 이유

앞에서는 앱이 검색 시점을 정했다. DB에 직접 연결해 SQL을 실행해도 된다. CBL529에서는 MCP Toolbox for Databases가 DB 기능을 앱에서 호출할 수 있는 도구로 제공한다.

[ReAct Agent 글](/posts/react-agent/)에서처럼 Gemini가 도구를 고른다고 가정해 보자. 앱은 모델이 요청한 도구를 호출하고 MCP Toolbox는 도구에 정의한 조회를 AlloyDB에 요청한다. 실제 벡터 검색은 AlloyDB가 맡는다. 앱이 조회 결과를 Gemini에 넘기면 모델이 답을 쓴다. 인사만 건넨 고객에게도 규정을 검색할 이유는 없다.

아래는 일반적인 MCP 도구 호출 예시다. CBL529에서 매번 이 순서로 호출하는지는 확인하지 못했다.

{% include interactive/context.html kind='toolbox' %}

## 6. 실습 명령어를 실행 위치별로 나눠 보기

```bash
gcloud compute ssh app-vm --zone=us-central1-a
```

먼저 Compute Engine의 실습용 VM에 접속한다. `--zone`은 `app-vm`이 있는 영역을 지정한다. 앞에서 본 `CREATE EXTENSION vector;`는 VM 셸에서 실행하는 명령이 아니다. AlloyDB에 연결한 SQL 클라이언트에서 실행한다.

```bash
./toolbox --prebuilt alloydb-postgres &
python data/run_database_init.py
```

첫 줄은 AlloyDB용 사전 구성 도구로 Toolbox 서버를 띄운다. 끝에 `&`를 붙여 백그라운드에서 실행하고 같은 셸에서 다음 명령을 입력한다. 두 번째 줄은 실습용 데이터와 미리 만든 임베딩을 준비하는 초기화 스크립트다.

실습 자료에는 Toolbox를 Cloud Run에 배포하는 과정도 있었다. 아래는 인증 옵션만 남긴 발췌문이라 그대로 실행할 수 없다.

```bash
gcloud run deploy toolbox ... --no-allow-unauthenticated
```

인증하지 않은 호출을 허용하지 않는 설정이다. 앱이 서비스 계정으로 호출한다면 그 계정에 해당 서비스를 호출할 IAM 권한이 필요하다.

```bash
python run_app.py
```

VM에서 채팅 앱을 시작하는 명령이다. 이 앱이 질문을 받아 검색 도구와 Gemini를 연결한다. 그런데 브라우저에서는 8080으로 접속하고 앱은 8081에서 기다린다. 두 포트는 어디서 이어질까?

```bash
-L localhost:8080:localhost:8081
```

SSH 접속 명령의 옵션만 따로 떼어 냈다. `localhost`가 두 번 나온다. 왼쪽은 내 컴퓨터, 오른쪽은 SSH로 접속한 VM이다. 내 컴퓨터의 8080 포트로 접속하면 SSH 터널을 거쳐 VM의 `localhost:8081`에 닿는다.

## 7. 오늘도 발송 전까지 취소할 수 있다고 답한다면

오전에는 프롬프트 문장을 어떻게 고칠지 고민했다. 오후에 실습 명령어를 읽고 나니 먼저 확인하고 싶은 게 생겼다. 챗봇이 읽은 규정은 며칠 자였을까?

AlloyDB에 어제 문장이 남아 있다면 파일 업로드부터 수집 함수의 처리 기록까지 살펴볼 생각이다. 새 규정을 검색했다면 Gemini에 보낸 입력에도 그 문장이 있는지 대조해 보고 싶다. 올바른 문장을 읽고도 모델이 조건을 잘못 해석할 수 있으니 최종 답변까지 확인해야 한다.

여기까지 적고 첫 문장으로 돌아갔다. 주문이 배송 준비에 들어갔다는 건 내가 예시를 들면서 덧붙인 사정이다. 고객은 취소하고 싶다고만 했다. 취소 규정만 찾은 챗봇이라면 배송 준비 전까지 취소할 수 있다고 안내할 수는 있다. **이 주문을 지금 취소할 수 있는지** 답하려면 한 번 더 조회해야 한다. 그때는 안내문을 찾던 검색 도구와 달리 로그인한 고객의 주문만 읽을 수 있도록 백엔드에서 권한도 확인해야 한다.

## 참고 자료

- Google Skills for Partners — [Create Generative AI Apps on Google Cloud](https://www.skills.google/course_templates/1120) — 프롬프트 설계와 검색 증강 생성, 응답 평가를 공부했다.
- Google Skills for Partners — Build an LLM and RAG-based Chat Application with AlloyDB and Gemini Platform (CBL529) — 실습 명령어와 사전 생성 임베딩, Toolbox 배포 구성을 살펴봤다.
- [RAG infrastructure for generative AI using Agent Platform and AlloyDB for PostgreSQL](https://docs.cloud.google.com/architecture/rag-capable-gen-ai-app-using-vertex-ai) — 데이터 수집과 요청 처리, 평가가 각각 언제 시작되는지 확인했다.
- [What is AlloyDB AI](https://docs.cloud.google.com/alloydb/docs/ai/what-is-alloydb-ai) — PostgreSQL 벡터 검색과 ScaNN 인덱스를 살펴봤다.
- [Installing and Setting-up MCP Toolbox for Databases for your Gen AI & Agentic Applications on AlloyDB](https://codelabs.developers.google.com/genai-toolbox-for-alloydb) — CBL529와 별개로 코사인 거리 연산자와 도구 서버의 역할을 확인했다.

<!-- HUMANIZE-SUMMARY
원본 글자수 6751
윤문본 글자수 6716
변경률 16.72% (Front Matter·참고 자료 제외, 공백 단위 단어 비교, SequenceMatcher, autojunk=False)
구간별 검토 도입~3절 18.95%, 4~7절 14.21%
탐지 건수 A-1 7→0, A-2 4→0, C-11 7→0, I-1 2→0
자체검증 6/6 통과 (고유명사·수치·날짜·인용, 변경률, 장르, 문체, S1 잔존, 인공 표현)
등급 A — 자체 평가에서 S1 잔존 0건, S2 잔존 2건 이하, 변경률 10~25% 범위
- 프롬프트 설계에 대해 공부했다. → 프롬프트 설계를 공부했다.
- 추가 학습을 통해 모델의 파라미터를 조정하고, → 모델을 더 학습시켜 파라미터를 조정한다.
- Google Cloud 아키텍처를 보면서 임베딩 모델이 두 번 등장하는 이유에 대해 생각해 봤다. → Google Cloud 구성도에서 임베딩 모델이 두 번 눈에 띄었다.
- 정렬할 때는 embedding을 쓰고 읽어 오는 값은 content다. → 거리는 embedding으로 재지만 Gemini에 건넬 값은 안내문에 적힌 취소 조건이다.
-->
