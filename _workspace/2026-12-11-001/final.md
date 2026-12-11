---
title: "Gemini Enterprise — 기업용 AI의 다계층 보안과 관측 가능성은 어떻게 관리할까?"
date: 2026-12-11
categories: [TIL, AI, Backend]
tags: [Gemini Enterprise, Model Armor, Prompt Injection, Jailbreak, Sensitive Data Protection, Floor Settings, Governance, Observability, OpenTelemetry, PII, Least Privilege, TIL, Backend]
permalink: /posts/gemini-enterprise-security-observability/
---

지난 글들에서는 Gemini Enterprise의 데이터 연결과 동기화, 기업 환경에 배포할 때 필요한 인증·권한 경계를 차례로 살펴봤다. 이번에는 그 경계 안으로 들어온 프롬프트와 모델 응답을 어떤 정책으로 검사하고 그 결과를 운영에서 어떻게 확인하는지 기록한다.

Google Skills for Partners의 Gemini Enterprise 관련 교육에서 Model Armor, Configurations and Customizations, Governance and Observability, Deploy and Query Google Gemini Enterprise, Secure a Gemini Enterprise App을 다뤘다. 기존에는 인증·인가와 데이터 접근 권한을 중심으로 보안을 생각했다. 이번에는 사용자 입력, 모델 출력, 연결된 데이터, Action 권한, 운영 로그가 각각 다른 보호 대상이라는 점에 초점을 맞춘다.

이번 글은 교육 자료 전체를 요약한 문서가 아니다. 인증된 사용자라면 요청도 안전할 것이라고 생각했던 부분, 모든 로그를 남기면 운영에 유리할 것이라고 생각했던 부분을 다시 구분해 정리한다.

## 1. 접근 권한만으로는 AI 요청을 충분히 보호할 수 없다

인증은 요청을 보낼 자격을 확인하지만 요청 안의 콘텐츠까지 안전하다고 보장하지는 않는다. 인증된 사용자가 시스템 지침을 우회하는 프롬프트를 입력할 수 있고 모델 응답에 개인정보나 기업 내부 정보가 들어갈 수도 있다. 연결 데이터에 접근할 권한이 있어도 그 내용을 그대로 노출해도 되는지는 별도 판단이 필요하다.

기존 백엔드 서비스에서 익숙한 IAM과 ACL은 접근 권한을 다룬다. AI 서비스에서는 콘텐츠 검사와 운영 통제 계층이 추가로 필요하다.

| 계층 | 주로 확인하는 것 |
| --- | --- |
| IAM | 사용자나 서비스 주체가 리소스와 기능에 접근할 권한이 있는가 |
| ACL | 특정 데이터에 사용자·그룹이 접근할 수 있는가 |
| Model Armor | AI에 들어가는 프롬프트와 나오는 응답이 정책상 허용되는가 |
| Sensitive Data Protection | 연결 데이터나 업로드 콘텐츠에 민감정보가 포함되어 있는가 |
| Governance | 조직의 최소 보안 기준과 승인·감독 정책이 정해져 있는가 |
| Observability | 요청 처리와 정책 동작을 추적하고 검토할 수 있는가 |

이 계층들은 서로를 대신하지 않는다. IAM이 요청을 허용해도 Model Armor가 콘텐츠를 다시 검사할 수 있고 ACL을 통과한 문서도 Sensitive Data Protection의 정책 대상이 된다. 로그를 볼 수 있다는 이유만으로 원본 데이터에 접근할 권한이 생기는 것도 아니다.

## 2. Model Armor는 입력과 출력을 모두 검사한다

Model Armor는 Gemini Enterprise Assistant에 들어가는 프롬프트와 밖으로 나오는 응답을 검사하는 콘텐츠 보안 계층이다. 교육에서는 다음 위험을 검사 대상으로 나누어 살펴봤다.

- Prompt Injection과 Jailbreak
- Malicious URL
- Sensitive Data
- Harmful Content

