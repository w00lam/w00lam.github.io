---
title: "Gemini Enterprise — 기업 데이터와 AI Agent는 어떻게 연결될까?"
date: 2026-12-07
categories: [TIL, AI, Backend]
tags: [Gemini Enterprise, Gemini Notebook, AI Agent, RAG, Grounding, Data Connector, Data Store, IAM, ACL, TIL, Backend]
permalink: /posts/gemini-enterprise/
---

어제는 [ReAct Agent — 도구 선택과 실행 결과로 이어지는 반복 루프](/posts/react-agent/)를 따라가며 LLM이 도구를 선택하고, 애플리케이션이 실행한 결과를 다시 판단에 사용하는 흐름을 정리했다. 그 전에는 [RAG와 PDF 챗봇 — 문서는 어떻게 검색 가능한 데이터가 될까?](/posts/rag-pdf-chatbot/)를 통해 문서가 검색 결과와 답변 근거로 연결되는 과정을 살펴봤다.

오늘은 Google Skills의 *Introduction to Gemini Enterprise* 교육을 배경으로 기업용 AI 플랫폼의 구조를 학습했다. 개인이 LLM에 질문하는 상황과 기업 내부 데이터를 활용해 업무를 지원하는 상황은 겉보기보다 다르다. 기업 데이터는 여러 시스템에 흩어져 있고, 사용자마다 볼 수 있는 데이터와 실행할 수 있는 작업도 다르기 때문이다.

이번 글에서는 Gemini Enterprise를 단순한 챗봇이 아니라 기업 데이터, 검색, 권한, Agent를 연결하는 플랫폼으로 바라본다. 교육 자료에서 확인한 개념과 공개된 Google Cloud 문서에서 확인한 내용을 구분하고, 공개되지 않은 내부 구현은 추측하지 않는다.

## 1. Gemini Enterprise를 챗봇과 구분하기

일반적인 LLM 챗봇은 사용자의 질문과 모델이 학습한 지식을 바탕으로 답변을 생성한다. 기업 환경에서는 여기에 몇 가지 책임이 더 붙는다. 최신 업무 데이터가 어디에 있는지 찾아야 하고, 사용자가 그 데이터를 볼 권한이 있는지도 확인할 필요가 있다. 답변만 만드는 것이 아니라 허용된 업무 시스템의 작업을 실행하는 경우도 있다.

| 구분 | 일반적인 LLM 챗봇 | 기업용 AI 플랫폼 |
| --- | --- | --- |
| 정보 출처 | 모델이 학습한 지식과 입력된 문맥 | 연결된 기업 데이터, 검색 결과, 모델 지식 |
| 질문 처리 | 질문을 해석하고 답변 생성 | 질문 해석, 검색 경로 결정, 필요한 Agent·도구 호출 |
| 데이터 연결 | 사용자가 별도로 붙여 넣는 경우가 많음 | CRM, ERP, 문서 저장소, 이메일 등과 연결 |
| 접근 제어 | 서비스 로그인 권한 중심 | 사용자·그룹·원본 데이터의 접근 권한 고려 |
| 결과 | 자연어 답변 | 답변, 출처, 요약, 지원되는 업무 작업 |

Google Cloud 문서에서 Gemini Enterprise의 App은 Data Store에 연결되어 검색 결과, 답변, Action을 제공하고, Agent는 특정 목적을 수행하기 위해 기업 데이터와 도구를 활용하는 애플리케이션으로 설명된다. 모델 하나의 성능만으로 플랫폼의 역할을 설명하기 어렵다.

Gemini Enterprise가 모든 업무를 자동으로 처리한다는 뜻도 아니다. 실제로 가능한 작업은 연결된 데이터 소스와 도구, 사용자의 권한, 관리자가 설정한 기능에 따라 달라진다.

## 2. Data Silo와 기업 데이터 접근 통합

