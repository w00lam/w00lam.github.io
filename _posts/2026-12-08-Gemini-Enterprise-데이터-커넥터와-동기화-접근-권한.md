---
title: "Gemini Enterprise — 데이터 커넥터는 어떻게 최신 데이터와 접근 권한을 유지할까?"
date: 2026-12-08
categories: [TIL, AI, Backend]
tags: [Gemini Enterprise, Data Connector, Data Store, Data Ingestion, Custom Data Connector, ACL, Identity Mapping, Full Sync, Incremental Sync, TIL, Backend]
permalink: /posts/gemini-enterprise-connectors/
---

어제는 [Gemini Enterprise — 기업 데이터와 AI Agent는 어떻게 연결될까?](/posts/gemini-enterprise/)를 살펴보며 기업 데이터가 Data Connector와 Data Store를 거쳐 검색과 Agent에 연결되는 전체 구조를 학습했다. 사용자 질문을 처리할 때 데이터 연결뿐만 아니라 인증과 인가, 검색 범위, Agent와 Action의 실행 범위도 함께 고려해야 한다는 내용이다.

오늘은 Google Skills for Partners의 *Plan Change Management for Gemini Deployments* 교육에서 Data connectors 항목을 학습했다. 이 교육에는 Organizational analysis, Lead with Day 1 value, Data connectors, Communications가 포함되어 있다. 이 글에서는 그중 기업 데이터를 연결하고 동기화하는 기술적인 내용에 집중한다.

이전에는 Gemini Enterprise가 기업 데이터를 연결하고 검색에 활용하는 구조를 살펴봤다. 오늘은 실제 연결을 검토할 때 어떤 커넥터를 선택해야 하는지, 원본 데이터와 접근 권한을 어떻게 가져오는지, 연결 이후 변경 사항을 어떻게 반영하는지를 기록한다. 데이터 소스를 연결하는 데서 끝나지 않고 데이터 수집 방식, ACL, 동기화 주기와 범위까지 함께 설계해야 한다.

## 1. 데이터 커넥터를 선택할 때 확인할 것

Gemini Enterprise에서 기업 내부 데이터를 검색하고 활용하려면 데이터 소스와 연결하는 과정이 필요하다. 하지만 연결 여부만 확인해서는 충분하지 않다. 연결한 이후 데이터가 어떤 형태로 수집되고 원본의 접근 권한과 변경 사항이 언제 반영되는지도 확인해야 한다.

데이터 커넥터를 선택할 때는 다음 질문을 확인한다.

| 확인 항목 | 확인할 내용 |
| --- | --- |
| 데이터 소스 지원 | 사용하려는 문서 저장소, 업무 시스템, 데이터베이스를 지원하는가 |
| 출시 상태 | 정식 출시된 GA 커넥터인가, Preview와 같은 Non-GA 상태인가 |
| 수집 방식 | 원본을 직접 조회하는지, 데이터를 가져와 색인하는지 |
| ACL 지원 | 원본 문서의 사용자·그룹 접근 권한을 가져오고 적용하는가 |
| 동기화 방식 | One-time, Periodic, Full, Incremental 중 어떤 방식을 지원하는가 |
| 변경 반영 | 문서 추가·수정·삭제와 권한 변경을 어떻게 반영하는가 |

처음에는 문서가 검색되는지와 ACL을 지원하는지만 확인하면 된다고 생각했다. 하지만 커넥터의 출시 상태와 데이터 수집 방식도 운영 안정성과 비용에 영향을 준다. ACL을 지원해도 권한 변경이 즉시 반영된다는 보장은 없으며 GA라고 해서 모든 기능과 데이터 수집 방식을 지원하는 것도 아니다.

커넥터를 선택할 때는 연결 여부와 운영에 필요한 기능의 지원 범위를 나누어 확인한다.

## 2. GA와 Non-GA

### 2-1. GA는 무엇일까

GA는 *General Availability*의 약자로 정식 출시 상태다. 일반적으로 정식 서비스 범위에 포함되어 문서와 지원 체계, 운영 기준을 확인할 수 있다.

Non-GA는 정식 출시 이전의 상태를 넓게 표현하는 말이다. Preview, Public Preview, Private Preview와 같은 단계가 여기에 포함될 수 있다. 실제 문서에서는 기능마다 표현과 제공 범위가 다를 수 있으므로 해당 커넥터의 현재 상태를 직접 확인해야 한다.

### 2-2. 기업 환경에서 GA를 먼저 검토하는 이유

