(function () {
  'use strict';

  const roots = document.querySelectorAll('[data-rag-visualization]');

  const setText = (root, selector, value) => {
    const element = root.querySelector(selector);
    if (element) element.textContent = value;
  };

  const setActiveButtons = (root, selector, value, dataKey) => {
    root.querySelectorAll(selector).forEach((button) => {
      const active = button.dataset[dataKey] === value;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });
  };

  const commonSlots = {
    progress: { selector: '.rag-visualization__progress', variable: '--rag-progress-height' },
    stage: { selector: '.rag-visualization__stage', variable: '--rag-stage-height' },
    description: { selector: '.rag-visualization__description', variable: '--rag-description-height' }
  };

  const initChunk = (root) => {
    const sourceChunks = [
      '문서를 작은 청크로 나눈다.',
      '각 청크는 검색 단위가 된다.',
      '청크가 너무 작으면 문맥이 끊길 수 있다.'
    ];

    const modes = {
      none: {
        setting: 'chunk_overlap=0',
        overlap: '없음',
        message: '청크마다 한 번씩만 포함되어 경계가 겹치지 않는다.',
        description: 'Overlap이 없으면 같은 원문을 겹치지 않게 나눈다. 청크 경계에서 문맥이 끊길 수 있다.',
        chunks: sourceChunks.map((text, index) => ({ label: `Chunk ${index + 1}`, text }))
      },
      overlap: {
        setting: 'chunk_overlap=50',
        overlap: '앞 청크의 문장 일부',
        message: '앞 청크의 끝부분이 다음 청크의 시작에 다시 포함된다.',
        description: '같은 원문을 유지한 채 앞 청크의 끝부분을 다음 청크의 시작에 반복한다. 이 예시는 이해를 위해 문장 단위로 겹쳐 보인다.',
        chunks: [
          { label: 'Chunk 1', text: `${sourceChunks[0]} ${sourceChunks[1]}`, overlaps: [sourceChunks[1]] },
          { label: 'Chunk 2', text: `${sourceChunks[1]} ${sourceChunks[2]}`, overlaps: [sourceChunks[1], sourceChunks[2]] },
          { label: 'Chunk 3', text: sourceChunks[2], overlaps: [sourceChunks[2]] }
        ]
      }
    };

    const render = (mode) => {
      const data = modes[mode];
      const grid = root.querySelector('[data-rag-chunk-grid]');
      if (grid) {
        grid.replaceChildren();
        data.chunks.forEach((chunk) => {
          const card = document.createElement('article');
          card.className = 'rag-visualization__chunk-card';
          const label = document.createElement('span');
          label.textContent = chunk.label;
          const text = document.createElement('p');
          text.textContent = chunk.text;
          card.append(label, text);
          (chunk.overlaps || []).forEach((value) => {
            const overlap = document.createElement('small');
            overlap.textContent = `Overlap · ${value}`;
            overlap.className = 'is-overlap';
            card.append(overlap);
          });
          grid.append(card);
        });
      }
      setText(root, '[data-rag-chunk-setting]', data.setting);
      setText(root, '[data-rag-chunk-overlap]', data.overlap);
      setText(root, '[data-rag-chunk-message]', data.message);
      setText(root, '[data-rag-chunk-description]', data.description);
      setActiveButtons(root, '[data-rag-chunk-mode]', mode, 'ragChunkMode');
    };

    root.querySelectorAll('[data-rag-chunk-mode]').forEach((button) => {
      button.addEventListener('click', () => render(button.dataset.ragChunkMode));
    });

    render('none');
  };

  const initCosine = (root) => {
    const vectors = {
      A: [0, 1, 1, 1],
      B: [1, 0, 1, 1],
      C: [2, 0, 2, 2]
    };
    const pairs = {
      ab: ['A', 'B'],
      ac: ['A', 'C'],
      bc: ['B', 'C']
    };

    const dot = (left, right) => left.reduce((total, value, index) => total + value * right[index], 0);
    const magnitude = (vector) => Math.sqrt(vector.reduce((total, value) => total + value * value, 0));
    const formatMagnitude = (value) => {
      const rounded = Number(value.toFixed(4));
      return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(4);
    };

    const render = (selection) => {
      const [leftKey, rightKey] = pairs[selection];
      const left = vectors[leftKey];
      const right = vectors[rightKey];
      const product = dot(left, right);
      const leftMagnitude = magnitude(left);
      const rightMagnitude = magnitude(right);
      const similarity = product / (leftMagnitude * rightMagnitude);
      const grid = root.querySelector('[data-rag-cosine-vectors]');

      if (grid) {
        grid.replaceChildren();
        [leftKey, rightKey].forEach((key) => {
          const card = document.createElement('article');
          card.className = 'rag-visualization__vector-card';
          const label = document.createElement('span');
          label.textContent = `벡터 ${key}`;
          const value = document.createElement('code');
          value.textContent = `[${vectors[key].join(', ')}]`;
          card.append(label, value);
          grid.append(card);
        });
      }

      const leftRoot = leftMagnitude === Math.sqrt(3) ? '√3' : '√12';
      const rightRoot = rightMagnitude === Math.sqrt(3) ? '√3' : '√12';
      setText(root, '[data-rag-cosine-dot]', String(product));
      setText(root, '[data-rag-cosine-norm]', `${leftRoot} · ${rightRoot}`);
      setText(root, '[data-rag-cosine-result]', similarity.toFixed(4));
      setText(root, '[data-rag-cosine-calculation]', `dot(${leftKey}, ${rightKey}) / (norm(${leftKey}) · norm(${rightKey})) = ${product} / (${leftRoot} · ${rightRoot}) = ${similarity.toFixed(4)}`);
      setText(root, '[data-rag-cosine-description]', selection === 'bc'
        ? 'B와 C는 C가 B의 각 원소를 2배로 만든 벡터라 크기는 다르지만 방향이 같다. 그래서 코사인 유사도가 1이다.'
        : `${leftKey}와 ${rightKey}의 코사인 유사도는 ${similarity.toFixed(4)}다. 벡터 크기보다 두 벡터가 가리키는 방향을 비교한다.`);
      setActiveButtons(root, '[data-rag-cosine-select]', selection, 'ragCosineSelect');
    };

    root.querySelectorAll('[data-rag-cosine-select]').forEach((button) => {
      button.addEventListener('click', () => render(button.dataset.ragCosineSelect));
    });

    render('ab');
  };

  const initFlow = (root) => {
    const steps = [
      { title: '1단계 · PDF 로딩', active: ['pdf', 'document'], data: '2020_경제금융용어 700선_게시.pdf', reason: 'PDF의 본문과 페이지 정보를 읽어 Document를 만든다.', route: 'PDF → Document', description: 'PDF 파일을 읽은 결과는 단순 문자열이 아니라 본문과 metadata를 담을 수 있는 Document 목록이다.' },
      { title: '2단계 · 문서 전처리', active: ['document', 'chunk'], data: 'Document → Text Chunk', reason: '검색 단위가 될 수 있도록 필요한 문서 범위를 준비한다.', route: 'Document → Text Chunk', description: '최종 PDF 챗봇 예제는 해당 문서에 맞춰 texts[13:]과 texts[:-1]로 앞·뒤 데이터를 제외했다. 모든 PDF에 같은 인덱스를 적용하는 규칙은 아니다.' },
      { title: '3단계 · 문서 임베딩 생성', active: ['chunk', 'embedding-model', 'embedding-vector'], data: 'Text Chunk → Embedding Vector', reason: '텍스트를 의미 비교가 가능한 수치 벡터로 변환한다.', route: 'Chunk → Vector', description: '문서 임베딩은 저장 단계에서 수행한다. 어떤 문장을 가까운 벡터로 표현할지는 임베딩 모델의 역할이다.' },
      { title: '4단계 · Vector Store 저장', active: ['chunk', 'embedding-vector', 'vector-store'], data: '문서 + metadata + 벡터', reason: '질문이 들어왔을 때 다시 문서를 임베딩하지 않도록 저장한다.', route: 'Vector → Vector Store', description: '원본 내용과 metadata를 벡터와 함께 저장해야 검색 결과를 답변 문맥으로 다시 사용할 수 있다.' },
      { title: '5단계 · 사용자 질문', active: ['user-question'], data: '"비트코인이 궁금해"', reason: '사용자가 문서에서 찾고 싶은 내용을 질문한다.', route: 'Question → Query Vector', description: '질의 파이프라인은 문서 인덱싱이 끝난 뒤 사용자의 질문으로 시작한다.' },
      { title: '6단계 · 질문 임베딩', active: ['user-question', 'query-vector'], data: 'Question → Query Vector', reason: '질문도 문서와 비교할 수 있는 벡터로 바꾼다.', route: 'Query Vector → Retriever', description: '문서와 질문은 비교 가능한 같은 벡터 공간에 있어야 한다. 질문을 텍스트 그대로 Vector Store와 비교하지 않는다.' },
      { title: '7단계 · 관련 문서 검색', active: ['query-vector', 'retriever', 'vector-store'], data: 'similarity_search(query)', reason: '질문 벡터와 가까운 문서 벡터를 찾는다.', route: 'Vector Store → Retriever', description: 'Retriever는 질문과 가까운 문서를 Vector Store에서 조회한다. 검색 기준은 Vector Store와 설정에 따라 달라질 수 있다.' },
      { title: '8단계 · 검색 결과 제한', active: ['retriever', 'retrieved-docs'], data: 'Retrieved Documents · k=2', reason: '답변에 사용할 관련 문서를 최대 2개로 제한한다.', route: 'Retriever → Documents', description: '실습의 retriever는 search_kwargs={"k": 2}로 구성했다. k=2가 모든 RAG 서비스에서 최적이라는 의미는 아니다.' },
      { title: '9단계 · Context 결합', active: ['retrieved-docs', 'context'], data: 'doc.page_content × 2', reason: '검색된 문서의 본문을 하나의 context로 합친다.', route: 'Documents → Context', description: 'query_rag()는 검색된 docs의 page_content를 줄바꿈으로 결합해 PromptTemplate에 전달할 context를 만든다.' },
      { title: '10단계 · Prompt 구성', active: ['context', 'prompt'], data: 'context + question', reason: '검색 근거와 실제 질문을 하나의 프롬프트로 구성한다.', route: 'Context + Question → Prompt', description: '검색 결과에 없는 내용은 답변하지 않도록 지시할 수 있지만, 프롬프트만으로 정확성이 보장되는 것은 아니다.' },
      { title: '11단계 · LLM 답변 생성', active: ['prompt', 'llm', 'answer'], data: 'ChatOpenAI(model="gpt-4.1")', reason: 'LLM이 프롬프트에 포함된 검색 결과를 바탕으로 답변을 생성한다.', route: 'Prompt → LLM → Answer', description: 'LLM이 PDF 전체를 직접 읽거나 Vector Store를 직접 검색하는 것이 아니다. 검색 결과가 포함된 프롬프트를 입력으로 받는다.' },
      { title: '12단계 · Gradio에 표시', active: ['answer', 'interface'], data: 'response.content → chat_history', reason: 'Python 함수의 반환값을 사용자 인터페이스에 보여 준다.', route: 'Answer → Gradio UI', description: 'source_documents가 반환값에 포함되어도 원본 예제의 화면에 출처가 자동으로 표시되는 것은 아니다. 화면 표시와 LLM에 이전 대화를 전달하는 일도 구분해야 한다.' }
    ];

    let currentStep = 0;
    const render = (index = currentStep) => {
      const step = steps[index];
      currentStep = index;
      setText(root, '[data-rag-step-title]', step.title);
      setText(root, '[data-rag-step-count]', `${index + 1} / ${steps.length}`);
      setText(root, '[data-rag-flow-data]', step.data);
      setText(root, '[data-rag-flow-reason]', step.reason);
      setText(root, '[data-rag-flow-route]', step.route);
      setText(root, '[data-rag-flow-description]', step.description);
      root.querySelectorAll('[data-rag-node]').forEach((node) => {
        const active = step.active.includes(node.dataset.ragNode);
        node.dataset.state = active ? 'active' : 'idle';
        node.setAttribute('aria-current', active ? 'step' : 'false');
      });

      const previous = root.querySelector('[data-rag-action="previous"]');
      const reset = root.querySelector('[data-rag-action="reset"]');
      const next = root.querySelector('[data-rag-action="next"]');
      if (previous) previous.disabled = index === 0;
      if (reset) reset.disabled = index === 0;
      if (next) next.disabled = index === steps.length - 1;
    };

    const moveTo = (index) => {
      currentStep = Math.max(0, Math.min(index, steps.length - 1));
      render(currentStep);
    };

    root.querySelector('[data-rag-action="previous"]')?.addEventListener('click', () => moveTo(currentStep - 1));
    root.querySelector('[data-rag-action="reset"]')?.addEventListener('click', () => moveTo(0));
    root.querySelector('[data-rag-action="next"]')?.addEventListener('click', () => moveTo(currentStep + 1));
    root.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') moveTo(currentStep - 1);
      if (event.key === 'ArrowRight') moveTo(currentStep + 1);
      if (event.key === 'Home') moveTo(0);
      if (event.key === 'End') moveTo(steps.length - 1);
    });

    const lock = () => {
      if (window.InteractiveLayout) {
        window.InteractiveLayout.lockHeights({ root, renderStep: render, stepCount: steps.length, currentStep, slots: commonSlots });
      } else {
        render(currentStep);
      }
    };

    render(0);
    lock();
    if (window.InteractiveLayout) window.InteractiveLayout.watchResize(lock);
  };

  const setLoopActors = (root, activeActors) => {
    const active = new Set(activeActors);
    root.querySelectorAll('[data-react-actor]').forEach((actor) => {
      actor.dataset.state = active.has(actor.dataset.reactActor) ? 'active' : 'idle';
    });
  };

  const initReactLoop = (root) => {
    const steps = [
      {
        title: '1단계 · 질문과 도구 목록',
        active: ['question', 'prompt'],
        tool: '아직 선택하지 않음',
        input: '아직 출력하지 않음',
        observation: '아직 실행하지 않음',
        iteration: '0 / 10',
        scratchpad: '(빈 문자열)',
        description: '질문과 사용 가능한 도구를 프롬프트에 넣고 LLM 호출을 준비한다.'
      },
      {
        title: '2단계 · LLM 호출',
        active: ['prompt', 'llm'],
        tool: 'LLM 출력 대기',
        input: 'Question + tools + agent_scratchpad',
        observation: '아직 실행하지 않음',
        iteration: '1 / 10',
        scratchpad: '(빈 문자열)',
        description: '`_render_prompt()`가 도구 정보와 질문을 하나의 문자열로 구성하고 LLM을 호출한다.'
      },
      {
        title: '3단계 · 미국 ICT 도구 선택',
        active: ['llm', 'tool'],
        tool: 'usa_ict_trend_searcher',
        input: '미국 ICT 산업의 주요 정책 동향',
        observation: '도구 실행 전',
        iteration: '1 / 10',
        scratchpad: 'Thought: 미국의 ICT 주요 정책 동향을 파악하기 위해 관련 도구를 사용해야 합니다.\nAction: usa_ict_trend_searcher\nAction Input: 미국 ICT 산업의 주요 정책 동향',
        description: 'LLM이 도구 이름과 입력값을 문자열로 출력한다. 이 문자열 자체가 검색을 실행하지는 않는다.'
      },
      {
        title: '4단계 · 미국 ICT 검색 결과',
        active: ['tool', 'observation', 'scratchpad'],
        tool: 'usa_ict_trend_searcher',
        input: '미국 ICT 산업의 주요 정책 동향',
        observation: '미국 ICT 정책 PDF의 반도체·AI·사이버보안 등 검색 결과',
        iteration: '1 / 10',
        scratchpad: 'Thought: 미국의 ICT 주요 정책 동향을 파악하기 위해 관련 도구를 사용해야 합니다.\nAction: usa_ict_trend_searcher\nAction Input: 미국 ICT 산업의 주요 정책 동향\nObservation: 미국 ICT 정책 PDF 검색 결과가 반환됨',
        description: 'Python 코드가 `tool_map[tool].invoke(action_input)`을 실행하고 반환값을 Observation으로 바꾼다.'
      },
      {
        title: '5단계 · 일본 ICT 도구 선택',
        active: ['llm', 'tool', 'scratchpad'],
        tool: 'japan_ict_trend_searcher',
        input: '일본 ICT 산업의 주요 정책 동향',
        observation: '이전 검색 결과를 확인한 뒤 다음 도구를 선택하는 중',
        iteration: '2 / 10',
        scratchpad: '...\nObservation: 미국 ICT 정책 PDF 검색 결과가 반환됨\n\nThought: 이제 일본의 ICT 주요 정책 동향을 조사하겠습니다.\nAction: japan_ict_trend_searcher\nAction Input: 일본 ICT 산업의 주요 정책 동향',
        description: '앞선 Observation이 다음 판단의 입력이 된다. 복합 질문이라 일본 자료를 추가로 찾는다.'
      },
      {
        title: '6단계 · 일본 ICT 검색 결과',
        active: ['tool', 'observation', 'scratchpad'],
        tool: 'japan_ict_trend_searcher',
        input: '일본 ICT 산업의 주요 정책 동향',
        observation: '일본 ICT 정책 PDF의 반도체·디지털 사회·6G 등 검색 결과',
        iteration: '2 / 10',
        scratchpad: '...\nObservation: 미국 ICT 정책 PDF 검색 결과가 반환됨\nThought: 일본의 ICT 주요 정책 동향을 조사하겠습니다.\nAction: japan_ict_trend_searcher\nAction Input: 일본 ICT 산업의 주요 정책 동향\nObservation: 일본 ICT 정책 PDF 검색 결과가 반환됨',
        description: 'Observation이 Scratchpad에 누적되면서 비교에 필요한 근거가 한 프롬프트 안에 남는다.'
      },
      {
        title: '7단계 · 미국 블록체인 도구 선택',
        active: ['llm', 'tool', 'scratchpad'],
        tool: 'usa_blockchain_trend_searcher',
        input: '미국 블록체인 스타트업 지원 제도',
        observation: '미국·일본 ICT 결과를 바탕으로 세 번째 검색을 준비',
        iteration: '3 / 10',
        scratchpad: '...\nObservation: 일본 ICT 정책 PDF 검색 결과가 반환됨\n\nThought: 이제 미국의 블록체인 스타트업 지원 제도를 조사하겠습니다.\nAction: usa_blockchain_trend_searcher\nAction Input: 미국 블록체인 스타트업 지원 제도',
        description: '노트북에 저장된 복합 질의 로그에서는 세 번째로 미국 블록체인 도구를 선택했다.'
      },
      {
        title: '8단계 · 세 번째 Observation 누적',
        active: ['tool', 'observation', 'scratchpad'],
        tool: 'usa_blockchain_trend_searcher',
        input: '미국 블록체인 스타트업 지원 제도',
        observation: '미국 블록체인 동향 PDF의 시장 진출·기술 실증 관련 검색 결과',
        iteration: '3 / 10',
        scratchpad: '...\nObservation: 미국 ICT 정책 PDF 검색 결과가 반환됨\nObservation: 일본 ICT 정책 PDF 검색 결과가 반환됨\nAction: usa_blockchain_trend_searcher\nAction Input: 미국 블록체인 스타트업 지원 제도\nObservation: 미국 블록체인 동향 PDF 검색 결과가 반환됨',
        description: '도구 반환값은 문자열로 정리되어 다음 LLM 호출에 전달된다. 도구 실행은 여기서 Python 코드가 담당했다.'
      },
      {
        title: '9단계 · 정보 충분성 판단',
        active: ['scratchpad', 'llm'],
        tool: '추가 도구 없음',
        input: '누적 Observation을 바탕으로 최종 답변 작성',
        observation: '세 자료의 근거가 Scratchpad에 있음',
        iteration: '4 / 10',
        scratchpad: '...\nObservation: 미국 ICT 정책 PDF 검색 결과가 반환됨\nObservation: 일본 ICT 정책 PDF 검색 결과가 반환됨\nObservation: 미국 블록체인 동향 PDF 검색 결과가 반환됨\n\nThought: 이제 최종 답변을 알겠습니다.',
        description: '정보가 충분하다고 판단하면 더 이상 도구를 호출하지 않고 Final Answer를 준비한다.'
      },
      {
        title: '10단계 · Final Answer 반환',
        active: ['llm', 'final'],
        tool: '도구 실행 종료',
        input: '최종 답변을 한글로 작성',
        observation: '최종 답변 반환',
        iteration: '4 / 10 · 종료',
        scratchpad: '...\nThought: 이제 최종 답변을 알겠습니다.\nFinal Answer: 미국과 일본의 ICT 정책을 비교하고 미국 블록체인 지원 내용을 정리한 답변',
        description: 'Final Answer가 파싱되면 `run_react()`는 결과를 반환하고 불필요한 도구 실행을 이어 가지 않는다.'
      }
    ];

    let currentStep = 0;
    const render = (index = currentStep) => {
      const step = steps[index];
      currentStep = index;
      setText(root, '[data-react-loop-step-title]', step.title);
      setText(root, '[data-react-loop-step-count]', `${index + 1} / ${steps.length}`);
      setText(root, '[data-react-loop-tool]', step.tool);
      setText(root, '[data-react-loop-input]', step.input);
      setText(root, '[data-react-loop-observation]', step.observation);
      setText(root, '[data-react-loop-iteration]', step.iteration);
      setText(root, '[data-react-loop-scratchpad]', step.scratchpad);
      setText(root, '[data-react-loop-description]', step.description);
      setLoopActors(root, step.active);
      const previous = root.querySelector('[data-rag-action="previous"]');
      const reset = root.querySelector('[data-rag-action="reset"]');
      const next = root.querySelector('[data-rag-action="next"]');
      if (previous) previous.disabled = index === 0;
      if (reset) reset.disabled = index === 0;
      if (next) next.disabled = index === steps.length - 1;
    };
    const moveTo = (index) => render(Math.max(0, Math.min(index, steps.length - 1)));
    root.querySelector('[data-rag-action="previous"]')?.addEventListener('click', () => moveTo(currentStep - 1));
    root.querySelector('[data-rag-action="reset"]')?.addEventListener('click', () => moveTo(0));
    root.querySelector('[data-rag-action="next"]')?.addEventListener('click', () => moveTo(currentStep + 1));
    root.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') moveTo(currentStep - 1);
      if (event.key === 'ArrowRight') moveTo(currentStep + 1);
      if (event.key === 'Home') moveTo(0);
      if (event.key === 'End') moveTo(steps.length - 1);
    });
    const lock = () => window.InteractiveLayout?.lockHeights({ root, renderStep: render, stepCount: steps.length, currentStep, slots: commonSlots });
    render(0);
    lock();
    window.InteractiveLayout?.watchResize(lock);
  };

  const initHistory = (root) => {
    const q1 = '첫 번째 질문';
    const a1 = '첫 번째 답변';
    const q2 = '두 번째 질문';
    const a2 = '두 번째 답변';
    const steps = [
      {
        title: '1단계 · Ch02 튜플을 UI에 직접 반환',
        internal: [],
        ui: ['[message, bot_message]'],
        context: '튜플 기반 chat_history를 Gradio Chatbot에 직접 반환한다.',
        description: 'Python 내부에서는 가능한 표현이지만, Gradio가 요구하는 메시지 형식과 불일치할 수 있다.'
      },
      {
        title: '2단계 · Ch02 role/content로 수정',
        internal: [],
        ui: ['{ role: "user", content: message }', '{ role: "assistant", content: bot_message }'],
        context: '컴포넌트가 요구하는 Messages 형식으로 반환한다.',
        description: 'Gradio UI에 전달하는 데이터만 role과 content를 가진 메시지 목록으로 바꿨다.'
      },
      {
        title: '3단계 · Ch03 첫 질문 기록',
        internal: [[q1, a1]],
        ui: [{ role: 'user', content: q1 }, { role: 'assistant', content: a1 }],
        context: '첫 질문은 화면에 표시되고 ConversationManager에도 다음 요청을 위해 저장된다.',
        description: 'Ch03은 내부 기록에 튜플을 추가하는 동시에 Gradio history에는 별도의 메시지 객체를 추가한다.'
      },
      {
        title: '4단계 · Ch03 두 번째 질문에 맥락 전달',
        internal: [[q1, a1]],
        ui: [{ role: 'user', content: q1 }, { role: 'assistant', content: a1 }, { role: 'user', content: q2 }],
        context: `질문 1: ${q1}\n답변 1: ${a1}\n\n위 대화 맥락을 고려해서 다음 질문에 답변해주세요.\n\n${q2}`,
        description: 'chat_history의 튜플을 순회해 문자열을 만들고 현재 질문 앞에 붙인다. LLM이 자동으로 기억하는 것이 아니다.'
      },
      {
        title: '5단계 · 두 번째 답변을 각각 저장',
        internal: [[q1, a1], [q2, a2]],
        ui: [{ role: 'user', content: q1 }, { role: 'assistant', content: a1 }, { role: 'user', content: q2 }, { role: 'assistant', content: a2 }],
        context: '두 번째 요청이 끝나면 내부 튜플과 UI 메시지가 각자의 목록에 추가된다.',
        description: '내부 기록과 화면 기록은 같은 상태가 아니다. 데이터 전달 대상에 맞춰 자료형을 선택해야 한다.'
      }
    ];
    const format = (value) => JSON.stringify(value, null, 2);
    let currentStep = 0;
    const render = (index = currentStep) => {
      const step = steps[index];
      currentStep = index;
      setText(root, '[data-history-step-title]', step.title);
      setText(root, '[data-history-step-count]', `${index + 1} / ${steps.length}`);
      setText(root, '[data-history-internal]', format(step.internal));
      setText(root, '[data-history-ui]', format(step.ui));
      setText(root, '[data-history-context]', step.context);
      setText(root, '[data-history-description]', step.description);
      const previous = root.querySelector('[data-rag-action="previous"]');
      const reset = root.querySelector('[data-rag-action="reset"]');
      const next = root.querySelector('[data-rag-action="next"]');
      if (previous) previous.disabled = index === 0;
      if (reset) reset.disabled = index === 0;
      if (next) next.disabled = index === steps.length - 1;
    };
    const moveTo = (index) => render(Math.max(0, Math.min(index, steps.length - 1)));
    root.querySelector('[data-rag-action="previous"]')?.addEventListener('click', () => moveTo(currentStep - 1));
    root.querySelector('[data-rag-action="reset"]')?.addEventListener('click', () => moveTo(0));
    root.querySelector('[data-rag-action="next"]')?.addEventListener('click', () => moveTo(currentStep + 1));
    root.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') moveTo(currentStep - 1);
      if (event.key === 'ArrowRight') moveTo(currentStep + 1);
      if (event.key === 'Home') moveTo(0);
      if (event.key === 'End') moveTo(steps.length - 1);
    });
    const lock = () => window.InteractiveLayout?.lockHeights({ root, renderStep: render, stepCount: steps.length, currentStep, slots: commonSlots });
    render(0);
    lock();
    window.InteractiveLayout?.watchResize(lock);
  };

  const initEnterpriseArchitecture = (root) => {
    const descriptions = {
      crm: {
        title: 'CRM',
        description: '고객과 영업 기회가 있는 원본 시스템이다. Connector가 이 데이터에 접근하는 방식과 권한 설정이 검색 범위에 영향을 준다.'
      },
      erp: {
        title: 'ERP',
        description: '주문과 재고 같은 업무 데이터가 있는 원본 시스템이다. 다른 시스템의 데이터와 함께 조회하려면 연결 대상과 검색 범위를 구성해야 한다.'
      },
      docs: {
        title: '문서 저장소',
        description: 'PDF와 매뉴얼처럼 비정형 문서가 있는 원본이다. 문서 내용과 출처 정보를 검색에 활용할 수 있지만, 접근 권한도 함께 고려해야 한다.'
      },
      email: {
        title: '이메일',
        description: '대화와 회의록이 있는 원본이다. 자연어 질문에 활용하려면 연결 방식, 검색 대상, 사용자별 접근 범위를 명확히 해야 한다.'
      },
      database: {
        title: 'Database',
        description: '서비스나 업무 데이터가 구조화되어 있는 원본이다. Data Connector와 Data Store의 구성은 데이터 형식과 연결 방식에 따라 달라질 수 있다.'
      }
    };

    const render = (key) => {
      const data = descriptions[key];
      setText(root, '[data-enterprise-architecture-title]', data.title);
      setText(root, '[data-enterprise-architecture-description]', data.description);
      root.querySelectorAll('[data-enterprise-architecture-node]').forEach((node) => {
        const active = node.dataset.enterpriseArchitectureNode === key;
        node.classList.toggle('is-selected', active);
        node.setAttribute('aria-pressed', String(active));
      });
    };

    root.querySelectorAll('[data-enterprise-architecture-node]').forEach((button) => {
      button.addEventListener('click', () => render(button.dataset.enterpriseArchitectureNode));
    });

    render('crm');
  };

  const initEnterpriseQuery = (root) => {
    const steps = [
      {
        title: '1단계 · Query Input',
        active: ['input'],
        data: '사용자 질문',
        reason: '요청을 자연어 입력으로 받는다.',
        route: 'Query Input → Intelligent Routing',
        description: '사용자의 질문이 들어오면 처리 경로를 판단하기 위한 입력으로 사용한다. 이 단계에서는 아직 특정 Agent나 검색 결과를 실행했다고 보지 않는다.'
      },
      {
        title: '2단계 · Intelligent Routing',
        active: ['input', 'routing'],
        data: '질문의 목적과 특징',
        reason: '검색, Agent, 여러 데이터 활용 중 필요한 처리 경로를 판단한다.',
        route: 'Routing → Agent Selection 또는 Search',
        description: 'Routing은 요청의 종류와 처리 경로를 정하는 개념적인 단계다. 특정 Agent를 선택했다는 의미와는 구분해야 한다.'
      },
      {
        title: '3단계 · Agent Selection',
        active: ['routing', 'selection'],
        data: '영업 자료 정리 Agent',
        reason: '요청에 맞는 Agent가 필요한 경우 선택한다.',
        route: 'Agent Selection → Search / Agent',
        description: '예시 요청에서는 영업 자료를 다루는 Agent가 필요할 수 있다. Agent의 실제 존재와 동작 범위는 연결된 설정에 따라 달라진다.'
      },
      {
        title: '4단계 · Search 또는 Agent Invocation',
        active: ['selection', 'search'],
        data: 'CRM 매출 + 영업 문서',
        reason: '허용된 데이터 소스에서 검색하거나 선택된 Agent와 도구를 호출한다.',
        route: 'Search / Agent → Output Generation',
        description: '정형 데이터와 문서 자료를 함께 활용할 수 있지만, 실제 검색 대상은 연결되어 있고 사용자에게 허용된 데이터로 제한된다.'
      },
      {
        title: '5단계 · Output Generation',
        active: ['search', 'output'],
        data: '요약 답변 + 출처',
        reason: '검색 결과와 처리 결과를 요청에 맞는 형식으로 생성한다.',
        route: 'Output Generation · 종료',
        description: '답변, 요약, 출처, 업무 수행 단계 등 지원되는 결과를 반환한다. 모든 요청이 같은 단계를 모두 거친다고 볼 수는 없다.'
      }
    ];

    let currentStep = 0;
    const render = (index = currentStep) => {
      const step = steps[index];
      currentStep = index;
      setText(root, '[data-enterprise-query-step-title]', step.title);
      setText(root, '[data-enterprise-query-step-count]', `${index + 1} / ${steps.length}`);
      setText(root, '[data-enterprise-query-data]', step.data);
      setText(root, '[data-enterprise-query-reason]', step.reason);
      setText(root, '[data-enterprise-query-route]', step.route);
      setText(root, '[data-enterprise-query-description]', step.description);
      root.querySelectorAll('[data-enterprise-query-node]').forEach((node) => {
        const active = step.active.includes(node.dataset.enterpriseQueryNode);
        node.dataset.state = active ? 'active' : 'idle';
        node.setAttribute('aria-current', active ? 'step' : 'false');
      });

      const previous = root.querySelector('[data-rag-action="previous"]');
      const reset = root.querySelector('[data-rag-action="reset"]');
      const next = root.querySelector('[data-rag-action="next"]');
      if (previous) previous.disabled = index === 0;
      if (reset) reset.disabled = index === 0;
      if (next) next.disabled = index === steps.length - 1;
    };
    const moveTo = (index) => render(Math.max(0, Math.min(index, steps.length - 1)));
    root.querySelector('[data-rag-action="previous"]')?.addEventListener('click', () => moveTo(currentStep - 1));
    root.querySelector('[data-rag-action="reset"]')?.addEventListener('click', () => moveTo(0));
    root.querySelector('[data-rag-action="next"]')?.addEventListener('click', () => moveTo(currentStep + 1));
    root.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') moveTo(currentStep - 1);
      if (event.key === 'ArrowRight') moveTo(currentStep + 1);
      if (event.key === 'Home') moveTo(0);
      if (event.key === 'End') moveTo(steps.length - 1);
    });
    const lock = () => window.InteractiveLayout?.lockHeights({ root, renderStep: render, stepCount: steps.length, currentStep, slots: commonSlots });
    render(0);
    lock();
    window.InteractiveLayout?.watchResize(lock);
  };

  const initEnterpriseAccess = (root) => {
    const access = {
      domingo: {
        allowed: ['opportunities', 'segments'],
        description: 'Domingo는 Opportunities와 Segments에만 접근할 수 있다. Accounts와 Users의 실제 내용은 검색 결과와 LLM context에 포함하지 않는다는 논리적 모델이다.'
      },
      full: {
        allowed: ['opportunities', 'segments', 'accounts', 'users'],
        description: '가상 전체 접근 사용자는 네 가지 예시 데이터에 접근할 수 있다. 실제 조직의 모든 사용자가 이 권한을 가져야 한다는 의미는 아니다.'
      }
    };
    const labels = {
      opportunities: 'Opportunities',
      segments: 'Segments',
      accounts: 'Accounts',
      users: 'Users'
    };

    const render = (user) => {
      const data = access[user];
      setActiveButtons(root, '[data-enterprise-user]', user, 'enterpriseUser');
      root.querySelectorAll('[data-enterprise-resource]').forEach((resource) => {
        const key = resource.dataset.enterpriseResource;
        const allowed = data.allowed.includes(key);
        resource.dataset.state = allowed ? 'allowed' : 'restricted';
        resource.setAttribute('aria-label', `${labels[key]}: ${allowed ? '허용' : '접근 제한'}`);
        const state = resource.querySelector('[data-enterprise-access-state]');
        const detail = resource.querySelector('[data-enterprise-access-detail]');
        if (state) state.textContent = allowed ? '허용' : '접근 제한';
        if (detail) detail.textContent = allowed ? '검색 결과에 포함 가능' : '검색 결과에서 제외';
      });
      setText(root, '[data-enterprise-access-result]', data.allowed.map((key) => labels[key]).join(' · '));
      setText(root, '[data-enterprise-access-description]', data.description);
    };

    root.querySelectorAll('[data-enterprise-user]').forEach((button) => {
      button.addEventListener('click', () => render(button.dataset.enterpriseUser));
    });
    render('domingo');
  };

  const initEnterpriseConnector = (root) => {
    const steps = [
      {
        title: '1단계 · 원본 문서',
        active: ['source'],
        document: '원본에 DOC-001 존재 · Data Store에는 아직 없음',
        acl: '원본 시스템의 HR_GROUP',
        identity: '아직 변환하지 않음',
        description: '원본 시스템에 DOC-001이 있지만 Data Store에는 아직 문서가 없다. Custom Connector는 먼저 외부 시스템의 데이터를 읽는 단계에서 시작한다.'
      },
      {
        title: '2단계 · Fetch',
        active: ['source', 'fetch'],
        document: '문서 내용 + 메타데이터 수집',
        acl: 'HR_GROUP 권한 정보도 함께 수집',
        identity: '외부 식별자를 가져오는 단계',
        description: 'Fetch는 문서 본문만 가져오는 것이 아니라 검색에 필요한 메타데이터와 원본 접근 권한 정보도 함께 읽는다.'
      },
      {
        title: '3단계 · Transform',
        active: ['fetch', 'transform'],
        document: 'DOC-001 · 사내 업무 가이드 · 업무 처리 절차',
        acl: 'ACL: HR_GROUP',
        identity: 'HR_GROUP → hr@example.com',
        description: 'Transform은 수집한 데이터를 문서 형식과 고유 ID로 구성하고, 외부 그룹을 인식 가능한 그룹과 연결한다. 이 단계가 전체 동기화인지 증분 동기화인지를 결정하는 것은 아니다.'
      },
      {
        title: '4단계 · Sync',
        active: ['transform', 'sync'],
        document: '변환된 DOC-001을 Data Store에 업로드',
        acl: 'ACL: HR_GROUP을 문서에 반영',
        identity: 'HR_GROUP → hr@example.com',
        description: 'Sync는 변환된 문서와 ACL을 Data Store에 반영한다. 신규 추가, 기존 문서 갱신 등 구체적인 처리 범위는 선택한 동기화 모드에 따라 달라진다.'
      },
      {
        title: '5단계 · 완료',
        active: ['sync', 'store'],
        document: 'DOC-001 · 검색 가능한 문서',
        acl: 'ACL이 구성된 상태',
        identity: 'HR_GROUP → hr@example.com',
        description: '문서와 접근 권한 정보가 Data Store에 구성되었다. 사용자의 권한을 고려한 검색에 활용할 수 있지만, 실제 제품 내부 구현을 그대로 재현한 결과는 아니다.'
      }
    ];

    let currentStep = 0;
    const render = (index = currentStep) => {
      const step = steps[index];
      currentStep = index;
      setText(root, '[data-enterprise-connector-step-title]', step.title);
      setText(root, '[data-enterprise-connector-step-count]', `${index + 1} / ${steps.length}`);
      setText(root, '[data-enterprise-connector-document]', step.document);
      setText(root, '[data-enterprise-connector-acl]', step.acl);
      setText(root, '[data-enterprise-connector-identity]', step.identity);
      setText(root, '[data-enterprise-connector-description]', step.description);
      root.querySelectorAll('[data-enterprise-connector-node]').forEach((node) => {
        const active = step.active.includes(node.dataset.enterpriseConnectorNode);
        node.dataset.state = active ? 'active' : 'idle';
        node.setAttribute('aria-current', active ? 'step' : 'false');
      });

      const previous = root.querySelector('[data-rag-action="previous"]');
      const reset = root.querySelector('[data-rag-action="reset"]');
      const next = root.querySelector('[data-rag-action="next"]');
      if (previous) previous.disabled = index === 0;
      if (reset) reset.disabled = index === 0;
      if (next) next.disabled = index === steps.length - 1;
    };
    const moveTo = (index) => render(Math.max(0, Math.min(index, steps.length - 1)));
    root.querySelector('[data-rag-action="previous"]')?.addEventListener('click', () => moveTo(currentStep - 1));
    root.querySelector('[data-rag-action="reset"]')?.addEventListener('click', () => moveTo(0));
    root.querySelector('[data-rag-action="next"]')?.addEventListener('click', () => moveTo(currentStep + 1));
    root.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') moveTo(currentStep - 1);
      if (event.key === 'ArrowRight') moveTo(currentStep + 1);
      if (event.key === 'Home') moveTo(0);
      if (event.key === 'End') moveTo(steps.length - 1);
    });
    const lock = () => window.InteractiveLayout?.lockHeights({ root, renderStep: render, stepCount: steps.length, currentStep, slots: commonSlots });
    render(0);
    lock();
    window.InteractiveLayout?.watchResize(lock);
  };

  const initEnterpriseSync = (root) => {
    const doc = (id, title, version, state, label) => ({ id, title, version, state, label });
    const initial = [
      doc('DOC-001', '업무 가이드', 'v1', 'source', '원본'),
      doc('DOC-002', '사내 정책', 'v1', 'source', '원본'),
      doc('DOC-003', '교육 자료', 'v1', 'source', '원본')
    ];
    const steps = [
      {
        title: '1단계 · 최초 전체 동기화 전',
        source: initial,
        store: [],
        mode: '대기',
        target: '전체 문서 3개',
        consistency: '비교 전',
        sourceSummary: '문서 3개',
        storeSummary: '아직 비어 있음',
        description: '원본의 DOC-001, DOC-002, DOC-003을 최초로 Data Store에 구성할 준비를 한다.'
      },
      {
        title: '2단계 · 최초 전체 동기화 완료',
        source: initial,
        store: initial.map((item) => ({ ...item, state: 'synced', label: '동기화됨' })),
        mode: 'Full Sync 완료',
        target: '문서 3개 전체',
        consistency: '일치',
        sourceSummary: '문서 3개',
        storeSummary: '문서 3개',
        description: 'Full Sync가 원본의 전체 상태를 Data Store에 반영했다. 신규·변경·삭제를 포함해 두 시스템이 같은 상태가 되었다.'
      },
      {
        title: '3단계 · 원본 데이터 변경',
        source: [
          doc('DOC-001', '업무 가이드', 'v1', 'unchanged', '변경 없음'),
          doc('DOC-002', '사내 정책', 'v2', 'changed', '변경'),
          doc('DOC-004', '보안 교육', 'v1', 'new', '신규')
        ],
        store: [
          doc('DOC-001', '업무 가이드', 'v1', 'unchanged', '기존 상태'),
          doc('DOC-002', '사내 정책', 'v1', 'changed', '이전 버전'),
          doc('DOC-003', '교육 자료', 'v1', 'deleted', '삭제·미반영')
        ],
        mode: '동기화 전',
        target: 'DOC-002 변경 · DOC-004 추가 · DOC-003 삭제',
        consistency: '불일치 예상',
        sourceSummary: 'DOC-003 삭제, DOC-004 추가',
        storeSummary: '이전 상태 유지',
        description: '원본에서 DOC-002가 v2로 변경되고 DOC-004가 추가되었으며 DOC-003은 삭제되었다. Data Store는 아직 이전 상태를 유지한다.'
      },
      {
        title: '4단계 · Incremental Sync',
        source: [
          doc('DOC-001', '업무 가이드', 'v1', 'unchanged', '변경 없음'),
          doc('DOC-002', '사내 정책', 'v2', 'changed', '변경'),
          doc('DOC-004', '보안 교육', 'v1', 'new', '신규')
        ],
        store: [
          doc('DOC-001', '업무 가이드', 'v1', 'unchanged', '다시 처리 안 함'),
          doc('DOC-002', '사내 정책', 'v2', 'changed', '갱신'),
          doc('DOC-003', '교육 자료', 'v1', 'deleted', '삭제·미반영'),
          doc('DOC-004', '보안 교육', 'v1', 'new', '추가')
        ],
        mode: 'Incremental Sync',
        target: 'DOC-002 · DOC-004',
        consistency: '불일치',
        sourceSummary: 'DOC-002 변경 · DOC-004 신규',
        storeSummary: 'DOC-003 남아 있음',
        description: 'Incremental Sync는 DOC-002와 DOC-004만 처리하고 DOC-001은 다시 전송하지 않는다. 일반적인 증분 동기화만으로는 삭제된 DOC-003이 Data Store에서 제거되지 않는다.'
      },
      {
        title: '5단계 · 정합성 확인',
        source: [
          doc('DOC-001', '업무 가이드', 'v1', 'unchanged', '변경 없음'),
          doc('DOC-002', '사내 정책', 'v2', 'changed', '변경'),
          doc('DOC-004', '보안 교육', 'v1', 'new', '신규')
        ],
        store: [
          doc('DOC-001', '업무 가이드', 'v1', 'unchanged', '일치'),
          doc('DOC-002', '사내 정책', 'v2', 'changed', '일치'),
          doc('DOC-003', '교육 자료', 'v1', 'deleted', '삭제·미반영'),
          doc('DOC-004', '보안 교육', 'v1', 'new', '일치')
        ],
        mode: '검증',
        target: '삭제 처리 또는 Full Sync 필요',
        consistency: 'DOC-003 불일치',
        sourceSummary: '문서 3개',
        storeSummary: '문서 4개',
        description: '신규·변경 데이터는 반영되었지만 원본에는 없는 DOC-003이 Data Store에 남아 있다. 삭제 및 Identity 데이터의 동기화 상태를 별도로 확인해야 한다.'
      },
      {
        title: '6단계 · 전체 동기화 완료',
        source: [
          doc('DOC-001', '업무 가이드', 'v1', 'unchanged', '변경 없음'),
          doc('DOC-002', '사내 정책', 'v2', 'changed', '변경'),
          doc('DOC-004', '보안 교육', 'v1', 'new', '신규')
        ],
        store: [
          doc('DOC-001', '업무 가이드', 'v1', 'unchanged', '일치'),
          doc('DOC-002', '사내 정책', 'v2', 'changed', '일치'),
          doc('DOC-004', '보안 교육', 'v1', 'new', '일치')
        ],
        mode: 'Full Sync 완료',
        target: '원본 전체 상태',
        consistency: '일치',
        sourceSummary: '문서 3개',
        storeSummary: '문서 3개',
        description: 'Full Sync가 원본 전체 상태를 기준으로 Data Store를 갱신해 DOC-003을 제거했다. 증분 동기화의 효율성과 전체 동기화의 정합성 역할을 함께 볼 수 있다.'
      }
    ];

    const renderDocs = (selector, documents) => {
      const container = root.querySelector(selector);
      if (!container) return;
      container.replaceChildren();
      for (let index = 0; index < 4; index += 1) {
        const item = documents[index];
        const card = document.createElement('article');
        card.className = 'rag-visualization__enterprise-sync-doc';
        if (!item) {
          card.classList.add('is-empty');
          card.innerHTML = '<span>빈 슬롯</span><small>최대 문서 4개 기준</small>';
          container.append(card);
          continue;
        }
        card.classList.add(`is-${item.state}`);
        const heading = document.createElement('strong');
        heading.textContent = item.id;
        const title = document.createElement('span');
        title.textContent = item.title;
        const version = document.createElement('small');
        version.textContent = `${item.version} · ${item.label}`;
        card.append(heading, title, version);
        container.append(card);
      }
    };

    let currentStep = 0;
    const render = (index = currentStep) => {
      const step = steps[index];
      currentStep = index;
      setText(root, '[data-enterprise-sync-step-title]', step.title);
      setText(root, '[data-enterprise-sync-step-count]', `${index + 1} / ${steps.length}`);
      setText(root, '[data-enterprise-sync-source-summary]', step.sourceSummary);
      setText(root, '[data-enterprise-sync-store-summary]', step.storeSummary);
      setText(root, '[data-enterprise-sync-mode]', step.mode);
      setText(root, '[data-enterprise-sync-target]', step.target);
      setText(root, '[data-enterprise-sync-consistency]', step.consistency);
      setText(root, '[data-enterprise-sync-description]', step.description);
      renderDocs('[data-enterprise-sync-source]', step.source);
      renderDocs('[data-enterprise-sync-store]', step.store);

      const previous = root.querySelector('[data-rag-action="previous"]');
      const reset = root.querySelector('[data-rag-action="reset"]');
      const next = root.querySelector('[data-rag-action="next"]');
      if (previous) previous.disabled = index === 0;
      if (reset) reset.disabled = index === 0;
      if (next) next.disabled = index === steps.length - 1;
    };
    const moveTo = (index) => render(Math.max(0, Math.min(index, steps.length - 1)));
    root.querySelector('[data-rag-action="previous"]')?.addEventListener('click', () => moveTo(currentStep - 1));
    root.querySelector('[data-rag-action="reset"]')?.addEventListener('click', () => moveTo(0));
    root.querySelector('[data-rag-action="next"]')?.addEventListener('click', () => moveTo(currentStep + 1));
    root.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') moveTo(currentStep - 1);
      if (event.key === 'ArrowRight') moveTo(currentStep + 1);
      if (event.key === 'Home') moveTo(0);
      if (event.key === 'End') moveTo(steps.length - 1);
    });
    const lock = () => window.InteractiveLayout?.lockHeights({ root, renderStep: render, stepCount: steps.length, currentStep, slots: commonSlots });
    render(0);
    lock();
    window.InteractiveLayout?.watchResize(lock);
  };

  roots.forEach((root) => {
    if (root.dataset.ragInitialized === 'true') return;
    root.dataset.ragInitialized = 'true';
    const kind = root.dataset.ragKind;
    if (kind === 'chunk') initChunk(root);
    if (kind === 'cosine') initCosine(root);
    if (kind === 'rag-flow') initFlow(root);
    if (kind === 'react-loop') initReactLoop(root);
    if (kind === 'agent-history') initHistory(root);
    if (kind === 'enterprise-architecture') initEnterpriseArchitecture(root);
    if (kind === 'enterprise-query') initEnterpriseQuery(root);
    if (kind === 'enterprise-access') initEnterpriseAccess(root);
    if (kind === 'enterprise-connector') initEnterpriseConnector(root);
    if (kind === 'enterprise-sync') initEnterpriseSync(root);
  });
})();