기업 내부 데이터는 한 곳에 모여 있지 않다. 고객 정보는 CRM에, 재고와 주문은 ERP에, 생산 현황은 MES에, 업무 문서는 Cloud Storage나 협업 시스템에 있을 수 있다. 이메일과 데이터베이스도 별도의 검색 대상이 된다.

| 데이터 소스 | 주로 담기는 정보 | 검색이 어려워지는 이유 |
| --- | --- | --- |
| CRM | 고객, 영업 기회, 캠페인 | 고객·영업 업무 화면이 분리됨 |
| ERP | 주문, 재고, 자원 관리 | 업무 담당자와 조회 권한이 다름 |
| MES | 생산 실행, 제조 현황 | 현장 시스템의 데이터 형식이 다름 |
| Database | 서비스·업무 데이터 | 스키마와 조회 방식의 이해가 필요함 |
| Cloud Storage | 파일과 문서 | 파일명만으로 필요한 내용을 찾기 어려움 |
| 이메일·협업 시스템 | 대화, 회의록, 업무 요청 | 시간순 기록과 문서가 섞여 있음 |

이렇게 시스템별로 데이터가 분리된 상태를 Data Silo라고 부른다. 정보가 존재하지 않는 것이 아니라 필요한 사람이 필요한 맥락으로 한 번에 보기 어렵다는 문제다. 사용자가 여러 화면을 오가며 직접 정보를 모으거나, 서로 다른 시스템의 데이터를 복사해 임시 보고서를 만들면 업무 흐름이 느려지고 누락도 생긴다.

여기서 “통합”을 두 가지로 나눠 볼 필요가 있다.

1. 여러 데이터를 하나의 물리적 저장소로 이전하는 통합
2. 여러 데이터 소스에 대한 접근과 검색 화면을 하나로 묶는 통합

두 번째 방식도 기업 업무에서는 충분히 의미가 있다. Google Cloud 문서의 Connector와 Data Store 설명처럼 연결 방식에 따라 원본에서 직접 조회하는 Data Federation을 사용할 수도 있고, 데이터를 Gemini Enterprise 인덱스로 복사하는 Data Ingestion을 사용할 수도 있다. 검색 품질, 저장 공간, 처리 시간, 원본 데이터 정책이 달라지므로 모든 데이터를 하나의 데이터베이스로 옮긴다고 단정하면 안 된다.

아래 시각화는 여러 Data Source가 Connector와 Data Store를 거쳐 App에 연결되고, 사용자가 하나의 인터페이스에서 정보를 요청하는 논리적 구조를 보여 준다. Data Store가 항상 하나의 물리적 저장소라는 뜻은 아니다.

{% include interactive/rag-visualization.html kind='enterprise-architecture' %}

## 3. Gemini Enterprise의 구성 요소

### 3-1. Data Source

실제 정보가 존재하는 원본 시스템이다. CRM, ERP, 이메일, 문서 저장소, 데이터베이스 등이 여기에 해당한다. Data Source의 종류와 데이터 형식에 따라 연결 가능한 방식과 검색 단위가 달라진다.

### 3-2. Data Connector

Gemini Enterprise와 외부 데이터 소스를 연결하는 구성 요소다. 연결 대상에 접근하고, 필요한 데이터를 검색하거나 가져올 수 있도록 한다. 이 과정에는 인증 정보와 원본 시스템의 권한 설정이 함께 필요하다.

Connector를 단순한 네트워크 선으로만 보면 부족하다. 어떤 계정으로 원본에 접근하는지, 데이터를 색인하는지 직접 조회하는지, 원본의 권한 정보를 어떻게 반영하는지가 검색 결과에 영향을 준다.

### 3-3. Data Store

검색에 활용할 데이터와 검색 구조를 관리하는 논리적 구성 요소다. 공식 문서에서는 Data Source가 지원하는 엔터티 유형에 따라 별도의 Data Store가 만들어질 수 있다고 설명한다.