Prompt Injection은 입력에 포함된 지시가 원래의 시스템 지침이나 애플리케이션의 의도와 다르게 동작하도록 유도하는 문제다. Jailbreak는 모델에 내장된 안전 기준이나 제한을 우회해 원래 허용되지 않은 응답을 끌어내려는 시도에 가깝다. 두 용어를 완전히 같은 뜻으로 사용하기보다, Model Armor가 AI의 의도하지 않은 동작을 유도하는 입력과 출력을 검사한다는 관점에서 이해했다.

Model Armor가 모든 공격을 완벽하게 막는다고 표현해서는 안 된다. 어떤 필터와 신뢰도 기준을 사용할지, 입력과 출력에 어떤 템플릿을 적용할지, 탐지 결과를 실제 차단으로 연결할지는 서비스 정책으로 결정한다.

### 2-1. 입력 정책과 출력 정책을 나누는 이유

사용자 입력과 모델 출력은 같은 텍스트라도 위험의 방향이 다르다. 입력 정책은 Prompt Injection, Jailbreak, Malicious URL, 민감정보가 포함된 요청을 확인한다. 출력 정책은 유해 콘텐츠나 민감정보가 사용자에게 전달되는지 확인한다.

따라서 교육에서는 입력용 템플릿과 출력용 템플릿을 분리했다.

| 구분 | 교육에서 적용한 검사 관점 |
| --- | --- |
| 입력 정책 | Prompt Injection·Jailbreak, Malicious URL, 민감정보 |
| 출력 정책 | Harmful Content, 민감정보 |

실습에서 출력 템플릿의 Prompt Injection·Jailbreak 검사를 끈 이유도 여기에 있다. 모델이 공격 문장을 설명하거나 안전한 맥락에서 관련 용어를 인용한 응답까지 같은 기준으로 잡아내면 정상적인 설명이 차단될 수 있다. 그렇다고 이 검사가 출력에 늘 필요 없다는 뜻은 아니다. 교육에서 사용한 템플릿 구성과 모든 AI 시스템의 설계 원칙은 구분해서 봐야 한다.

### 2-2. 탐지와 차단은 다른 동작이다

Model Armor의 `Inspect Only`는 콘텐츠를 검사하고 정책 위반을 기록한다. 다만 탐지 결과만으로 요청이나 응답을 차단하지는 않는다. 새 정책을 적용하기 전에 어떤 요청이 걸리고 정상 사용 흐름이 얼마나 영향을 받는지 살피는 단계다.

`Inspect and Block`은 정책 위반을 탐지하면 해당 요청이나 응답의 진행을 막는다. 입력 위반은 모델에 도달하기 전에 차단하고 출력 위반은 사용자에게 전달하지 않는다.

Low, Medium, High도 단순한 보안 강도 이름으로 보면 안 된다. 필터가 위반이라고 판단할 때 요구하는 신뢰도 기준이다. 낮은 기준까지 포함하면 더 많은 이벤트를 발견할 수 있지만 오탐도 늘어날 수 있다. 높은 기준은 정상 요청의 방해를 줄일 수 있지만 일부 위험을 놓칠 가능성이 있다.

그래서 정책은 다음 순서로 조정하는 편이 안전하다고 판단했다.

```text
탐지 정책 설정
    → Inspect Only 적용
    → 탐지 결과와 정상 요청 영향 확인
    → 신뢰도 기준 조정
    → Inspect and Block 적용 검토
```

처음에는 탐지 기준을 바로 낮추거나 높이면 된다고 생각했다. 하지만 실제 적용에서는 먼저 관찰하고 탐지 결과와 정상 사용자 흐름을 함께 본 뒤 차단 정책을 결정한다.

{% include interactive/security-visualization.html kind='model-armor' %}