기업 환경에서 GA 커넥터를 우선 검토하는 이유는 단순히 GA가 더 낫다는 데 있지 않다. 업무 데이터와 접근 권한을 장기간 운영하므로 다음 사항을 비교해야 한다.

- 지원되는 데이터 소스와 엔터티 범위
- ACL과 Identity 데이터의 지원 여부
- 동기화 주기와 동기화 모드
- 장애나 제한 사항에 대한 공식 문서
- 운영 중 변경될 수 있는 기능 범위

Non-GA 기능도 검토 대상이 된다. 필요한 기능이 Preview에만 제공될 수도 있고 실제 도입 전에 검증 환경에서 확인할 수도 있다. 기능의 변경 가능성, 지원 범위, 운영 조건을 검토한 뒤 조직의 데이터 중요도와 허용 가능한 위험을 기준으로 판단한다.

GA라고 해서 모든 기능을 지원하거나 장애가 발생하지 않는다는 뜻은 아니다. 예를 들어 특정 커넥터가 GA라도 ACL, Identity Mapping, Full Sync, Incremental Sync를 모두 같은 방식으로 지원한다고 단정할 수 없다. 커넥터의 출시 상태와 기능 지원 범위는 별도로 확인해야 한다.

## 3. ACL과 데이터 접근 권한

ACL은 *Access Control List*의 약자로, 특정 리소스에 어떤 사용자나 그룹이 접근할 수 있는지 정의하는 목록이다. Gemini Enterprise에 문서 내용을 연결할 때는 문서 자체뿐 아니라 문서에 연결된 접근 권한도 함께 고려해야 한다.

예를 들어 원본 시스템에 다음 문서가 있다고 하자.

| 문서 | 접근 권한 |
| --- | --- |
| 문서 A | 모든 직원 |
| 문서 B | 인사팀 |
| 문서 C | 관리자 |

일반 직원이 질문했을 때 문서 B와 문서 C가 검색 결과나 AI 응답의 근거로 제공되면 안 된다. 데이터를 수집했다는 이유만으로 모든 사용자가 그 데이터를 볼 수 있게 되면 원본 시스템의 보안 경계가 무너진다.

여기서 다음 두 가지를 구분해야 한다.

1. 문서 내용을 수집하는 것
2. 문서의 접근 권한을 수집하고 사용자별 검색에 적용하는 것

문서 내용만 Data Store에 넣는 것과 문서의 ACL까지 구성하는 것은 다른 작업이다. 원본 시스템에서 사용자의 소속이나 그룹이 변경되었더라도 그 변경 사항이 Gemini Enterprise에 아직 동기화되지 않았을 수 있다.

이 지연은 단순한 데이터 최신성 문제가 아니다. 권한이 제거된 사용자가 이전 권한으로 문서를 검색하면 보안 문제로 이어질 수 있다. 권한 동기화 방식과 시점, 커넥터가 지원하는 ACL 범위, Identity 데이터의 별도 동기화 여부도 확인한다.

다만 모든 커넥터가 ACL을 동일한 방식으로 처리한다고 단정할 수는 없다. 원본 시스템의 식별자 형식과 커넥터 설정에 따라 직접 ACL을 구성하거나 Identity Mapping을 사용하고 실제 반영 시점도 커넥터별로 달라질 수 있다.

## 4. 데이터 수집 방식: One-time과 Periodic Ingestion

Ingestion은 외부 데이터를 Gemini Enterprise에서 검색하고 활용할 수 있도록 시스템 안으로 가져오는 과정이다. 오늘은 데이터 수집이 언제 실행되는지를 기준으로 One-time Ingestion과 Periodic Ingestion을 구분했다.

### 4-1. One-time Ingestion

One-time Ingestion은 특정 시점에 데이터를 한 번 수집하는 방식이다.

- 변경 빈도가 낮은 데이터나 초기 데이터 구성에 활용하기 좋다.
- 수집이 끝난 뒤 원본 데이터가 바뀌어도 자동으로 다시 반영된다고 보장되지 않는다.
- 이후 변경 사항을 반영하려면 다시 실행하거나 별도의 동기화 방식을 구성해야 한다.

### 4-2. Periodic Ingestion

Periodic Ingestion은 일정한 주기에 따라 데이터를 가져오고 동기화하는 방식이다.

- 지속적으로 변경되는 문서와 업무 데이터에 활용하기 좋다.
- 동기화 주기 사이에는 원본과 Data Store 사이에 시차가 생길 수 있다.
- 문서 변경뿐 아니라 삭제와 접근 권한 변경이 어떤 범위까지 반영되는지 확인해야 한다.

