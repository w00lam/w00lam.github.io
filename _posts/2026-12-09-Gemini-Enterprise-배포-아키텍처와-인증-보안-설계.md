---
title: "Gemini Enterprise — 기업용 AI 서비스는 어떻게 배포하고 안전하게 실행할까?"
date: 2026-12-09
categories: [TIL, AI, Backend]
tags: [Gemini Enterprise, Provisioning, Workforce Identity Federation, IAM, VPC Service Controls, Context-Aware Access, AI Agent, OAuth, TIL, Backend]
permalink: /posts/gemini-enterprise-deployment/
---

지난 이틀 동안은 [기업 데이터와 AI Agent의 연결 구조](/posts/gemini-enterprise/)와 [데이터 커넥터·동기화·접근 권한](/posts/gemini-enterprise-connectors/)을 살펴봤다. 데이터가 어디에서 오고 어떤 방식으로 검색되는지, 원본의 ACL이 왜 중요한지도 정리했다.

오늘은 Google Skills for Partners의 *Deploy Gemini to Transform Enterprises* 과정에서 Architecture Overview, Provisioning, Networking, User Identity and Access Management, Data Stores, Agents를 학습했다. 이번 글의 관심사는 Gemini Enterprise의 기능 목록이 아니다. 기업 환경에서 서비스를 실제로 제공하려면 어떤 배포 경계와 신원 체계, 권한 정책, 실행 승인이 필요한지를 정리한다.

## 1. 배포 아키텍처를 기능 목록으로 보지 않기

Gemini Enterprise를 처음 보면 기업 데이터를 검색하고 AI Agent가 업무를 수행하는 서비스로 이해하기 쉽다. 하지만 운영 환경에 배치하려면 다음 질문에 답해야 한다.

- 어떤 Google Cloud Organization과 Project에 서비스를 둘 것인가?
- 기존 기업의 사용자와 그룹을 어떤 Identity Provider에서 가져올 것인가?
- Gemini Enterprise에 접속하는 권한과 데이터를 검색하는 권한을 어떻게 나눌 것인가?
- 인증된 요청이라도 어느 네트워크와 기기에서 들어왔을 때 허용할 것인가?
- Agent가 사용자를 대신해 외부 시스템을 변경할 때 권한 위임과 실행 승인을 어떻게 구분할 것인가?

이 질문은 한 가지 기능의 설정 문제가 아니다. 사용자, IdP, Google Cloud IAM, Gemini Enterprise, 데이터 소스와 외부 Action 사이에 여러 보안 경계를 놓는 설계 문제다.

이전 글에서 Data Connector와 Data Store를 데이터 흐름의 관점에서 보았다면, 오늘은 그 흐름에 조직·사용자·서비스 경계를 겹쳐 본다. RAG의 청킹이나 Vector Search의 동작을 다시 설명하지 않는 이유도 여기에 있다. 이번 글에서 중요한 것은 검색 알고리즘보다 누가 어떤 조건에서 어떤 데이터와 작업에 접근하는가다.

## 2. Provisioning: 기업 환경을 준비하는 과정

Provisioning은 Gemini Enterprise를 사용하기 위한 클라우드 리소스와 서비스, 사용자 권한, 데이터 연결 환경을 준비하는 과정이다. 서비스 화면을 여는 것만으로 끝나지 않는다. 기존 Google Cloud 환경이 있는지, Organization과 Project를 어떻게 사용할지, 필요한 API와 관리자 권한을 어떻게 배치할지부터 확인해야 한다.

데이터 소스를 연결할 때도 같은 판단이 이어진다. Data Federation을 사용할지 Data Ingestion을 사용할지, 원본 시스템의 사용자·그룹 권한을 어떻게 반영할지, 서비스 경계 정책을 먼저 적용할지 결정해야 한다. 데이터 연결과 신원 연동을 뒤늦게 붙이면 테스트 환경에서 되던 검색이 실제 사용자 권한에서는 다르게 동작할 수 있다.

### 2-1. Express Mode와 Fallback Onboarding Path