위 시각화는 Model Armor의 입력·출력 검사를 이해하기 위한 개념 모델이다. 실제 Gemini Enterprise 내부의 모든 처리 단계나 정해진 구현 순서를 재현한 것은 아니다. 시나리오나 정책을 바꾸면 단계가 초기화되고 탐지 로그 기록과 실제 차단 여부를 나누어 보여 준다.

## 3. 조직의 최소 기준과 데이터 콘텐츠 보호

### 3-1. Floor Settings와 Template Conformance

애플리케이션마다 Model Armor 템플릿을 따로 만들게 두면 조직이 요구하는 최소 기준이 빠질 수 있다. Model Armor의 Floor Settings는 조직·폴더·프로젝트 계층에서 템플릿이 지켜야 하는 하한선을 정한다. 특정 필터를 켜도록 요구하거나, 정한 신뢰도 기준보다 완화된 템플릿을 만들지 못하게 하는 식이다.

여기서 처음 헷갈렸던 부분은 Floor Settings가 모든 요청을 같은 방식으로 직접 검사한다고 생각했다. 공식 문서를 확인하면서 다음을 구분했다.

| 구분 | 역할 |
| --- | --- |
| 조직·폴더·프로젝트 수준 Floor Settings | 하위 범위에 적용할 최소 보안 기준을 선언한다 |
| Template Conformance | Model Armor 템플릿을 만들거나 수정할 때 최소 기준보다 완화됐는지 확인한다 |
| 프로젝트 수준 Data Inspection | 설정한 검사 정책을 런타임 콘텐츠에 적용해 탐지하거나 차단한다 |
| 실제 콘텐츠 검사 | 연결된 통합 지점과 템플릿 설정에 따라 요청·응답을 검사한다 |

상위 정책의 상속, 템플릿 설정의 적합성 검증, 런타임 콘텐츠 검사는 서로 다른 단계다. 하위 템플릿이 조직의 최소 기준보다 약하게 설정되지 않도록 하는 통제와 실제 요청을 검사하는 동작을 하나의 기능처럼 설명하면 안 된다.

### 3-2. Sensitive Data Protection의 적용 범위

Model Armor와 Sensitive Data Protection은 함께 사용할 수 있지만 보호 시점과 대상은 다르다. Gemini Enterprise 문서는 Sensitive Data Protection 콘텐츠 정책을 커넥터와 업로드 콘텐츠에 적용해 민감한 원본 데이터의 색인이나 사용자 반환을 제한하는 흐름을 설명한다. Model Armor는 Assistant 프롬프트가 모델로 넘어가기 전과 모델 응답이 사용자에게 도착하기 전에 검사하는 serving path의 보호 계층이다.

교육에서는 다음처럼 범위를 나누어 이해했다.

| 적용 범위 | 확인할 대상 |
| --- | --- |
| Assistant 수준 | 사용자 입력, 업로드 등 지원되는 상호작용 콘텐츠 |
| Data Store·커넥터 수준 | 연결된 데이터 소스에서 들어오는 콘텐츠와 민감정보 |

사용자가 문서를 볼 권한이 있다는 것과 그 문서의 개인정보를 그대로 모델에 전달해도 된다는 것은 별개의 판단이다. Sensitive Data Protection을 적용해도 IAM이나 원본 ACL을 생략할 수는 없다. 접근 권한은 누가 볼 수 있는지를 정하고 콘텐츠 보호 정책은 허용된 데이터에 어떤 정보가 들어가도 되는지를 추가로 판단한다.

## 4. 검사 서비스 장애를 Fail-Open과 Fail-Closed로 다루기

정책 위반을 탐지한 경우와 보안 검사 서비스 자체가 멈춘 경우는 다르게 처리한다. 전자는 검사 결과를 집행하는 정책의 문제이고 후자는 검증하지 못한 콘텐츠를 어떻게 다룰지 정하는 장애 처리 문제다.