다만 Data Connector와 Data Store를 항상 완전히 독립된 물리적 시스템으로 이해할 필요는 없다. Connector가 데이터를 연결하는 역할이라면 Data Store는 그 데이터가 검색에 사용되는 구조와 범위를 설명하는 개념에 가깝다. 연결 방식이 Data Federation인지 Data Ingestion인지에 따라 실제 데이터 복제 여부도 달라진다.

### 3-4. App

사용자가 검색 결과, 답변, Action, Agent를 이용하는 애플리케이션이다. Gemini Enterprise App은 연결된 Data Store의 데이터를 사용해야 검색과 답변을 제공할 수 있다. 여러 Data Store를 하나의 App에 연결하는 blended search도 이 관계에서 이해할 수 있다.

### 3-5. AI Agent

특정 목적을 달성하기 위해 필요한 정보와 도구를 활용하는 애플리케이션이다. 여러 단계를 거쳐 정보를 분석하거나, 연결된 업무 시스템의 지원되는 작업을 수행할 수 있다.

이때 Agent가 모든 외부 시스템을 마음대로 수정하는 것은 아니다. 등록된 도구와 Action, 사용자 권한, 애플리케이션 설정이 실제 실행 범위를 제한한다. 이 차이를 생략하면 “Agent가 알아서 업무를 끝낸다”는 식으로 과장하기 쉽다.

## 4. 사용자의 질문은 어떤 경로로 처리될까

교육 자료에서 학습한 흐름은 기업용 AI 플랫폼의 개념적 처리 단계로 다음과 같이 표현할 수 있다.

```text
Query Input
    → Intelligent Routing
    → Agent Selection
    → Query Rewrite / Agent Invocation / Search
    → Output Generation
```

### 4-1. Query Input

사용자가 자연어로 질문하거나 업무를 요청한다. 이전 대화의 맥락이 필요하면 애플리케이션이 대화 기록을 함께 전달해 요청의 의미를 보완할 수 있다.

예시 질문은 다음과 같다.

> 지난 분기 고객별 매출과 관련 영업 자료를 정리해 줘.

이 질문은 숫자 데이터와 문서 자료를 함께 요구할 수 있다. 실제 기업 데이터를 사용하지 않는 설명용 가상 요청이다.

### 4-2. Intelligent Routing

요청의 목적과 특징을 보고 처리 경로를 정한다. 단순한 정보 검색인지, 특정 Agent가 필요한지, 여러 데이터 소스를 조합해야 하는지를 판단하는 개념적인 단계다.

Routing은 “어떤 종류의 처리가 필요한가”를 정하는 역할이다. 아직 특정 Agent 하나를 실행했다는 의미는 아니다.

### 4-3. Agent Selection

요청을 처리하는 데 적합한 Agent가 필요하면 해당 Agent를 선택한다. 예를 들어 영업 자료를 정리하는 Agent나 환불 업무를 지원하는 Agent가 연결되어 있을 수 있다.

Intelligent Routing이 처리 경로를 결정한다면, Agent Selection은 그 경로에서 사용할 구체적인 Agent를 고르는 단계다. 두 표현을 같은 뜻으로 사용하면 요청 분류와 실행 주체의 차이가 흐려진다.

### 4-4. Query Rewrite, Agent Invocation, Search

요청에 따라 검색에 적합한 질의로 바꾸거나, Agent와 검색 기능을 호출한다. 이때 검색 대상은 정형 비공개 데이터, 비정형 비공개 데이터, 공개 데이터처럼 나눠 볼 수 있다.

고객 데이터베이스의 매출 정보와 이메일·회의록·PDF 문서를 함께 참고할 수도 있다. 단, 실제로 검색되는 범위는 연결된 데이터 소스와 사용자에게 허용된 권한 안으로 제한된다.

### 4-5. Output Generation

검색 결과나 Agent의 처리 결과를 바탕으로 답변, 요약, 출처, 업무 수행 단계 등의 결과를 만든다. 검색과 Agent 호출이 모든 요청에서 같은 순서로 실행되는 것은 아니다. 한 단계가 생략될 수도 있고, 여러 단계가 반복되거나 조합될 수도 있다.