두 방식은 수집 또는 실행 주기에 관한 구분이다.

| 구분 | One-time Ingestion | Periodic Ingestion |
| --- | --- | --- |
| 실행 시점 | 특정 시점에 한 번 | 정해진 주기에 따라 반복 |
| 적합한 데이터 | 변경 빈도가 낮은 데이터, 초기 구성 | 지속적으로 변경되는 데이터 |
| 최신성 | 다시 실행하기 전까지 원본과 차이가 날 수 있음 | 주기만큼 지연이 발생할 가능성이 있음 |
| 확인할 사항 | 이후 변경을 어떻게 반영할지 | 주기, 비용, 삭제·권한 변경 지원 범위 |

One-time과 Periodic은 Full과 Incremental의 반대 개념이 아니다. 전자는 수집 시점을, 후자는 한 번 실행할 때의 처리 범위를 구분한다.

Periodic 실행마다 Full Sync를 선택하는 구성도 가능하다. 최초 Full Sync 뒤 Periodic한 Incremental Sync를 이어가는 구성도 가능하다. 실제로 어떤 조합이 가능한지는 커넥터와 설정의 지원 범위를 확인한다.

## 5. Custom Data Connector의 처리 흐름

Gemini Enterprise에서 기본적으로 지원하지 않는 데이터 소스를 연결해야 할 때는 Custom Data Connector가 검토 대상이 된다.

예를 들어 기업에서 자체적으로 운영하는 문서 관리 시스템이 있지만 해당 시스템을 연결할 기본 커넥터가 없다고 하자. 이때 외부 시스템의 데이터를 직접 가져와 Gemini Enterprise에서 사용 가능한 형식으로 변환한 뒤 Data Store에 반영하는 흐름을 구성해야 한다.

Custom Data Connector의 핵심 처리 순서는 다음과 같다.

```text
Fetch → Transform → Sync
```

### 5-1. Fetch

Fetch는 외부 시스템에서 필요한 데이터를 가져오는 단계다. 단순히 문서 본문만 가져오는 것이 아니라 검색과 접근 제어에 필요한 정보도 함께 수집해야 한다.

- 문서 내용
- 제목과 작성일 같은 메타데이터
- 문서 식별 정보
- 원본 시스템의 접근 권한 정보

### 5-2. Transform

Transform은 수집한 데이터를 Gemini Enterprise에서 사용 가능한 문서 형식으로 변환하는 단계다.

- 문서 형식과 메타데이터 구성
- 고유 문서 ID 지정
- 접근 권한 정보 변환
- 필요한 경우 외부 사용자·그룹과 내부 Identity Mapping 구성

학습 중에는 Transform 단계에서 전체 데이터를 변환하는지 일부 데이터만 변환하는지가 헷갈렸다. Transform은 데이터 형식을 변환하는 처리 단계다. 전체 데이터를 처리할지 변경된 데이터만 처리할지는 Fetch와 Sync를 포함한 동기화 전략으로 결정한다. Transform 자체가 Full Sync나 Incremental Sync를 결정하는 것은 아니다.

아래 시각화는 DOC-001과 HR_GROUP을 사용한 설명용 예시다.

{% include interactive/rag-visualization.html kind='enterprise-connector' %}

### 5-3. Sync

Sync는 변환한 데이터를 Data Store에 반영하는 단계다. 신규 문서를 추가하거나 기존 문서를 갱신하고 선택한 동기화 모드에 따라 처리 범위를 결정한다.

이 흐름은 실제 제품 내부 구현을 그대로 재현한 것이 아니다. 외부 시스템의 데이터가 문서와 ACL을 포함한 검색 가능한 데이터로 바뀌는 과정을 단순화했다.

## 6. Identity Mapping

외부 시스템이 사용하는 사용자 또는 그룹 식별자와 Gemini Enterprise에서 인식 가능한 사용자 또는 그룹을 연결하는 과정이 Identity Mapping이다.

예를 들어 외부 문서 시스템이 다음과 같은 식별자를 사용한다고 하자.

| 외부 시스템 | Identity Provider에서 인식되는 식별자 |
| --- | --- |
| `employee_001` | `user@example.com` |
| `HR_GROUP` | `hr@example.com` |

외부 시스템의 `HR_GROUP`을 Gemini Enterprise가 인식 가능한 그룹과 연결해야 해당 그룹의 문서 권한이 검색 과정에 적용된다.