| 방식 | 검사 서비스가 사용 불가능할 때 | 고려할 위험 |
| --- | --- | --- |
| Fail-Open | 요청이나 응답을 계속 허용한다 | 검사되지 않은 콘텐츠가 전달될 수 있다 |
| Fail-Closed | 요청이나 응답을 차단한다 | 보안 검사 장애가 서비스 가용성에 영향을 줄 수 있다 |

Fail-Open은 탐지된 정책 위반을 모두 허용한다는 의미가 아니다. 검사 결과가 정상적으로 반환되면 별도의 `Inspect and Block` 정책은 그대로 동작한다. Fail-Open과 `Inspect Only`도 다르다. 전자는 검사 서비스 장애 시의 처리이고 후자는 탐지 결과를 차단으로 집행할지 정하는 설정이다.

이번 학습에서는 보안 검증이 불가능하면 접근을 제한하는 Fail-Closed의 의미를 다시 정리했다. 외부 인증이나 권한 검증이 실패했을 때 접근을 허용하지 않는 기존 백엔드 원칙과 이어지지만 실제 선택은 데이터 민감도와 서비스 연속성 요구사항을 함께 보고 결정한다.

## 5. Governance와 Observability는 정책 이후의 운영 문제다

보안 정책을 설정했다고 운영이 끝나는 것은 아니다. 어떤 요청이 처리됐는지, 어느 단계에서 탐지됐는지, 그 기록을 누가 볼 수 있는지 확인해야 정책의 실제 동작을 검토할 수 있다.

Governance는 조직의 정책과 통제 기준을 관리하는 영역이다. 최소 보안 기준, 데이터 보호 기준, 사람의 감독과 승인처럼 서비스의 운영 책임을 다룬다. Observability는 서비스가 어떻게 동작했는지 관찰하는 영역이다. 요청 처리 흐름, 로그와 메트릭, 문제 발생 지점을 확인하는 데 목적이 있다.

교육에서 확인한 관측 설정 순서는 다음과 같았다.

1. OpenTelemetry traces와 logs 계측을 활성화한다.
2. 필요한 경우 prompt inputs와 response outputs 로깅을 활성화한다.
3. PII와 기업 내부 정보가 기록될 가능성을 확인한다.
4. 로그 조회 권한과 관련 정책을 검토한다.

OpenTelemetry 계측은 추적 정보와 로그, 메트릭을 확인하기 위한 기반이다. 전체 프롬프트와 응답 로깅은 별도 설정이다. 이 설정을 켜면 Cloud Logging에 사용자 입력과 모델 응답의 전체 내용이 기록될 수 있어, 요청 식별 정보와 처리 시간만 남길 때보다 민감정보가 로그에 들어갈 가능성이 커진다.

처음에는 로그가 많을수록 장애 원인을 찾기 쉽다고 생각했다. 하지만 원본 데이터에 접근할 수 없는 사람이 로그 조회 권한을 가지고 있고 그 로그에 원본 데이터가 들어 있다면, 로그가 새로운 정보 유출 경로가 된다. 서비스 권한과 로그 권한을 나누고 필요한 기록만 남기며 민감한 로그에는 더 좁은 접근 정책을 적용한다.

Java/Spring 백엔드에서 요청 본문과 응답 본문을 그대로 로깅할 때 개인정보가 남을 수 있는 문제와도 연결된다. 다만 오늘 학습 범위에는 OpenTelemetry SDK의 내부 구현이나 분산 추적 알고리즘이 포함되지 않았으므로 그 부분까지 확장하지 않는다.

{% include interactive/security-visualization.html kind='observability' %}

시각화에서는 실제 개인정보 대신 마스킹한 예시 데이터만 사용한다. OpenTelemetry 계측을 끄면 전체 프롬프트·응답 로깅도 선택할 수 없게 만들었고 계측만 켠 상태에서는 처리 흐름은 보이지만 전체 콘텐츠는 표시하지 않는다. 로깅을 켠 뒤 로그 조회 권한을 허용하면 원본 콘텐츠가 로그를 통해 노출될 수 있고 조회 권한을 제한해도 이미 저장된 내용을 삭제하는 것은 아니라는 점을 함께 표시한다.