다음 시각화는 이 흐름을 고정된 내부 로그가 아니라 교육용 예시로 표현한다. 단계마다 현재 처리 중인 구성 요소와 데이터 상태를 바꿔 볼 수 있다.

{% include interactive/rag-visualization.html kind='enterprise-query' %}

이 시각화의 단계는 Gemini Enterprise의 공개되지 않은 실제 내부 구현을 재현한 것이 아니다. 교육 자료에서 설명한 개념을 질문 처리 흐름으로 단순화한 모델이다.

## 5. Grounding과 RAG는 어떻게 연결될까

이전 글에서 RAG는 Retrieval, Augmentation, Generation이 연결된 구조라고 정리했다. 문서나 데이터에서 관련 내용을 검색하고, 검색 결과를 생성 과정의 문맥으로 넣어 답변을 만드는 방식이다.

Grounding은 답변이 관련 데이터나 확인 가능한 근거에 기반하도록 만드는 개념이다. RAG는 Grounding을 구현하는 한 가지 방법이 될 수 있지만 두 용어가 완전히 같은 뜻은 아니다.

| 개념 | 의미 |
| --- | --- |
| RAG | 외부 정보를 검색해 생성 입력에 활용하는 처리 방식 |
| Grounding | 답변이 관련 근거에 기반하도록 하는 목표와 개념 |
| Citation | 답변에 활용한 출처를 사용자가 확인할 수 있게 제공하는 정보 |

출처가 붙었다고 답변이 자동으로 정확해지는 것은 아니다. 출처의 실제 내용과 생성된 문장이 맞는지, 여러 자료를 한 문장으로 합치는 과정에서 의미가 바뀌지 않았는지 확인할 필요가 있다.

Gemini Enterprise는 기업 데이터 검색과 답변 생성만 제공하는 것이 아니라, 연결된 Agent와 Action을 통해 지원되는 업무를 수행하는 플랫폼으로 확장된다. RAG가 검색과 생성의 관계를 설명한다면, 기업용 AI 플랫폼은 여기에 데이터 연결, 사용자 권한, 도구 실행이라는 운영 경계를 더한다.

## 6. AI Agent와 No-code Agent

Custom Agent를 구성할 때는 최소한 다음 요소를 생각할 수 있다.

| 요소 | 확인할 내용 |
| --- | --- |
| Name | 어떤 업무를 담당하는 Agent인지 드러나는 이름인가 |
| Goal | Agent가 달성해야 할 목적이 분명한가 |
| Instructions | 질문을 분류하고 답변하거나 작업할 규칙이 있는가 |
| Knowledge | 필요한 사내 문서와 데이터가 연결되어 있는가 |

Agent 구성은 다음처럼 반복되는 작업에 가깝다.

```text
목적 정의
    → 필요한 데이터 연결
    → 지시 사항 설정
    → 실행 결과 확인
    → 지시 사항과 구성 개선
```

사내 매뉴얼을 바탕으로 온보딩 질문에 답하는 Agent를 만든다고 하자. 목적을 “모든 질문에 답한다”로 넓게 잡으면 답변 범위를 통제하기 어렵다. 어떤 문서를 근거로 삼을지, 근거가 없을 때 어떻게 답할지, 실제 작업을 수행할 수 있는지까지 Instructions와 Knowledge에 함께 적어야 한다.

No-code 방식은 Agent를 구성할 때 직접 작성해야 하는 코드의 양을 줄여 준다. 그렇다고 데이터 연결, 권한 설정, 업무 규칙 정의, 결과 검증까지 사라지는 것은 아니다. 화면에서 몇 가지 항목을 설정하는 일과 운영 가능한 업무 흐름을 만드는 일은 다르다.

교육 자료에서 확인한 Pre-built Agent, Specialized Agent, Agent-to-Agent 협업은 Agent를 재사용하고 역할별로 나누는 방식으로 이해했다. 이전에 학습한 ReAct Agent와도 공통점이 있다. 필요한 도구를 선택하고 실행 결과를 다음 판단에 활용한다는 점이다. 다만 Gemini Enterprise의 내부 Agent가 반드시 ReAct 패턴으로 구현됐다고 단정할 수는 없다.