모든 커넥터에서 반드시 별도의 Identity Mapping이 필요한 것은 아니다. 원본 데이터가 이미 Google Cloud에서 인식 가능한 이메일 기반 식별자를 사용하는 경우에는 직접 ACL을 구성하기도 한다. 반대로 레거시 ID, 사용자 이름, 외부 시스템 전용 그룹 ID를 사용한다면 Identity Mapping을 검토해야 한다.

Identity Mapping은 문서 내용을 변환하는 작업과 별도로 관리하는 영역이다. 문서 데이터뿐 아니라 사용자와 그룹 정보, 그룹 구성원의 변경 사항이 최신인지도 확인한다.

## 7. Full Sync와 Incremental Sync

오늘 학습에서 가장 중요했던 내용이다. Full과 Incremental은 동기화를 실행할 때 처리하는 데이터의 범위를 구분한다.

### 7-1. Full Sync

Full Sync는 원본 데이터의 전체 상태를 기준으로 동기화하는 방식이다.

- 신규 데이터 반영
- 변경된 데이터 반영
- 삭제된 데이터 반영
- 전체 데이터 상태를 기준으로 Data Store 갱신

원본의 전체 상태를 다시 반영하기 때문에 원본과 Data Store 사이의 정합성을 맞추는 데 유리하다. 데이터 규모가 크면 처리 시간과 비용이 증가할 가능성이 있다.

### 7-2. Incremental Sync

Incremental Sync는 이전 동기화 이후 추가되거나 변경된 entity 데이터를 중심으로 동기화하는 방식이다.

- 변경된 데이터만 처리
- 불필요한 데이터 전송 감소
- 동기화 비용과 처리 시간 절감

문서 ID나 변경 시점 같은 정보는 어떤 데이터를 다시 처리할지 구분하는 기준이 될 수 있다. 하지만 구체적으로 어떤 변경 감지 방식을 사용하는지는 커넥터와 구현에 따라 다르므로, 오늘 학습하지 않은 CDC나 이벤트 스트리밍으로 확장하지 않는다.

공식 문서는 일반적인 Incremental Sync의 범위를 분명히 구분한다. 신규 및 변경된 entity 데이터는 처리하지만 entity 삭제와 Identity 데이터는 일반적인 Incremental Sync에 포함되지 않는다.

다음 변경을 모두 증분 동기화만으로 자동 처리된다고 설명하지 않는다.

| 변경 유형 | 일반적인 Incremental Sync에서 확인할 점 |
| --- | --- |
| 문서 추가 | 신규 entity가 반영되는가 |
| 문서 수정 | 변경된 entity가 반영되는가 |
| 문서 삭제 | 삭제된 entity가 남을 수 있는가 |
| 사용자·그룹 변경 | Identity Sync 또는 별도 권한 동기화가 필요한가 |
| ACL 변경 | 커넥터의 ACL 지원 범위와 반영 시점은 무엇인가 |

아래 시각화는 최초 Full Sync 후 원본에서 문서가 추가·수정·삭제되고 Incremental Sync가 신규와 변경 데이터만 반영한 뒤 Full Sync로 정합성을 보완하는 흐름을 보여 준다.

{% include interactive/rag-visualization.html kind='enterprise-sync' %}

## 8. Full Sync와 Incremental Sync를 함께 사용하는 이유

두 동기화 방식 중 하나가 항상 더 좋은 것은 아니다. 데이터 규모, 변경 빈도, 최신성 요구사항, 삭제 처리, 권한 변경의 중요도를 함께 봐야 한다.

일반적인 운영 흐름은 다음과 같다.

1. 최초 Full Sync로 Data Store의 초기 상태를 구성한다.
2. 이후 Incremental Sync로 신규 및 변경 entity를 자주 반영한다.
3. 주기적인 Full Sync나 별도의 삭제 처리로 누락된 변경 사항을 보완한다.
4. Identity 데이터와 ACL 변경이 정상적으로 반영되었는지 별도로 확인한다.

Incremental Sync는 변경된 데이터만 처리해 동기화 비용과 시간을 줄인다. Full Sync는 원본 전체 상태를 기준으로 삭제까지 포함한 정합성을 확인한다.

다만 Custom Connector에서 어떤 방식으로 삭제를 처리할지, Identity 데이터와 문서 데이터를 어떤 주기로 동기화할지는 별도의 설계가 필요하다. 커넥터의 기능이 지원한다고 확인하지 않은 동작을 자동으로 이루어진다고 가정해서는 안 된다.

## 9. 백엔드 개발과 연결하기

오늘 학습한 데이터 커넥터의 흐름은 백엔드에서 외부 시스템을 연동할 때 다루는 문제와 맞닿아 있다.