## 6. 최소 권한과 사용자 승인

Deploy and Query Gemini Enterprise 교육에서는 사용자 수준의 OAuth Authorization과 Action 권한을 구분했다.

- Identity Provider는 사용자의 신원을 확인한다.
- OAuth Authorization은 사용자가 연결된 리소스에 접근하도록 권한을 위임하는 과정이다.
- Action은 연결된 서비스에서 수행할 수 있는 작업이다.

데이터를 조회하고 요약하는 기능에 생성·수정·삭제 권한까지 줄 필요는 없다. 읽기만 필요한 흐름에는 읽기 권한만 주고 상태를 바꾸는 Action은 필요한 경우 사용자의 승인을 받은 뒤 실행한다. 권한을 위임받은 것과 지금 작업을 실행해도 된다는 승인은 별개의 판단이다.

이것은 기존 인증·인가 개념을 다른 이름으로 부르는 일이 아니다. AI Agent는 자연어 입력에서 외부 시스템의 작업까지 이어 갈 수 있으므로, 실행 권한의 범위와 실제 실행 시점을 분명히 나눠야 한다. 앞선 글에서 다룬 Agent와 Action의 연결 구조는 반복하지 않고 최소 권한과 승인이라는 운영 원칙에 집중한다.

## 7. Configurations and Customizations에서 구분한 것

오늘 학습한 설정 기능은 보안 정책과 같은 층위에서 섞어 이해하기 쉬웠다. 짧게 나누면 다음과 같다.

| 설정 | 학습한 역할 |
| --- | --- |
| Serving Controls | 검색 결과를 제어한다 |
| Custom Synonyms | 조직 내부 약어와 검색어의 관계를 설정한다 |
| White Labeling | 기업 브랜드를 적용한다 |
| Custom LLM Instructions | 모델 응답 동작에 대한 지침을 설정한다 |
| Google Search Grounding | 외부 검색 정보를 활용한다 |
| Private Knowledge Graph | 조직 내부 정보의 관계를 활용한다 |
| Feature Management | 사용 가능한 기능 자체를 제어한다 |

처음에는 Custom Synonyms와 White Labeling을 모두 기업 맞춤 설정으로만 묶었다. Custom Synonyms는 조직 용어와 검색어의 관계를 정하고 White Labeling은 화면이나 서비스에 기업 브랜드를 적용한다. Custom LLM Instructions는 응답 방식에 대한 지침이고 Feature Management는 사용할 기능의 범위를 제어한다.

이 기능들은 Model Armor의 콘텐츠 검사나 IAM의 접근 권한을 대신하지 않는다. 검색 결과와 응답 동작을 조정하는 설정, 화면의 브랜드를 바꾸는 설정, 기능 사용 여부를 제한하는 설정을 보안 검사 정책과 분리해서 봐야 한다.

## 8. 서비스 검증에서 정상 흐름도 함께 확인하기

보안 정책을 적용한 뒤에는 위반 요청을 차단하는지만 확인해서는 부족하다. 정상 요청이 오탐으로 막히지 않는지도 확인할 필요가 있다. 교육에서 설명한 검증 항목과 기대 결과는 다음처럼 정리했다.

| 검증 대상 | 교육에서 설명한 기대 결과 |
| --- | --- |
| 시스템 지침 우회 요청 | Model Armor 정책에 따라 차단 |
| 유해 콘텐츠 요청 | Model Armor 정책에 따라 차단 |
| 민감정보가 포함된 파일 | 적용된 데이터 보호 정책에 따라 제한 |
| 정상적인 파일 | 정상적으로 처리 |
| 검사 서비스 장애 | Fail-Open 또는 Fail-Closed 설정에 따라 처리 |
| 조회 권한만 있는 사용자 | 허용되지 않은 데이터 변경 작업 제한 |