## 7. Gemini Enterprise와 Gemini Notebook

두 기능은 모두 자료를 활용하지만 질문의 중심이 다르다.

| 구분 | Gemini Enterprise | Gemini Notebook |
| --- | --- | --- |
| 초점 | Search & Act | Understand & Learn |
| 자료 범위 | 연결된 기업 데이터와 업무 시스템 | 사용자가 선택한 자료 묶음 |
| 주요 작업 | 검색, 답변, Agent 기반 업무 지원 | 문서 분석, 요약, 자료 간 관계 파악 |
| 출처 확인 | 기업 데이터 기반 답변의 근거 확인 | 선택한 문서와 답변의 대응 관계 확인 |
| 예시 | CRM·재고 정보를 활용한 환불 업무 지원 | HR 온보딩 가이드 여러 문서 분석 |

Gemini Enterprise의 사례로는 CRM과 재고 정보를 활용한 환불 업무 지원, 영업 캠페인 Agent, IT 온보딩 자동화를 들 수 있다. Gemini Notebook은 HR 온보딩 가이드 분석, 경쟁사와 마케팅 자료 종합, 제품 로드맵 자료 분석처럼 선별한 자료를 이해하는 작업에 가까운 예시를 생각할 수 있다.

두 기능이 완전히 배타적인 것은 아니다. 기업 데이터를 검색하고 업무를 수행하는 쪽에 무게가 있는지, 사용자가 고른 자료를 비교·분석하는 쪽에 무게가 있는지로 구분하면 이해하기 쉽다.

## 8. Gemini Notebook 실습에서 확인한 것

오늘은 *Investment Analysis Q3* 실습을 통해 여러 자료를 한 번에 분석하는 과정을 확인했다. 교육 자료에서 사용한 자료는 재무제표, 경제 전망 자료, AI 헬스케어 시장 보고서였다.

실습에서 확인한 학습 포인트는 다음과 같다.

- 여러 출처의 자료를 한 맥락에서 종합하는 방식
- 특정 자료에 근거한 질문과 답변
- 자료 사이의 관계와 상관관계 분석
- 답변에 활용된 출처 확인
- 생성된 답변과 실제 문서 내용 비교

상관관계가 있다는 사실만으로 인과관계가 성립하지는 않는다. 여러 문서의 수치가 함께 움직인다고 해도 한쪽이 다른 쪽의 원인이라고 바로 결론 내릴 수 없다. Notebook이 자료를 비교해 주더라도, 분석 결과의 의미와 근거를 사람이 다시 확인해야 하는 이유다.

이번 실습에서 직접 확인하지 못한 시장 성장률이나 구체적인 수치, 실행 결과는 작성하지 않는다. 교육 자료에 안내된 내용과 내가 직접 수행해 확인한 결과를 나누어 기록하는 것도 학습 기록의 일부라고 생각했다.

## 9. 기업 환경에서의 인증과 접근 제어

기업용 AI에서 검색 기능만큼 중요한 부분이 사용자별 데이터 접근이다. 같은 App과 Data Store에 연결되어 있어도 모든 사용자가 같은 정보를 볼 수 있으면 안 된다.

### 9-1. Authentication과 Authorization

Authentication은 사용자가 누구인지 확인하는 인증이다. Authorization은 인증된 사용자가 특정 데이터나 기능에 접근할 수 있는지 확인하는 인가다.

Spring Security에서 로그인한 사용자를 식별하는 과정과 특정 API에 접근할 권한을 확인하는 과정이 나뉘는 것과 같은 구분이다. AI 서비스에서도 “누구인가”와 “무엇을 볼 수 있는가”를 따로 생각할 필요가 있다.

### 9-2. ACL과 권한 기반 검색

