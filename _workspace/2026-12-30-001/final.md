---
title: "Agent Search — 검색과 추천에 App과 Data Store를 어떻게 연결할까?"
date: 2026-12-30
categories: [TIL, AI, Backend]
tags: [Agent Search, Google Cloud, Data Store, RAG, Semantic Search, SDK, ADK, TIL, Backend]
permalink: /posts/agent-search-app-data-store/
---

“주문한 상품의 배송 기간은 얼마나 걸리나요?”

쇼핑몰 고객센터에는 배송 안내 페이지가 있다. 상품 상세 화면에는 상품명과 가격이 나온다. 배송 정책은 PDF 한 부로 관리한다. 양쪽 검색창에서 이 PDF를 찾으려면 파일도 두 벌로 관리해야 할까?

[어제](/posts/rag-alloydb-gemini/)는 AlloyDB에서 취소 규정을 찾아 Gemini에 건네는 과정을 공부했다. 오늘은 Google Cloud의 생성형 AI 기반 웹사이트 현대화 교육에서 **Agent Search**로 검색과 추천을 구성하는 법을 배웠다. 퀴즈에서 물어본 건 App과 Data Store를 어떻게 연결하느냐였다.

## 1. 검색창에 아무것도 입력하지 않았다면

해외 고객이 번역된 상품 소개를 읽는다. 원하는 상품은 대화형 검색으로 찾는다. 사이즈가 애매하면 가상 에이전트에게 물어본다. 결제할 때는 취향에 맞는 상품을 제안받거나 주문 절차를 안내받는다. 구매 후에는 FAQ에서 배송 기간을 확인한다.

교육에서는 이 과정을 인지(Awareness), 탐색(Discovery), 참여(Engagement), 전환(Conversion), 유지(Retention)로 나눴다. 소개 글을 쓰고 현지 언어로 옮기는 일은 Content Generation, 검색과 추천은 Website Navigation, 고객이 직접 궁금증을 푸는 일은 Self Service에 해당한다.

탐색 단계에서 고객이 배송 기간을 입력하면 **Search App**이 그 질문에 맞는 결과를 찾는다. 검색창이 비어 있어도 상품 아래에 함께 볼 만한 상품이 뜰 수 있다. **Recommendation App**은 지금 보는 상품이나 이전에 둘러본 기록을 참고해 다음에 볼 만한 상품을 고른다. 같은 화면에 두 기능을 함께 둘 수 있다.

Agent Search는 자체 데이터로 검색과 추천을 구성하는 Google Cloud의 관리형 서비스다. 일반 웹사이트나 자체 자료에는 Custom Search와 Custom Recommendation을 쓴다. 영상, 뉴스, 음악을 다루는 Media Search와 Media Recommendation에는 제목과 콘텐츠 주소, 재생 시간 등 미디어에 맞춘 구조화된 스키마가 필요하다.

## 2. 배송 정책 PDF는 어디에 둘까?

Cloud Storage에 배송 정책 PDF를 올렸다고 해 보자. 파일이 있는 곳은 Cloud Storage다. Agent Search에서 검색과 추천에 쓸 자료를 관리하는 곳은 **Data Store**다. 자료를 가져오면 Data Store 안에 **Document**가 하나 이상 생긴다. 무엇을 한 건으로 볼지는 데이터 유형에 따라 달라진다.

| 데이터 유형 | 원본 예시 | Document 한 건 |
| --- | --- | --- |
| Structured Data | BigQuery 상품 테이블이나 Cloud Storage의 JSON 파일 | 정해진 필드에 맞춰 쓴 상품 한 행 또는 JSON 레코드 하나 |
| Unstructured Data | Cloud Storage의 PDF, HTML, TXT 파일 | 배송 조건을 본문에 적은 정책 문서 하나 |
| Website Data | 수집할 공개 웹사이트의 URL 패턴 | 패턴에 해당하는 배송 안내 페이지 하나 |

HTML도 파일로 가져오면 비정형 문서다. 같은 내용을 웹사이트에 게시하고 URL을 지정해 수집하면 웹페이지 한 건으로 다룬다.