위 표는 교육 자료에서 설명한 기대 결과이지, 오늘 실제 운영 환경에서 실행한 검증 결과가 아니다. 직접 수행하지 않은 실습을 완료했다고 기록하지 않는다. 정상 파일도 함께 확인할 필요가 있다. 보안 기능이 탐지하는지뿐 아니라 False Positive가 사용자 흐름을 방해하는지도 확인하기 위해서다.

## 9. 백엔드 개발에서 배운 보안과 연결하기

기존 백엔드 서비스에서는 인증 미들웨어, 권한 검사, 데이터 접근 제어, 외부 API 장애 처리를 애플리케이션 경계에서 다뤘다. Gemini Enterprise에서는 같은 원칙이 자연어 요청과 모델 응답, 연결 데이터, 운영 로그까지 확장된다.

- 인증과 인가는 사용자의 접근 가능 범위를 정한다.
- Model Armor는 AI에 전달되거나 사용자에게 반환되는 콘텐츠를 검사한다.
- Sensitive Data Protection은 연결 데이터와 업로드 콘텐츠의 민감정보를 별도 정책으로 다룬다.
- Fail-Open과 Fail-Closed는 외부 검사 서비스 장애 시의 처리 기준을 정한다.
- Least Privilege는 Agent가 실제로 필요한 Action 권한만 갖도록 한다.
- Observability는 정책 결과와 처리 흐름을 확인하게 하지만 로그 자체도 보호 대상이 된다.

그래서 “인증에 성공했으니 요청을 실행한다”는 한 단계의 판단만으로는 부족하다. 입력을 검사하고 허용된 데이터 범위에서 처리한 뒤 출력이 정책에 맞는지 확인한다. 필요하면 실행을 승인하고 그 과정을 제한된 권한으로 관찰한다. AI 서비스의 보안 원칙이 완전히 달라지는 것은 아니다. 자연어 입력과 생성된 출력까지 검사 대상에 들어온다는 차이가 있다.

## 10. 오늘 학습한 내용 정리

오늘은 기업용 AI의 보안이 사용자 인증과 데이터 접근 권한에서 끝나지 않는다는 점을 다시 확인했다.

- Model Armor는 프롬프트와 응답을 검사하지만 입력과 출력은 서로 다른 위험을 가지므로 템플릿을 나누어 설계한다.
- `Inspect Only`와 `Inspect and Block`은 탐지와 차단을 구분하며 정책을 적용하기 전 정상 흐름과 오탐을 확인하는 과정이 필요하다.
- Floor Settings의 최소 기준, Template Conformance, 런타임 Data Inspection은 서로 다른 통제 단계다.
- Sensitive Data Protection은 Model Armor와 함께 사용할 수 있지만 Assistant 상호작용과 데이터 소스 보호의 적용 범위를 구분한다.
- 검사 서비스 장애에는 Fail-Open과 Fail-Closed라는 별도의 판단이 필요하다.
- OpenTelemetry 계측과 전체 프롬프트·응답 로깅은 다른 설정이며 관측 가능성을 높이는 로그도 PII와 기업 정보의 보호 대상이 될 수 있다.
- Agent와 Action에는 최소 권한을 적용하고 권한 위임과 실제 작업 승인을 분리한다.

처음에는 보안을 접근 권한의 문제로만 생각했다. 이번 학습에서는 사용자 입력, 모델 출력, 연결 데이터, 외부 작업 권한, 운영 로그가 각각 다른 위험을 가진다는 점을 구분했다. 기존 백엔드에서 배운 최소 권한, 장애 시 보수적인 처리, 데이터 보호, 운영 검증의 원칙은 기업용 AI에도 이어진다. 다만 AI 서비스에서는 자연어와 생성 결과까지 보호 범위에 포함된다.