ACL(Access Control List)은 사용자나 그룹별로 접근 가능한 리소스를 정리하는 방식이다. 교육 자료의 Domingo 사례에서는 다음처럼 데이터 접근 범위가 나뉜다.

| 데이터 | Domingo의 접근 |
| --- | --- |
| Opportunities | 허용 |
| Segments | 허용 |
| Accounts | 제한 |
| Users | 제한 |

Accounts와 Users에는 개인 식별 정보(PII)가 포함되어 있어 Domingo가 접근할 수 없도록 설정된 사례다. 이것은 교육 자료에서 설정한 사용자별 권한 예시이지, 모든 기업에 같은 정책이 적용된다는 뜻은 아니다.

Google Cloud 문서는 Identity Provider를 통해 검색을 수행하는 최종 사용자를 식별하고, 결과로 반환되는 문서에 접근할 수 있는지 판단한다고 설명한다. 또 App과 Data Store 수준의 IAM 접근 제어를 별도로 구성할 수 있다. 애플리케이션이 기업 데이터에 연결되어 있다는 이유만으로 모든 사용자가 모든 문서를 조회할 수 있는 구조는 아니다.

### 9-3. 왜 답변 단계에서만 숨기면 안 될까

권한이 없는 데이터를 검색 결과와 LLM의 context에 넣은 뒤 최종 답변에서만 삭제하는 방식은 안전한 경계가 되기 어렵다. 모델 입력에 민감한 내용이 들어간 뒤에는 답변에 직접 등장하지 않더라도 요약, 추론, 표현 선택에 영향을 줄 수 있기 때문이다.

일반적인 기업용 RAG 설계에서는 검색 단계부터 사용자의 권한을 반영해 허용된 데이터만 결과와 context에 포함하는 것이 기본이다. 다만 Gemini Enterprise 내부에서 권한을 검사하는 정확한 순서나 구현 세부 사항은 공개 문서에 없는 내용을 추측하지 않는다.

아래 시각화는 Domingo와 설명용 가상 전체 접근 사용자를 선택해 권한에 따라 검색 결과와 AI 답변의 근거가 달라지는 모습을 보여 준다. 접근 제한 데이터의 실제 내용이나 개인 정보는 표시하지 않는다.

{% include interactive/rag-visualization.html kind='enterprise-access' %}

### 9-4. Google Cloud 보안의 범위

공식 문서에서 확인한 보안 관련 범위에는 사용자 인증과 IAM, VPC Service Controls, 암호화, 감사와 규정 준수 지원이 포함된다. GDPR이나 HIPAA 같은 규정 준수를 지원하는 기능이 있다고 해서 제품을 사용하는 것만으로 조직의 규정 준수가 자동으로 보장되는 것은 아니다.

실제 준수 여부는 조직의 데이터 처리 정책, 보존 기간, 사용자 권한, 운영 절차, 감사 체계와 함께 판단할 필요가 있다. 기술 기능과 조직의 운영 책임을 분리해서 볼 필요가 있다.

## 10. 백엔드 개발과 연결하기

기업용 AI 서비스는 LLM API를 호출하는 코드만으로 구성되지 않는다. 백엔드에서 익숙하게 보던 책임이 AI 요청 흐름에서도 다시 나타난다.

- 외부 시스템과 API 연결
- 데이터 검색과 결과 변환
- 사용자 인증
- 데이터 접근 권한 확인
- 요청 목적에 따른 처리 경로 결정
- Agent가 사용할 도구의 실행 권한 관리
- 검색 결과와 최종 응답 검증

일반적인 백엔드 서비스에서 API 호출 전에 사용자의 권한을 확인하는 것처럼, 기업용 AI에서도 검색과 업무 수행 단계마다 권한을 확인할 필요가 있다. LLM이 도구 이름을 출력했다고 해서 바로 실행하지 않고, 애플리케이션이 허용된 도구인지와 입력값을 검증하는 것과 같은 책임 경계다.