학습 과정에서는 온보딩 경로를 Express Mode와 Fallback Onboarding Path로 나누어 살펴봤다.

Express Mode는 초기 환경 구성을 간소화해 서비스를 시작하는 경로다. 반면 Fallback Onboarding Path는 Express Mode의 조건을 충족하지 못하거나 조직 환경에 맞는 별도 구성이 필요한 경우 검토하는 대체 경로로 이해했다.

여기서 주의할 점은 Fallback Onboarding Path를 “Google Cloud를 사용하지 않는 기업 전용 경로”로 단정하지 않는 것이다. 기업마다 Organization, Project, 결제, 관리자 권한, 기존 인증 환경이 다르기 때문에 온보딩 경로의 선택 조건도 달라질 수 있다. 교육 자료에서 확인한 명칭과 실제 지원 조건은 별도로 확인해야 하며, 확인하지 않은 콘솔 절차를 일반적인 배포 순서로 적지 않았다.

### 2-2. Cross-tenant Allowlisting

서로 다른 Organization 또는 테넌트의 서비스와 데이터를 연결하는 경우에는 “연동할 수 있는가”보다 “어떤 관계만 허용할 것인가”가 먼저다. 학습 과정에서는 서로 다른 Google Cloud Organization 사이에서 Google Workspace 연동을 검토하는 사례를 통해 Cross-tenant Allowlisting을 살펴봤다.

이런 구성은 기존 조직의 경계를 없애는 방식이 아니다. 허용할 조직과 서비스의 관계를 명시하고, 그 범위를 벗어난 연동은 계속 제한하는 방식이다. 모든 조직 간 연동에 같은 설정이 필요하다고 일반화하지 않고, 실제 적용 조건과 지원 범위는 해당 제품 문서와 조직 정책에서 확인해야 한다.

## 3. Workforce Identity Federation으로 기존 신원 연결하기

기업이 이미 Microsoft Entra ID 같은 외부 Identity Provider를 사용하고 있다면 Gemini Enterprise를 위해 별도 사용자 계정을 다시 만들고 싶지 않을 것이다. 계정이 중복되면 입사·퇴사 처리, 그룹 변경, 기존 권한과 서비스 권한의 연결을 각각 관리해야 한다.

