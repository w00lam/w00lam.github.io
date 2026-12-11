(function () {
  'use strict';

  const roots = document.querySelectorAll('[data-security-visualization]');

  roots.forEach((root) => {
    if (root.dataset.securityInitialized === 'true') {
      return;
    }

    const kind = root.dataset.securityKind;
    const result = root.querySelector('[data-security-result]');
    const buttons = [...root.querySelectorAll('[data-security-action]')];
    const stateElements = [...root.querySelectorAll('[data-security-state]')];
    let draftCreated = false;
    let decision = null;

    const getValue = (name) => root.querySelector(`input[name="${name}"]:checked`)?.value;
    const setState = (name, text) => {
      const element = stateElements.find((item) => item.dataset.securityState === name);
      if (element) {
        element.textContent = text;
      }
    };

    const setText = (selector, text) => {
      const element = root.querySelector(selector);
      if (element) {
        element.textContent = text;
      }
    };

    let armorStep = 0;

    const armorBaseStates = {
      user: '대기',
      input: '대기',
      assistant: '대기',
      output: '대기',
      response: '대기',
      log: '기록 전'
    };

    const getArmorSteps = () => {
      const scenario = getValue(`${root.id}-scenario`);
      const enforcement = getValue(`${root.id}-enforcement`);
      const failureMode = getValue(`${root.id}-failure`);
      const inspectOnly = enforcement === 'inspect';

      if (scenario === 'injection') {
        return [
          {
            title: '사용자 요청',
            description: '시스템 지침을 우회하려는 요청이 입력 정책으로 들어온다.',
            result: 'Prompt Injection 또는 Jailbreak 검사를 시작한다.',
            states: { user: '우회 요청 도착', input: '검사 중' }
          },
          {
            title: '입력 정책 탐지',
            description: '입력 정책이 의도하지 않은 동작을 유도할 가능성을 탐지한다.',
            result: '정책 위반 탐지 결과를 Detection Log에 남긴다.',
            states: { user: '전달 대기', input: '위반 탐지', log: '탐지 기록' }
          },
          ...(inspectOnly
            ? [
                {
                  title: '탐지 후 계속',
                  description: 'Inspect Only에서는 탐지 사실을 기록하지만 요청을 차단하지 않는다.',
                  result: '탐지된 요청도 AI Assistant로 계속 전달된다.',
                  states: { input: '기록 후 계속', assistant: '처리 중', log: '탐지 기록' }
                },
                {
                  title: '응답 생성',
                  description: 'AI Assistant가 응답을 생성한 뒤 출력 정책으로 전달한다.',
                  result: '출력 정책은 별도의 출력 검사 템플릿으로 동작한다.',
                  states: { assistant: '응답 생성', output: '검사 대기', log: '탐지 기록' }
                },
                {
                  title: '응답 전달',
                  description: '출력 정책에서 추가 위반이 탐지되지 않았다는 교육용 상황을 가정한다.',
                  result: 'Inspect Only에서 입력 탐지는 기록됐지만 응답은 사용자에게 전달된다.',
                  states: { output: '검사 통과', response: '전달됨', log: '탐지 기록' }
                }
              ]
            : [
                {
                  title: '입력 차단',
                  description: 'Inspect and Block에서는 입력 정책 위반이 모델에 전달되기 전에 요청을 막는다.',
                  result: '입력 요청을 차단한다. AI Assistant는 호출하지 않는다.',
                  states: { input: '차단', response: '전달 안 함', log: '탐지 기록' }
                }
              ])
        ];
      }

      if (scenario === 'sensitive-output') {
        return [
          {
            title: '사용자 요청',
            description: '정상적인 질문이 입력 정책으로 들어온다.',
            result: '입력 정책의 검사를 시작한다.',
            states: { user: '요청 도착', input: '검사 중' }
          },
          {
            title: '입력 검사 통과',
            description: '입력 단계에서 차단할 위반이 없어 AI Assistant로 전달한다.',
            result: 'AI Assistant가 연결된 데이터와 모델을 바탕으로 응답을 만든다.',
            states: { input: '검사 통과', assistant: '처리 중' }
          },
          {
            title: '출력 정책 탐지',
            description: '응답에 민감정보가 포함될 가능성을 출력 정책이 탐지한다.',
            result: '응답을 사용자에게 보내기 전에 탐지 결과를 기록한다.',
            states: { assistant: '응답 생성', output: '민감정보 탐지', log: '탐지 기록' }
          },
          ...(inspectOnly
            ? [
                {
                  title: '탐지 후 전달',
                  description: 'Inspect Only에서는 탐지 결과를 기록하지만 응답을 차단하지 않는다.',
                  result: '민감정보 탐지 이벤트를 기록하고 응답은 전달한다.',
                  states: { output: '기록 후 계속', response: '전달됨', log: '탐지 기록' }
                }
              ]
            : [
                {
                  title: '출력 차단',
                  description: 'Inspect and Block에서는 정책에 위반되는 응답을 사용자에게 전달하지 않는다.',
                  result: '민감정보가 포함된 응답을 차단한다.',
                  states: { output: '차단', response: '전달 안 함', log: '탐지 기록' }
                }
              ])
        ];
      }

      if (scenario === 'failure') {
        const failOpen = failureMode === 'open';
        return [
          {
            title: '검사 대상 도착',
            description: '요청 또는 응답이 Model Armor 검사를 기다리는 상태다.',
            result: '검사 서비스의 상태를 확인한다.',
            states: { user: '요청 도착', input: '검사 대기' }
          },
          {
            title: '검사 서비스 장애',
            description: '콘텐츠를 검사해야 하지만 검사 서비스를 사용할 수 없다.',
            result: '정책 위반 탐지와 서비스 장애를 구분해 처리한다.',
            states: { input: '검사 불가', log: '장애 기록' }
          },
          {
            title: failOpen ? 'Fail-Open 적용' : 'Fail-Closed 적용',
            description: failOpen
              ? 'Fail-Open은 검사하지 못한 콘텐츠도 서비스 연속성을 위해 계속 처리한다.'
              : 'Fail-Closed는 검증이 끝나지 않은 콘텐츠를 전달하지 않는다.',
            result: failOpen ? '검사 없이 요청 처리를 계속한다.' : '검사할 수 없어 요청을 차단한다.',
            states: { input: failOpen ? '검사 없이 계속' : '차단', log: '장애 기록' }
          },
          ...(failOpen
            ? [
                {
                  title: '처리 결과',
                  description: '검사 서비스 장애 시 Fail-Open을 선택한 교육용 흐름이다.',
                  result: '요청을 허용하지만 검사되지 않은 콘텐츠가 전달될 위험이 남는다.',
                  states: { assistant: '처리 중', response: '전달됨', log: '장애 기록' }
                }
              ]
            : [])
        ];
      }

      return [
        {
          title: '사용자 요청',
          description: '정상적인 요청이 입력 정책으로 들어온다.',
          result: '입력 정책에서 요청 콘텐츠를 검사한다.',
          states: { user: '요청 도착', input: '검사 중' }
        },
        {
          title: '입력 검사 통과',
          description: '입력 정책에서 차단할 위반이 없어 AI Assistant로 전달한다.',
          result: 'AI Assistant가 요청을 처리한다.',
          states: { input: '검사 통과', assistant: '처리 중' }
        },
        {
          title: '응답 생성',
          description: 'AI Assistant가 응답을 만든 뒤 출력 정책으로 전달한다.',
          result: '출력 정책에서 모델 응답을 검사한다.',
          states: { assistant: '응답 생성', output: '검사 대기' }
        },
        {
          title: '출력 검사 통과',
          description: '출력 정책에서 차단할 위반이 없는 응답을 확인한다.',
          result: '응답을 사용자에게 전달할 수 있다.',
          states: { output: '검사 통과', response: '전달 준비' }
        },
        {
          title: '사용자 응답',
          description: '입력과 출력 정책을 모두 통과한 응답이 사용자에게 전달된다.',
          result: '정상 요청의 개념적인 처리 흐름이 끝났다.',
          states: { output: '검사 통과', response: '전달됨' }
        }
      ];
    };

    const renderArmorStep = () => {
      const steps = getArmorSteps();
      armorStep = Math.min(armorStep, steps.length - 1);
      const step = steps[armorStep];
      Object.entries(armorBaseStates).forEach(([name, text]) => setState(name, text));
      Object.entries(step.states).forEach(([name, text]) => setState(name, text));
      setText('[data-security-step-title]', step.title);
      setText('[data-security-step-count]', `${armorStep + 1} / ${steps.length}`);
      setText('[data-security-description]', step.description);
      result.textContent = step.result;
      const previous = root.querySelector('[data-security-action="previous"]');
      const next = root.querySelector('[data-security-action="next"]');
      const failureControl = root.querySelector('[data-security-failure-control]');
      if (previous) previous.disabled = armorStep === 0;
      if (next) next.disabled = armorStep === steps.length - 1;
      if (failureControl) failureControl.hidden = getValue(`${root.id}-scenario`) !== 'failure';
    };

    const resetArmor = () => {
      armorStep = 0;
      renderArmorStep();
    };

    const moveArmorStep = (direction) => {
      const steps = getArmorSteps();
      armorStep = Math.max(0, Math.min(armorStep + direction, steps.length - 1));
      renderArmorStep();
    };

    const renderObservability = () => {
      const instrumentation = root.querySelector('[data-security-toggle="instrumentation"]');
      const contentLogging = root.querySelector('[data-security-toggle="content-logging"]');
      const loggingEnabled = Boolean(instrumentation?.checked && contentLogging?.checked);
      const instrumentationEnabled = Boolean(instrumentation?.checked);
      const logAccess = getValue(`${root.id}-log-access`) === 'allow';

      if (contentLogging) {
        contentLogging.disabled = !instrumentationEnabled;
        if (!instrumentationEnabled) contentLogging.checked = false;
      }

      setState('user', instrumentationEnabled ? '요청 수신' : '요청 대기');
      setState('assistant', instrumentationEnabled ? '처리 추적' : '처리 전');
      setState('data', instrumentationEnabled ? '접근 경로 기록' : '접근 전');
      setState('logging', !instrumentationEnabled ? '기록 전' : loggingEnabled ? '전체 콘텐츠 기록 가능' : '메타데이터 기록');
      setState('viewer', !instrumentationEnabled ? '권한 확인 전' : logAccess ? '조회 가능' : '조회 제한');

      setText('[data-security-observability-message]', !instrumentationEnabled
        ? 'OpenTelemetry 계측이 꺼져 있어 이 설정을 통한 추적 정보가 수집되지 않는다.'
        : loggingEnabled
          ? logAccess
            ? '전체 프롬프트와 응답이 로그에 기록될 수 있고, Log Viewer 권한이 있는 사용자가 조회할 수 있다.'
            : '전체 프롬프트와 응답이 로그에 기록될 수 있지만, Log Viewer 권한이 제한되어 조회할 수 없다.'
          : '추적 정보는 확인할 수 있지만 전체 프롬프트와 응답은 기록하지 않는다.');
      setText('[data-security-observability-request]', instrumentationEnabled ? 'trace-id=masked-42' : '수집 전');
      setText('[data-security-observability-content]', !loggingEnabled
        ? '표시하지 않음'
        : logAccess
          ? '고객 ***-****가 포함된 응답 예시'
          : '기록됨 · 조회 제한');
      setText('[data-security-observability-risk]', loggingEnabled ? 'PII 포함 가능' : '전체 콘텐츠 미기록');
    };

    const resetObservability = () => {
      const instrumentation = root.querySelector('[data-security-toggle="instrumentation"]');
      const contentLogging = root.querySelector('[data-security-toggle="content-logging"]');
      const allowed = root.querySelector(`input[name="${root.id}-log-access"][value="allow"]`);
      if (instrumentation) instrumentation.checked = false;
      if (contentLogging) contentLogging.checked = false;
      if (allowed) allowed.checked = true;
      renderObservability();
    };

    const resetLayers = () => {
      setState('user', '요청 대기');
      setState('iam', '권한 확인 전');
      setState('context', '환경 확인 전');
      setState('service', '요청 대기');
      result.textContent = '조건을 선택한 뒤 접근 요청을 눌러 결과를 확인한다.';
    };

    const requestAccess = () => {
      const iam = getValue(`${root.id}-iam`);
      const context = getValue(`${root.id}-context`);
      const allowed = iam === 'allow' && context === 'allow';
      setState('user', '요청 중');
      setState('iam', iam === 'allow' ? '허용' : '권한 부족');
      setState('context', context === 'allow' ? '허용' : '환경 제한');
      setState('service', allowed ? '접근 허용' : '접근 제한');
      result.textContent = allowed
        ? 'IAM 권한과 접근 환경 조건이 모두 충족되어 보호된 서비스 접근을 허용한다.'
        : iam !== 'allow'
          ? 'IAM 권한이 부족해 접근을 제한한다. 허용된 환경이어도 권한 검사를 통과하지 못한다.'
          : 'IAM 권한은 있지만 접근 환경 조건이 맞지 않아 서비스 경계 정책으로 제한한다.';
    };

    const setActionButtons = () => {
      const approve = root.querySelector('[data-security-action="approve"]');
      const reject = root.querySelector('[data-security-action="reject"]');
      const sendable = getValue(`${root.id}-scope`) === 'send';
      if (approve) approve.disabled = !draftCreated || !sendable || decision !== null;
      if (reject) reject.disabled = !draftCreated || decision !== null;
    };

    const resetAgent = () => {
      draftCreated = false;
      decision = null;
      setState('user', 'Scope 선택');
      setState('agent', '대기');
      setState('draft', '생성 전');
      setState('service', '실행 전');
      result.textContent = '읽기 전용 또는 발송 가능 Scope를 선택한 뒤 초안을 생성한다.';
      setActionButtons();
    };

    const createDraft = () => {
      draftCreated = true;
      decision = null;
      const sendable = getValue(`${root.id}-scope`) === 'send';
      setState('user', sendable ? '발송 Scope 위임' : '읽기 전용 Scope 위임');
      setState('agent', '초안 생성');
      setState('draft', '검토 대기');
      setState('service', sendable ? '승인 대기' : '권한 없음');
      result.textContent = sendable
        ? '초안이 생성됐다. 발송 Scope가 있지만 사용자가 승인하기 전까지 발송하지 않는다.'
        : '초안이 생성됐다. 읽기 전용 Scope에는 발송 권한이 없어 승인하더라도 메일을 보낼 수 없다.';
      setActionButtons();
    };

    const decide = (nextDecision) => {
      decision = nextDecision;
      const sendable = getValue(`${root.id}-scope`) === 'send';
      if (nextDecision === 'approve' && sendable) {
        setState('service', '시뮬레이션 발송 완료');
        result.textContent = '사용자 승인을 확인하고 발송 요청을 실행했다. 실제 이메일은 보내지 않았다.';
      } else if (nextDecision === 'approve') {
        setState('service', '권한 없음');
        result.textContent = '사용자가 승인했지만 읽기 전용 Scope에는 발송 권한이 없어 작업을 실행하지 않았다.';
      } else {
        setState('service', '발송 취소');
        result.textContent = '사용자가 발송을 거부해 외부 이메일 서비스를 호출하지 않았다.';
      }
      setActionButtons();
    };

    const handleAction = (action) => {
      if (kind === 'layers') {
        if (action === 'request') requestAccess();
        if (action === 'reset') resetLayers();
        return;
      }

      if (kind === 'model-armor') {
        if (action === 'previous') moveArmorStep(-1);
        if (action === 'next') moveArmorStep(1);
        if (action === 'reset') resetArmor();
        return;
      }

      if (kind === 'observability') {
        if (action === 'reset') resetObservability();
        return;
      }

      if (action === 'draft') createDraft();
      if (action === 'approve' || action === 'reject') decide(action);
      if (action === 'reset') resetAgent();
    };

    buttons.forEach((button) => {
      button.addEventListener('click', () => handleAction(button.dataset.securityAction));
    });

    root.querySelectorAll('input[type="radio"]').forEach((input) => {
      input.addEventListener('change', () => {
        if (kind === 'layers') resetLayers();
        else if (kind === 'model-armor') resetArmor();
        else if (kind === 'observability') renderObservability();
        else resetAgent();
      });
    });

    root.querySelectorAll('input[type="checkbox"]').forEach((input) => {
      input.addEventListener('change', () => {
        if (kind === 'observability') renderObservability();
      });
    });

    root.dataset.securityInitialized = 'true';
    if (kind === 'layers') resetLayers();
    else if (kind === 'model-armor') resetArmor();
    else if (kind === 'observability') resetObservability();
    else resetAgent();
  });
})();