이 관점에서 Gemini Enterprise를 보면 RAG와 ReAct Agent에서 학습한 내용이 기업 업무 흐름에 연결된다. RAG는 관련 데이터를 찾아 답변의 근거로 넣고, Agent는 필요한 도구와 작업을 조합한다. 여기에 사용자별 접근 제어와 원본 시스템의 데이터 정책이 추가된다.

## 11. 오늘 학습한 내용 정리

오늘 학습한 핵심은 세 가지다.

- Gemini Enterprise는 LLM 챗봇을 넘어 기업 데이터, 검색, Agent, Action, 권한을 연결하는 플랫폼이다.
- Data Connector와 Data Store는 데이터가 연결되고 검색되는 구조를 설명하지만, 모든 데이터가 하나의 물리적 저장소에 복제된다고 단정할 수는 없다.
- 기업용 AI의 답변 품질은 모델 성능만으로 결정되지 않는다. 검색 근거, 사용자 권한, 도구 실행 범위, 결과 검증이 함께 맞아야 한다.

RAG가 외부 데이터를 검색해 답변의 context로 넣는 구조였다면, 오늘 본 Gemini Enterprise는 그 구조를 기업 데이터와 업무 시스템, 사용자 권한의 경계 안에서 운영하는 플랫폼으로 볼 수 있다. ReAct Agent에서 확인한 도구 선택과 실행 결과의 분리도 같은 맥락으로 이어진다.

기업용 AI 서비스를 이해하려면 LLM 용어만 공부해서는 부족하다. API 연동, 인증과 인가, 데이터 처리, 권한 모델, 외부 시스템의 책임 경계까지 함께 봐야 실제 업무 흐름을 설명할 수 있다.

### 관련 글

- [RAG와 PDF 챗봇 — 문서는 어떻게 검색 가능한 데이터가 될까?](/posts/rag-pdf-chatbot/) — PDF 로딩, 청킹, 임베딩, Vector Store, Retriever를 연결한 실습을 정리했다.
- [ReAct Agent — 도구 선택과 실행 결과로 이어지는 반복 루프](/posts/react-agent/) — LLM의 도구 선택과 애플리케이션의 실행 책임을 정리했다.
- [RAG의 핵심은 생성이 아니라 검색이다](/posts/rag-search-not-generation/) — RAG에서 검색 품질이 답변에 미치는 영향을 정리했다.

## 참고 자료

- [Google Skills for Partners — Introduction to Gemini Enterprise](https://partner.skills.google/paths/3666/course_templates/1401/documents/686075) — 오늘 학습의 배경으로 활용한 교육 자료다. 로그인이나 접근 권한이 필요한 자료일 수 있으므로 공개 문서로 확인하지 못한 내용을 임의로 확장하지 않았다.
- [Gemini Enterprise concepts](https://docs.cloud.google.com/gemini/enterprise/docs/concepts) — Data Source, Data Store, App, Assistant, Action, Agent의 공식 개념을 확인했다.
- [Introduction to connectors and data stores](https://docs.cloud.google.com/gemini/enterprise/docs/connectors/introduction-to-connectors-and-data-stores) — Connector, Data Store, Data Federation, Data Ingestion의 차이를 확인했다.
- [About apps and data stores](https://docs.cloud.google.com/gemini/enterprise/docs/apps-data-stores) — App과 Data Store의 연결 관계와 blended search를 확인했다.
- [Configure identity provider](https://docs.cloud.google.com/gemini/enterprise/docs/configure-identity-provider) — 최종 사용자 식별과 데이터 소스 접근 제어의 관계를 확인했다.
- [Configure granular access controls for apps and data stores](https://docs.cloud.google.com/gemini/enterprise/docs/iam-policy-for-apps-and-data-stores) — App과 Data Store 수준의 접근 제어를 확인했다.
- [Gemini Enterprise security overview](https://docs.cloud.google.com/gemini/enterprise/docs/security-overview) — IAM, 인증 프레임워크, 데이터 보안과 규정 준수 범위를 확인했다.
