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
        else resetAgent();
      });
    });

    root.dataset.securityInitialized = 'true';
    if (kind === 'layers') resetLayers();
    else resetAgent();
  });
})();