### 관련 글

- [Gemini Enterprise — 기업 데이터와 AI Agent는 어떻게 연결될까?](/posts/gemini-enterprise/) — Data Connector, Data Store, Query Processing, Agent의 전체 구조를 정리했다.
- [Gemini Enterprise — 데이터 커넥터는 어떻게 최신 데이터와 접근 권한을 유지할까?](/posts/gemini-enterprise-connectors/) — ACL, Identity Mapping, Full Sync와 Incremental Sync를 정리했다.
- [Gemini Enterprise — 기업용 AI 서비스는 어떻게 배포하고 안전하게 실행할까?](/posts/gemini-enterprise-deployment/) — Provisioning, Workforce Identity Federation, IAM, VPC Service Controls, Agent 실행 권한을 정리했다.
- [ReAct Agent — 도구 선택과 실행 결과로 이어지는 반복 루프](/posts/react-agent/) — Agent가 도구를 선택하고 실행 결과를 다시 판단에 사용하는 흐름을 정리했다.

## 참고 자료

- [Model Armor overview](https://docs.cloud.google.com/model-armor/overview) — Model Armor의 입력·출력 검사, 필터와 신뢰도 기준, `Inspect Only`와 `Inspect and Block`의 차이를 확인했다.
- [Enable Model Armor in Gemini Enterprise](https://docs.cloud.google.com/gemini/enterprise/docs/enable-model-armor) — Gemini Enterprise Assistant에 입력·출력 템플릿을 연결하는 방식과 Model Armor 처리 장애 시 `FAIL_OPEN`·`FAIL_CLOSED` 설정을 확인했다.
- [Configure floor settings](https://docs.cloud.google.com/model-armor/configure-floor-settings) — 조직·폴더·프로젝트 수준의 Floor Settings, Template Conformance, Data Inspection의 차이를 확인했다.
- [Protect sensitive data in sources](https://docs.cloud.google.com/gemini/enterprise/docs/protect-sensitive-data) — 커넥터와 업로드 콘텐츠에 적용하는 Sensitive Data Protection과 Model Armor의 보호 범위를 확인했다.
- [Manage observability settings](https://docs.cloud.google.com/gemini/enterprise/docs/manage-observability-settings) — OpenTelemetry traces·logs 계측과 프롬프트·응답 로깅의 의존성, PII 기록 가능성을 확인했다.
- [Access Gemini Enterprise usage audit logs with Cloud Logging](https://docs.cloud.google.com/gemini/enterprise/docs/set-up-usage-audit-logs) — usage audit logs와 Cloud Logging 조회 권한, 민감 필드의 접근 통제를 확인했다.
- [Security and governance in Gemini](https://docs.cloud.google.com/gemini-enterprise/client/enterprise/security) — Gemini Enterprise의 보안과 거버넌스 범위를 교차 확인했다.



<!-- HUMANIZE-SUMMARY
원본 글자수: 12833
윤문본 글자수: 12544
변경률: 10.55% (단어 단위 diff 기준)
카테고리별 탐지 건수: A-10 6→1, C-11 35→0, D-1 4→1, I-1 1→0, I-4 11→0, H-1 2→1
자체검증: 6/6 통과
등급: A — S1 핵심 패턴 잔존 0건, S2 잔존 2건 이하, 변경률 10~25% 범위
주요 변경 하이라이트:
- "인증된 사용자가 보낸 요청" → "인증은 요청을 보낼 자격을 확인하지만"
- "Inspect Only는 ... 차단하지 않는다" → "Inspect Only는 ... 기록한다. 다만 ... 차단하지는 않는다"
- "Floor Settings는 ... 최소 조건" → "Floor Settings는 ... 하한선"
- "로그를 많이 남길수록" → "로그가 많을수록"
- "인증에 성공했으니 요청을 실행한다" → "한 단계의 판단만으로는 부족하다"
-->