고객이 검색창에 질문을 입력하면 쇼핑몰이 **Search App**에 요청을 보낸다. App은 연결된 Data Store에서 자료를 찾는다. 검색을 어떻게 할지, 결과를 어떤 형태로 보여 줄지도 App에서 설정한다. 고객이 질문할 때마다 Cloud Storage에서 PDF를 새로 가져와 등록하는 건 아니다.

## 3. 검색창 두 곳에서 PDF 한 부를 쓰려면

고객센터의 Custom Search App A에는 배송 안내 페이지와 정책 PDF를 연결한다. 상품 화면의 Custom Search App B에는 정책 PDF와 상품 목록이 필요하다. 데이터 유형별로 Data Store를 세 개 만들면 PDF를 담은 한 곳을 두 App이 공유한다.

App 하나가 여러 Data Store를 검색한다. 반대로 Data Store 하나에 연결된 App도 여럿이다. **Custom Search는 다대다**다. 여러 저장소를 한꺼번에 검색하려면(Blended Search) App을 만들 때부터 두 개 이상을 연결한다. 이 예시처럼 웹사이트를 포함하려면 고급 웹사이트 색인 생성도 켜야 한다.

퀴즈를 정리할 때는 Custom Recommendation도 다대다로 적었다. [공식 문서](https://docs.cloud.google.com/generative-ai-app-builder/docs/create-datastore-ingest)에는 **Custom Recommendation은 일대일**로 나온다. Custom이라는 이름만 보고 검색과 추천에 같은 규칙을 적용하면 안 된다.

**Media는 App에서 Data Store 쪽으로 다대일**이다. 영상 검색용 App과 다음 영상 추천용 App은 같은 Media Data Store를 함께 쓴다. 각 App에서 연결할 수 있는 Media Data Store는 하나다.

{% include interactive/search-stores.html %}

## 4. 검색 결과에 배송 안내가 뜨면 답변도 나올까?

Google Cloud 프로젝트를 준비한다. 원본이 어디에 있는지에 따라 데이터 소스를 고르고 유형별로 Data Store를 만들어 자료를 가져온다. 이 예시에서는 세 곳을 모두 검색할 새 Custom Search App을 만들면서 세 Data Store를 선택한다.

**Field Settings**에서는 구조화된 데이터의 필드와 문서 메타데이터를 검색에 어떻게 쓸지 정한다. 상품명으로 검색하고 싶다면 상품명 필드가 검색 대상인지 본다. 검색 결과에 상품 코드를 표시하려면 그 필드를 결과로 돌려받도록 설정했는지도 확인한다.

미리보기에서 “언제쯤 받아 볼 수 있나요?”라고 물어보자. 질문에 배송이라는 말이 없어도 배송 안내를 찾는 데 시맨틱 검색이 쓰인다. 이때 안내 페이지와 PDF 링크만 보여 줘도 검색 결과다.

생성형 AI 답변 기능을 켜면 찾은 문서에서 배송 조건을 읽어 출처와 함께 답을 제시할 수도 있다. 질문마다 답변이 나오는 건 아니다. 아래는 배송 기간과 결과를 가정한 예시다.

{% include interactive/context.html kind='shipping' %}

## 5. WeatherClient에 넘긴 키는 누구의 키일까?

결과를 확인한 뒤에는 웹사이트에 검색 위젯을 붙이거나 애플리케이션에서 API를 호출한다. 연동 방법을 공부하다가 SDK의 뜻을 다시 찾아봤다. 아래 코드는 **가상의 날씨 SDK**를 사용한 설명용 예제다.

```python
from weather_sdk import WeatherClient

client = WeatherClient(api_key="API_KEY")

weather = client.get_weather(city="Seoul")

print(weather)
```

“여기서 API 키는 WeatherClient의 API인가?”

**API**는 다른 소프트웨어의 기능을 호출하는 방법을 정한 인터페이스다. **SDK**는 개발에 쓰는 라이브러리와 문서, 예제 등을 모은 도구 모음이다. 여기서 `weather_sdk`는 패키지 이름이다. 이 SDK가 제공하는 클라이언트 클래스가 `WeatherClient`다. 서울 날씨를 요청하는 메서드가 `get_weather()`다.

`API_KEY` 자리에는 외부 날씨 서비스가 요청을 식별하거나 인증할 때 쓸 키가 들어간다. 키 자체가 API인 것도, 클래스 사용을 허가받는 것도 아니다. 클라이언트는 메서드 호출을 받으면 이 키를 전달해 날씨 서비스의 API를 호출하도록 구현할 수 있다. 실제 Agent Search 연동 시에는 해당 API의 인증 방식을 따로 확인해야 한다.

[ADK 에이전트 개발 글](/posts/adk-agent-development-cycle/)에 나온 **ADK**는 Agent Development Kit의 약자다. Google ADK는 AI 에이전트를 만들고 도구를 연결하는 개발 프레임워크다.

## 6. 배송 기간은 언제부터 셀까?

검색 기능을 직접 만든다면 자료를 수집하고 색인을 구성한 뒤 요청을 받아 결과를 돌려주는 코드까지 작성하고 운영해야 한다. Agent Search가 색인과 검색을 맡으면 운영 부담이 줄어든다. 그래도 어떤 자료를 어떤 스키마로 가져와 어느 App에 연결할지는 개발자가 정한다.

가령 배송 안내에 영업일 기준 2~3일이라고 적혀 있다. PDF에는 출고일 기준이라는 조건이 있다고 하자. 검색 결과에 PDF가 빠졌다면 App에 연결한 Data Store와 검색 결과부터 살펴본다. PDF까지 찾았는데 LLM이 주문일 기준이라고 답했다면 답변과 출처를 대조해 봐야 한다.

[어제 배운 RAG와 Grounding](/posts/rag-alloydb-gemini/)을 오늘 예시에 대입해 봤다. 시맨틱 검색으로 정책 문서를 찾고 LLM이 그 문서를 읽어 답하는 과정이 RAG다. 답변의 **출고일 기준**이라는 표현을 PDF의 문구에 근거해 쓰는 게 Grounding이다. SDK로 LLM API를 호출하는 코드는 짧아도 그 한 줄의 근거를 찾으려면 먼저 검색할 곳을 정해야 한다. 처음 질문으로 돌아가면 PDF는 한 부면 된다. 그 문서를 담은 Data Store를 두 Search App이 공유하면 된다.

## 참고 자료

- [Introduction to custom search](https://docs.cloud.google.com/generative-ai-app-builder/docs/about-generic-search) — 검색 결과와 답변 생성, 필드 설정을 확인했다.
- [About apps and data stores](https://docs.cloud.google.com/generative-ai-app-builder/docs/create-datastore-ingest) — 데이터 유형과 Document의 단위, App별 연결 제약을 확인했다.
- [Introduction to media search and recommendations](https://docs.cloud.google.com/generative-ai-app-builder/docs/about-media) — 미디어 검색과 추천에 필요한 스키마를 살펴봤다.

<!-- HUMANIZE-SUMMARY
원본 글자수 5418
윤문본 글자수 5509
변경률 11.70% (Front Matter·참고 자료 제외, 공백 단위 단어 비교, SequenceMatcher, autojunk=False)
탐지 건수 A-1 2→0, A-2 6→0, C-11 8→0, A-10 '수 있다.' 종결 7→3 (가능성을 나타내는 용례 포함)
자체검증 6/6 통과 (고유명사·수치·날짜·인용, 변경률, 장르, 문체, S1 잔존, 인공 표현)
등급 A — 자체 평가에서 S1 잔존 0건, S2 잔존 2건 이하, 변경률 10~25% 범위
- Gemini에 건네는 과정에 대해 공부했다. → Gemini에 건네는 과정을 공부했다.
- 대화형 검색을 통해 원하는 상품을 찾는다. → 원하는 상품은 대화형 검색으로 찾는다.
- Agent Search를 통해 이 부담을 덜 수 있다. → Agent Search가 색인과 검색을 맡으면 운영 부담이 줄어든다.
-->