- 외부 시스템에서 데이터를 수집하는 연동 코드
- 원본 데이터와 내부 데이터 모델 사이의 변환
- 배치 기반 데이터 동기화
- 고유 식별자를 통한 데이터 구분
- 신규·변경·삭제 데이터 처리
- 사용자와 그룹 기반 접근 제어
- 원본 데이터와 검색 데이터의 정합성 관리

데이터가 변경될 때마다 전체 데이터를 처리하면 구현은 단순해도 처리 비용이 커진다. 변경된 데이터만 처리하면 효율적이지만 변경 감지 누락, 삭제 미반영, 권한 변경 지연으로 데이터 불일치가 발생할 수 있다.

동기화는 처리 속도만의 문제가 아니다. 검색 결과가 최신인지, 원본에서 삭제된 데이터가 남아 있지 않은지, 권한이 제거된 사용자가 이전 문서를 계속 볼 수 없는지까지 확인해야 안정적인 데이터 연동이 된다.

## 10. 오늘 학습한 내용 정리

오늘은 Gemini Enterprise의 Data Connector를 단순한 연결 기능으로 이해하면 부족하다는 것을 배웠다.

- 커넥터를 선택할 때는 데이터 소스 지원 여부뿐 아니라 GA 여부, ACL, 수집 방식, 동기화 범위도 함께 확인한다.
- Ingestion은 외부 데이터를 검색 가능한 형태로 가져오는 과정이며 One-time과 Periodic은 수집 주기에 관한 구분이다.
- Custom Data Connector는 Fetch, Transform, Sync의 처리 흐름으로 외부 데이터를 Data Store에 반영한다.
- Identity Mapping은 외부 사용자·그룹 식별자와 Gemini Enterprise가 인식 가능한 ID를 연결하는 과정이다.
- Full Sync는 전체 상태와 삭제를 포함해 정합성을 맞추고 Incremental Sync는 신규·변경 entity를 중심으로 처리해 효율성을 높인다.
- 일반적인 Incremental Sync만으로 entity 삭제와 Identity 데이터 변경까지 자동 반영된다고 볼 수는 없다.

처음에는 ACL 지원 여부가 가장 중요한 확인 항목이라고 생각했다. 하지만 실제로는 데이터와 권한의 변경 사항이 언제 어떤 범위로 동기화되는지도 중요했다. 데이터 커넥터를 운영하려면 검색 품질이나 처리 효율성뿐 아니라 데이터 정합성과 보안 경계까지 함께 관리해야 한다.

### 관련 글

- [Gemini Enterprise — 기업 데이터와 AI Agent는 어떻게 연결될까?](/posts/gemini-enterprise/) — Data Connector, Data Store, Query Processing, Enterprise Search, 접근 권한의 전체 구조를 정리했다.
- [RAG와 PDF 챗봇 — 문서는 어떻게 검색 가능한 데이터가 될까?](/posts/rag-pdf-chatbot/) — 문서가 검색 단위와 답변 근거로 변환되는 과정을 정리했다.
- [ReAct Agent — 도구 선택과 실행 결과로 이어지는 반복 루프](/posts/react-agent/) — LLM의 도구 선택과 애플리케이션의 실행 책임을 정리했다.

## 참고 자료

- Google Skills for Partners — *Plan Change Management for Gemini Deployments* — 오늘 학습의 배경으로 활용한 교육 과정의 Data connectors 항목이다. 교육 자료의 전체 내용을 요약하지 않고 커넥터와 동기화 관련 학습 내용만 정리했다.
- [Introduction to connectors and data stores](https://docs.cloud.google.com/gemini/enterprise/docs/connectors/introduction-to-connectors-and-data-stores) — Data Connector와 Data Store의 관계, Full Sync와 Incremental Sync의 처리 범위, entity·identity 데이터와 삭제 처리의 차이를 확인했다.
- [Custom connectors — Overview](https://docs.cloud.google.com/gemini/enterprise/docs/connectors/custom-connector) — Custom Connector의 Fetch, Transform, Sync 흐름과 ACL, Identity Mapping의 관계를 확인했다.
- [Create custom connector](https://docs.cloud.google.com/gemini/enterprise/docs/connectors/create-custom-connector) — Incremental reconciliation과 Full reconciliation의 차이, 최초 Full Sync 이후 Incremental Sync를 사용하는 방식, 삭제 처리 범위를 확인했다.
- [Gemini Enterprise release notes](https://docs.cloud.google.com/gemini/enterprise/docs/release-notes) — 커넥터와 기능별 GA·Preview 상태가 달라질 수 있음을 확인하는 자료로 활용했다.