[Workforce Identity Federation](https://docs.cloud.google.com/iam/docs/workforce-identity-federation)은 외부 IdP의 사용자와 그룹을 기반으로 Google Cloud 리소스에 SSO로 접근하게 하는 기능이다. Google Cloud에 사용자의 계정을 동기화해 저장하는 방식이 아니라, 외부 IdP에서 인증된 신원 정보를 받아 Google Cloud의 정책 평가에 활용한다. 인증 후에는 IdP에서 전달된 속성과 그룹 정보가 접근 범위를 결정하는 데 사용된다.

구조를 단순화하면 다음과 같다.

```text
사용자 → 외부 Identity Provider → Workforce Identity Federation → Google Cloud IAM → Gemini Enterprise
```

이 흐름에서 WIF가 하는 일은 외부 신원을 Google Cloud가 신뢰할 수 있는 형태로 연결하는 것이다. WIF가 모든 Data Store 접근 권한을 자동으로 부여하는 것은 아니다. 실제 접근 여부는 IAM 정책과 Gemini Enterprise의 App·Data Store 권한, 원본 시스템의 ACL을 함께 평가해야 한다.

{% include interactive/flow-card.html flow='gemini_workforce_identity' %}

### 3-1. OIDC와 SAML 2.0

Workforce Identity Federation은 OIDC와 SAML 2.0을 지원하는 IdP와 연동할 수 있다. OIDC는 OAuth 2.0을 기반으로 인증 정보를 전달하는 프로토콜이고, SAML 2.0은 XML 기반 Assertion을 주고받는 기업용 SSO 표준이다. 둘 중 하나가 항상 우월한 것은 아니다.

기존 IdP의 지원 방식, 서비스의 연동 조건, 모바일과 브라우저 접근 방식, 그룹·속성 매핑 요구사항을 함께 보고 선택한다. 모바일 환경이라는 이유만으로 SAML을 사용할 수 없다고 말하거나, OIDC를 선택하면 권한 설정이 자동으로 끝난다고 이해하면 안 된다.

### 3-2. Microsoft 365 데이터 연결에서 헷갈렸던 부분

처음에는 Microsoft 365 데이터를 연결하므로 Microsoft 365의 로그인만 Gemini Enterprise에 붙이면 된다고 생각했다. 공식 문서를 확인해 보니 데이터 수집 방식에 따라 조건을 더 구체적으로 봐야 했다.

Gemini Enterprise 문서에 따르면 SharePoint, OneDrive, Outlook 같은 Microsoft 데이터 소스를 Data Ingestion으로 연결할 때는 Microsoft Entra ID 그룹으로 문서 접근을 제어해야 하며, 이를 위해 Entra ID와 Workforce Identity Federation 구성이 필요하다. 사용자가 Gemini Enterprise에 SSO하는 IdP가 다른 제품이어도 이 조건은 별도로 적용될 수 있다. 반면 Data Federation으로 연결하는 경우에는 같은 요구사항이 적용되지 않는다고 안내한다.

즉, “Microsoft 365 연동에는 항상 WIF가 필요하다”가 아니라 다음처럼 정리해야 한다.

| 구분 | 확인할 내용 |
| --- | --- |
| 사용자 SSO | 조직이 사용하는 IdP와 Gemini Enterprise의 인증 방식 |
| Data Ingestion | Entra ID 그룹과 WIF가 문서 접근 제어에 필요한지 |
| Data Federation | 실시간 원본 조회 방식의 인증·권한 조건 |
| 권한 매핑 | 사용자·그룹 식별자가 원본 ACL과 서비스 정책에 연결되는지 |

## 4. 인증, 인가, 관리자 역할을 나누기

이번 학습에서 가장 많이 섞였던 개념은 인증 성공과 서비스 사용 권한이었다.

인증은 “누구인가”를 확인하는 과정이다. 인가는 “그 사용자가 이 리소스에서 어떤 작업을 할 수 있는가”를 결정하는 과정이다. 외부 IdP가 사용자를 정상적으로 인증해도 Google Cloud IAM이나 Gemini Enterprise의 App·Data Store 정책이 허용하지 않으면 서비스 접근은 거부될 수 있다.

권한을 설계할 때는 적어도 다음 책임을 분리해야 한다.

| 책임 | 예시 |
| --- | --- |
| 서비스 사용 | Gemini Enterprise App과 Data Store에 접근하고 검색한다. |
| 서비스 관리 | App, Data Store, 커넥터와 정책을 구성한다. |
| Agent 실행 환경 관리 | Agent Runtime과 Agent 리소스를 생성·조회·운영한다. |
| 원본 시스템 관리 | Entra ID, SharePoint, OneDrive 같은 원본의 사용자·그룹·ACL을 관리한다. |

공식 문서의 역할 이름은 제품 영역에 따라 다르게 보일 수 있다. Agent Search IAM 문서에는 Discovery Engine User와 Discovery Engine Admin이 등장하고, Gemini Enterprise의 리소스 수준 권한 문서에는 Gemini Enterprise User와 Gemini Enterprise Admin 역할이 제시된다. Agent Runtime과 Gemini platform 리소스를 관리하는 영역에는 Agent Platform User(`roles/aiplatform.user`)가 사용된다.

이 역할들을 모두 같은 “AI 사용자 권한”으로 묶으면 안 된다. 일반 사용자는 서비스와 데이터에 접근할 수 있어야 하지만 데이터 스토어를 생성하거나 모든 사용자 정책을 바꿀 필요는 없다. Agent Platform User도 Agent Runtime 리소스 사용을 위한 역할이지 Gemini Enterprise의 모든 Data Store 접근 권한을 대신하는 역할은 아니다.

원본 시스템 관리자와 Gemini Enterprise 관리자도 구분한다. 전자는 원본 계정·그룹과 외부 접근 허용, 원본 ACL을 책임진다. 후자는 커넥터, App·Data Store 연결, 검색과 Action 구성, 서비스 접근 정책을 책임진다. 한 사람이 여러 역할을 맡을 수는 있지만 책임과 필요한 권한까지 같아지는 것은 아니다.

## 5. IAM 위에 서비스 경계를 추가하는 이유

IAM은 신원과 리소스, 작업을 기준으로 접근을 판단한다. “누가 어떤 리소스에서 어떤 작업을 할 수 있는가?”에 답하는 정책이다. 이 정책만으로 충분하지 않은 상황도 있다.

예를 들어 정상적인 사용자에게 Data Store 접근 권한이 있고 인증도 성공했다고 하자. 인증 토큰이 탈취되면 공격자는 허용된 사용자인 것처럼 요청할 수 있다. 요청이 어디에서 발생했는지, 보호된 서비스 밖으로 데이터가 이동하는지는 IAM만으로 표현하기 어렵다.

[VPC Service Controls](https://docs.cloud.google.com/vpc-service-controls/docs/overview)는 지정한 Google Cloud 서비스와 리소스에 Service Perimeter를 만들고, 신원과 네트워크 출처 같은 맥락을 기준으로 접근과 데이터 이동을 추가로 제한한다. IAM과 독립적인 방어 계층으로 데이터 유출 위험을 줄이는 기능이다. 일반적인 VPC나 네트워크 방화벽과 같지 않으며, 지원되는 Google Cloud 서비스와 설정한 정책 범위 안에서 동작한다.

[Access Context Manager](https://docs.cloud.google.com/access-context-manager/docs/overview)는 IP 주소, 기기 유형과 운영체제, 사용자 신원 같은 조건으로 Access Level을 정의한다. 정책을 정의하는 역할과 실제 서비스 경계에서 정책을 적용하는 역할을 구분해야 한다. Access Context Manager가 모든 요청을 단독으로 차단하는 것이 아니라, VPC Service Controls 같은 지점에서 조건을 평가하고 적용한다.

[Gemini Enterprise에 VPC Service Controls를 적용하는 문서](https://docs.cloud.google.com/gemini/enterprise/docs/use-vpc-service-controls)도 Gemini Enterprise가 기본적으로 인증과 인가를 요구하지만 VPC Service Controls와 Access Context Manager로 접근 조건을 더 제한할 수 있다고 설명한다.

{% include interactive/security-visualization.html kind='layers' %}

시각화에서는 IAM 권한과 접근 환경을 두 개의 입력으로 분리했다. 네 가지 결과는 교육용 정책을 단순화한 예시다.

- IAM 허용 + 허용된 환경 → 접근 허용
- IAM 허용 + 제한된 환경 → 서비스 경계 정책에 의한 제한
- IAM 제한 + 허용된 환경 → IAM 권한 부족
- IAM 제한 + 제한된 환경 → 접근 제한

실제 제품의 검사 순서와 모든 VPC Service Controls 조건을 재현한 것은 아니다. 핵심은 인증이 성공했다는 사실과 그 요청을 보호된 서비스까지 허용할 수 있다는 판단이 서로 다르다는 점이다.

## 6. 검색과 Action: Agent의 실행 범위를 구분하기

이전 글에서 Agent의 기본 실행 루프를 살펴봤다면, 오늘은 Agent가 외부 시스템에 미치는 영향에 집중했다.

검색은 기존 데이터를 조회해 사용자에게 정보를 제공하는 작업이다. Action은 이메일 발송, 일정 등록, 티켓 생성처럼 외부 시스템의 상태를 바꾸는 작업이다. Action이 추가되면 Agent는 답변을 만드는 컴포넌트를 넘어 외부 시스템의 호출 주체가 된다.

따라서 Agent 설계에서 다음 세 가지를 분리해야 한다.

1. Agent가 어떤 도구를 호출할 수 있는가
2. 그 도구가 어떤 OAuth Scope 또는 API 권한을 요구하는가
3. 권한을 위임받은 뒤 실제 작업을 실행할 때 추가 승인이 필요한가

### 6-1. User-delegated authority와 User Consent

사용자가 Agent에게 외부 서비스 접근을 위임했다고 해서 Agent가 사용자의 모든 작업을 무제한으로 실행해도 되는 것은 아니다. 위임된 Scope는 접근 가능한 작업의 상한선이고, 실행 승인은 특정 작업을 지금 수행해도 되는지에 대한 판단이다.

[Agent Identity overview](https://docs.cloud.google.com/gemini-enterprise-agent-platform/govern/agent-identity-overview)는 Agent Identity가 Agent마다 전용 주체를 부여하고, User-delegated authority에서는 사용자를 대신하는 OAuth 2.0 3-legged 흐름과 동의를 활용한다고 설명한다. Agent와 위임한 사용자를 감사 로그에서 구분할 수 있다는 점도 중요하다.

[ADK Agent를 Gemini Enterprise에 등록하는 문서](https://docs.cloud.google.com/gemini/enterprise/docs/register-and-manage-an-adk-agent)는 보호된 도구가 사용자 동의를 요구하면 Gemini Enterprise 웹 앱에서 동의 화면을 열고 Agent 실행을 이어갈 수 있다고 설명한다. 동의는 권한 위임 단계다. 실제로 이메일을 발송할지 여부는 별도의 실행 정책으로 관리할 수 있다.

가상의 이메일 Agent를 다음처럼 나눌 수 있다.

| 상태 | 가능한 작업 |
| --- | --- |
| 읽기 전용 Scope | 메일 조회와 초안 생성은 가능하지만 발송은 불가 |
| 발송 Scope, 승인 대기 | 발송 권한은 있지만 사용자가 초안을 확인하기 전에는 실행하지 않음 |
| 발송 Scope, 승인 | 사용자가 확인한 초안을 발송 요청으로 전달 |
| 발송 Scope, 거부 | 발송 권한이 있어도 해당 작업은 실행하지 않음 |

{% include interactive/security-visualization.html kind='delegated-action' %}

이번 시각화는 실제 이메일을 보내지 않는다. 발송 권한과 사용자 승인 상태를 별개의 상태로 두고, 권한이 없으면 승인 버튼을 눌러도 실행할 수 없도록 구성했다. 모든 Action이 항상 Human-in-the-Loop를 요구한다는 의미도 아니다. 발송 전 검토가 필요한 정책을 가정한 예시다.

## 7. 백엔드 개발에서 배운 보안과 연결하기

기존 백엔드 개발에서는 JWT 검증, Spring Security Filter, 역할 기반 인가, API 접근 제어를 주로 애플리케이션 경계에서 다뤘다. 오늘 학습한 기업용 AI 배포에서는 여기에 몇 가지 경계가 더해진다.

- 외부 IdP의 인증 결과와 Google Cloud IAM 권한을 분리한다.
- 서비스 사용 권한과 서비스 구성 권한을 분리한다.
- 원본 시스템의 ACL과 Gemini Enterprise의 App·Data Store 권한을 함께 확인한다.
- IAM 정책과 서비스 경계, 접근 환경 조건을 겹쳐 적용한다.
- Agent의 실행 주체와 사용자의 위임 주체를 감사 가능하게 남긴다.
- OAuth Scope와 실제 작업 승인 정책을 별도로 둔다.

이 구조는 “인증 미들웨어 하나를 붙이면 보안이 끝난다”는 관점과 다르다. 요청이 어느 경계에 들어왔는지, 어떤 정책이 허용했는지, 외부 시스템에서 어떤 변경을 일으키는지까지 함께 기록해야 한다.

## 8. 오늘 학습한 내용 정리

오늘은 Gemini Enterprise를 기업 환경에 배포하는 일이 서비스 기능을 켜는 작업보다 넓다는 것을 확인했다.

- Provisioning은 Organization, Project, API, 관리자 권한, 데이터 연결, 인증 환경을 함께 준비하는 과정이다.
- Express Mode와 Fallback Onboarding Path는 조직 환경에 따라 선택하는 온보딩 경로이며, Fallback을 특정 기업 유형 전용으로 단정하지 않는다.
- Workforce Identity Federation은 외부 IdP의 신원을 Google Cloud 접근 정책과 연결하지만 IAM 권한을 자동으로 부여하지 않는다.
- Microsoft 365 Data Ingestion에서는 Entra ID 그룹과 WIF가 문서 접근 제어에 필요한 조건이 될 수 있고, Data Federation과는 구분해서 확인한다.
- IAM은 주체와 리소스 권한을 판단하고, VPC Service Controls와 Access Context Manager는 서비스 경계와 접근 환경 조건을 추가한다.
- Agent가 사용자를 대신할 권한을 위임받는 것과 실제 Action을 승인받는 것은 별개의 단계다.

처음에는 인증 체계를 연결하면 사용자가 서비스를 이용할 수 있다고 생각했다. 실제로는 인증, IAM, 원본 ACL, 서비스 경계, Agent의 실행 권한이 각각 다른 책임을 가진다. 기업용 AI를 배포한다는 말은 모델을 연결하는 데서 끝나지 않는다. 사용자와 서비스, 데이터와 실행 사이에 어떤 경계를 둘지 정하고 그 판단을 운영할 수 있게 만드는 일에 가깝다.

### 관련 글

- [Gemini Enterprise — 기업 데이터와 AI Agent는 어떻게 연결될까?](/posts/gemini-enterprise/) — Data Connector, Data Store, Query Processing, Agent의 전체 구조를 정리했다.
- [Gemini Enterprise — 데이터 커넥터는 어떻게 최신 데이터와 접근 권한을 유지할까?](/posts/gemini-enterprise-connectors/) — ACL, Identity Mapping, Full Sync와 Incremental Sync를 정리했다.
- [ReAct Agent — 도구 선택과 실행 결과로 이어지는 반복 루프](/posts/react-agent/) — Agent가 도구를 선택하고 실행 결과를 다시 판단에 사용하는 흐름을 정리했다.
- [OAuth와 JWT — 사용자 권한 위임과 인증 정보 검증은 어떻게 이어질까?](/posts/oauth-jwt/) — 애플리케이션 인증과 권한 위임의 기본 구조를 정리했다.

## 참고 자료

- [Workforce Identity Federation](https://docs.cloud.google.com/iam/docs/workforce-identity-federation) — 외부 IdP, SSO, OIDC·SAML 2.0, 사용자와 Workload Identity Federation의 차이를 확인했다.
- [Configure identity provider](https://docs.cloud.google.com/gemini/enterprise/docs/configure-identity-provider?hl=en) — Microsoft Entra ID와 Microsoft 365 Data Ingestion·Data Federation의 인증 조건, 그룹과 속성 매핑을 확인했다.
- [Overview of VPC Service Controls](https://docs.cloud.google.com/vpc-service-controls/docs/overview) — Service Perimeter, IAM과 독립적인 보안 계층, 데이터 유출 위험 완화 범위를 확인했다.
- [Secure your app with VPC Service Controls](https://docs.cloud.google.com/gemini/enterprise/docs/use-vpc-service-controls) — Gemini Enterprise의 서비스 경계 적용과 Access Context Manager 연계를 확인했다.
- [Access Context Manager Overview](https://docs.cloud.google.com/access-context-manager/docs/overview) — Access Level과 기기·IP·사용자 신원 조건을 확인했다.
- [Gemini Enterprise security overview](https://docs.cloud.google.com/gemini/enterprise/docs/security-overview) — Gemini Enterprise의 인증과 보안 범위를 교차 확인했다.
- [Register and manage ADK agents hosted on Agent Runtime](https://docs.cloud.google.com/gemini/enterprise/docs/register-and-manage-an-adk-agent) — 도구 호출 시 사용자 동의와 Agent 등록 관계를 확인했다.
- [Agent Identity overview](https://docs.cloud.google.com/gemini-enterprise-agent-platform/govern/agent-identity-overview) — Agent 전용 주체, User-delegated authority, 감사 로그의 관계를 확인했다.
- [Agent Platform User 역할](https://docs.cloud.google.com/iam/docs/roles-permissions/aiplatform) — `roles/aiplatform.user`의 적용 영역을 확인했다.
