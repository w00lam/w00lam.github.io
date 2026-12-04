---
title: "ReAct Agent — 도구 선택과 실행 결과로 이어지는 반복 루프"
date: 2026-12-04
categories: [TIL, AI, Backend]
tags: [ReAct, Agent, RAG, LLM, Retriever, Chroma, Gradio, LangChain, TIL, Backend]
permalink: /posts/react-agent/
---

어제는 [RAG와 PDF 챗봇 — 문서는 어떻게 검색 가능한 데이터가 될까?](/posts/rag-pdf-chatbot/)를 따라가며 PDF를 Document로 읽고, 청크와 임베딩을 거쳐 Vector Store와 Retriever로 연결하는 과정을 확인했다. 질문이 들어오면 Retriever가 관련 문서를 찾고, 그 결과를 Prompt에 넣어 LLM이 답변을 만드는 구조였다.

오늘은 같은 검색 기반 구조에서 한 단계 더 나아갔다. 검색 함수를 애플리케이션 코드가 항상 같은 위치에서 호출하는 대신, LLM이 질문을 보고 어떤 검색 도구가 필요한지 선택하도록 만들었다. 검색 결과를 확인한 뒤 다른 도구를 더 사용할지, 최종 답변을 반환할지도 다시 판단한다. 이 흐름을 직접 구현한 자료가 [AI Agent Tutorial - Ch03 ReAct Agent](https://github.com/ai-agent-kr/agent-tutorial/blob/main/Ch03/ch03_REACT_AGENT.ipynb) Notebook이다.

실습을 따라가면서 ReAct가 단순히 LLM에 “생각해 보라”고 요청하는 기능이 아니라는 점을 알게 됐다. LLM의 출력 형식을 정하고, 애플리케이션이 그 출력을 파싱하고, 허용된 도구를 실행한 뒤 결과를 다시 프롬프트에 넣어야 한다. 어제 Gradio에서 겪었던 오류도 오늘 코드와 비교하면서 자료형 자체와 외부 컴포넌트의 데이터 계약을 구분해 볼 수 있었다.

## 1. 단순 RAG에서 ReAct Agent로

어제 구현한 PDF 챗봇의 질의 흐름은 비교적 분명했다.

~~~text
사용자 질문
→ Retriever 호출
→ 검색 결과를 context로 결합
→ Prompt 구성
→ LLM 답변 생성
~~~

query_rag() 안에서 retriever.invoke(question)을 호출하고, 반환된 Document의 page_content를 합쳐 PromptTemplate에 넣었다. 질문에 따라 검색어는 달라지지만, 검색을 수행하는 위치와 답변을 생성하는 순서는 코드에 미리 정해져 있다.

오늘의 Agent는 검색을 다음처럼 다룬다.

~~~text
사용자 질문
→ LLM 호출
→ Action과 Action Input 파싱
→ 선택한 검색 도구 실행
→ Observation 기록
→ 추가 도구 실행 또는 Final Answer
~~~

Agent가 RAG를 없애는 것은 아니다. Ch03에서는 어제 사용한 PDF 로딩, 청킹, 임베딩, Chroma, Retriever 흐름을 그대로 검색 도구 안에 넣었다. 달라진 점은 Retriever를 호출하는 시점과 대상을 LLM의 판단에 따라 선택할 수 있게 만든 것이다.

단순 RAG는 한 번만 검색할 수밖에 있는 구조라는 뜻이 아니다. 애플리케이션이 여러 번 검색하도록 작성할 수도 있다. 이번 비교의 대상은 Ch02의 단순한 질문 → Retriever → LLM 파이프라인과, 검색 결과를 본 뒤 다음 도구를 선택하는 Ch03의 ReAct Agent다.

| 구분 | Ch02의 단순 RAG | Ch03의 ReAct Agent |
| --- | --- | --- |
| 검색 결정 | 애플리케이션 코드가 호출 순서를 정의 | LLM이 도구 이름과 입력값을 출력 |
| 도구 범위 | 특정 Retriever가 고정되어 있음 | 여러 Retriever Tool 중 하나를 선택 |
| 복합 질문 | 코드가 여러 검색을 직접 조합해야 함 | Observation을 보고 추가 도구를 선택할 수 있음 |
| 종료 조건 | 함수 흐름이 끝나면 답변 생성 | Final Answer 또는 반복 한도 도달 |
| 실행 비용 | 호출 수를 비교적 예측하기 쉬움 | LLM·도구 호출 횟수에 따라 달라짐 |

미국과 일본의 ICT 정책을 비교하면서 미국의 블록체인 지원 내용까지 묻는 질문이라면 여러 문서가 필요하다. ReAct Agent는 미국 ICT 도구를 실행한 뒤 일본 ICT 도구를 추가로 선택하고, 다시 미국 블록체인 도구를 선택할 수 있다. 어떤 질문은 한 번의 검색으로 충분하므로 항상 같은 도구 순서가 실행되는 것은 아니다.

{% include interactive/rag-visualization.html kind='agent-compare' %}

RAG와 Agent는 서로 대체하는 기술이라기보다 역할이 다르다. RAG는 외부 문서를 검색해 답변 근거로 제공하는 방식이고, Agent는 여러 도구 중 무엇을 언제 사용할지 결정하는 실행 구조다. ReAct Agent가 RAG 기반 Retriever Tool을 사용할 수 있는 이유도 이 구분에 있다.

## 2. ReAct의 Question, Thought, Action

ReAct는 Reasoning과 Acting을 결합한 접근 방식이다. [원 논문](https://arxiv.org/abs/2210.03629)은 LLM의 판단 과정과 외부 환경에 대한 행동을 번갈아 연결해, 행동 결과를 다시 다음 판단에 활용하는 구조를 설명한다.

이번 Notebook은 모델의 모든 내부 사고 과정을 들여다보는 구현이 아니다. react_template에서 특정 출력 형식을 요구하고, 그 문자열을 애플리케이션이 파싱해 다음 동작으로 연결하는 프롬프트 기반 실습이다.

| 요소 | 실습에서의 역할 |
| --- | --- |
| Question | Agent가 답해야 하는 사용자 질문 |
| Thought | 어떤 행동이 필요한지 판단하도록 요구하는 출력 구간 |
| Action | 실행할 도구의 이름 |
| Action Input | 선택한 도구에 전달할 검색어 |
| Observation | Python 코드가 실제 도구를 실행한 결과 |
| Final Answer | 누적된 정보를 바탕으로 반환하는 최종 답변 |

Thought는 프롬프트가 요구하는 행동 판단 관련 출력이다. 모델 내부에서 일어나는 모든 사고 과정을 정확하게 보여 주는 데이터라고 단정하면 안 된다. 이번 구현에서 애플리케이션이 직접 받는 것은 LLM이 반환한 문자열이고, 그중 Action과 Action Input 또는 Final Answer를 정규식으로 찾는다.

프롬프트의 핵심 형식은 다음과 같다.

~~~text
Question: 답변해야 하는 입력 질문
Thought: 무엇을 할지 항상 생각하세요
Action: 사용할 도구 이름
Action Input: 도구에 전달할 입력값
Observation: 행동의 결과
...
Thought: 이제 최종 답변을 알겠습니다
Final Answer: 최종 답변
~~~

Action이 도구 이름이고 Action Input이 도구에 넣을 문자열이다. 실제로 검색을 수행하는 주체는 LLM이 아니라 애플리케이션이다. LLM이 usa_ict_trend_searcher라는 문자열을 만들어도, Python 코드가 그 이름을 tool_map에서 찾고 invoke()를 호출하기 전에는 검색이 일어나지 않는다.

## 3. PDF Retriever를 Agent의 도구로 만들기

Ch03 Notebook은 다음 세 PDF를 내려받아 각각 별도의 Retriever를 만들었다.

| PDF 파일 | 검색 도구 |
| --- | --- |
| ict_japan_2024.pdf | japan_ict_trend_searcher |
| ict_usa_2024.pdf | usa_ict_trend_searcher |
| blockchain_usa_2025.pdf | usa_blockchain_trend_searcher |

각 파일은 PyMuPDFLoader로 읽고 RecursiveCharacterTextSplitter.from_tiktoken_encoder()로 chunk_size=512, chunk_overlap=0인 청크로 나눈다. 그 결과를 Chroma.from_documents()에 저장하고 as_retriever()로 검색 가능한 객체를 만든다.

~~~python
def create_pdf_retriever(
    pdf_path,
    persist_directory,
    embedding_model,
    chunk_size=512,
    chunk_overlap=0,
):
    loader = PyMuPDFLoader(pdf_path)
    data = loader.load()

    splitter = RecursiveCharacterTextSplitter.from_tiktoken_encoder(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
    )
    doc_splits = splitter.split_documents(data)

    vectorstore = Chroma.from_documents(
        documents=doc_splits,
        embedding=embedding_model,
        persist_directory=persist_directory,
    )
    return vectorstore.as_retriever()
~~~

어제 글에서 문서 로딩과 청킹, 임베딩, Vector Store를 이미 살펴봤으므로 여기서는 그 내부를 다시 구현하지 않는다. 오늘의 초점은 만들어진 Retriever를 Agent가 사용할 수 있는 도구로 바꾸는 부분이다.

### create_retriever_tool()

실습에서는 create_retriever_tool()에 Retriever와 도구 이름, 설명을 전달했다.

~~~python
ict_japan_engine = create_retriever_tool(
    retriever=retriever_ict_japan,
    name="japan_ict_trend_searcher",
    description="일본의 ICT 산업의 시장동향 정보를 제공합니다.",
)

ict_usa_engine = create_retriever_tool(
    retriever=retriever_ict_usa,
    name="usa_ict_trend_searcher",
    description="미국의 ICT 산업의 시장동향 정보를 제공합니다.",
)

blockchain_usa_engine = create_retriever_tool(
    retriever=retriever_blockchain_usa,
    name="usa_blockchain_trend_searcher",
    description="미국의 블록체인 산업의 동향 정보를 제공합니다.",
)
~~~

도구 이름은 LLM이 Action으로 출력할 식별자이고, 설명은 어떤 질문에 해당 도구를 골라야 하는지 판단할 때 참고하는 정보다. tools 목록을 만들고 이름으로 매핑하면 실행 루프에서 선택된 도구를 찾을 수 있다.

~~~python
tools = [ict_japan_engine, ict_usa_engine, blockchain_usa_engine]
tool_map = {tool.name: tool for tool in tools}
~~~

LLM이 Chroma를 직접 조작하는 것은 아니다. 애플리케이션이 Chroma와 Retriever를 감싼 도구를 제공하고, LLM은 이름과 입력값을 결정한다. 도구의 존재 여부를 확인하고 실제 실행을 허용할지 결정하는 책임도 애플리케이션에 있다.

## 4. ReAct Prompt와 실행 루프

react_template에는 Agent가 사용할 도구 목록, 도구 이름, 도구 설명, 사용자 질문, 출력 형식, agent_scratchpad가 들어간다.

~~~python
react_template = '''다음 질문에 최선을 다해 답변하세요.
당신은 다음 도구들에 접근할 수 있습니다:

{tools}

Question: {input}
Thought: 무엇을 할지 항상 생각하세요
Action: [{tool_names}] 중 하나
Action Input: 행동에 대한 입력값
Observation: 행동의 결과
...
Final Answer: 최종 답변

{agent_scratchpad}'''

prompt = PromptTemplate.from_template(react_template)
~~~

LLM이 반환한 문자열을 Python 코드가 처리해야 하므로 형식을 미리 정한다. _format_tools_for_prompt()는 각 도구의 이름과 설명을 줄 단위 문자열로 만들고, _render_prompt()는 그 문자열과 사용자 질문, 현재까지의 scratchpad를 PromptTemplate에 채운다.

~~~python
def _format_tools_for_prompt(ts):
    lines, names = [], []
    for tool in ts:
        names.append(tool.name)
        lines.append(f"{tool.name}: {tool.description}")
    return "\n".join(lines), ", ".join(names)

def _render_prompt(user_input, scratchpad):
    tools_str, tool_names = _format_tools_for_prompt(tools)
    return prompt.format(
        tools=tools_str,
        tool_names=tool_names,
        input=user_input,
        agent_scratchpad=scratchpad,
    )
~~~

이 실습은 프롬프트 기반 ReAct 루프를 직접 구성한 사례다. OpenAI의 네이티브 Tool Calling이나 LangChain의 고수준 Agent API가 전체 실행 흐름을 자동 처리했다고 설명하면 실제 Notebook의 구현과 달라진다. 이번 코드에서는 프롬프트, 정규식 파서, 도구 매핑, 반복문을 직접 작성했다.

### run_react()의 흐름

run_react()가 호출되면 scratchpad를 빈 문자열로 초기화한다. 이후 최대 반복 횟수만큼 다음 동작을 수행한다.

1. 질문과 도구 정보, 현재 scratchpad를 포함한 프롬프트를 만든다.
2. LLM을 호출한다.
3. 출력에서 Action과 Action Input 또는 Final Answer를 파싱한다.
4. 파싱된 도구가 tool_map에 존재하는지 확인한다.
5. 도구가 있으면 Python 코드가 invoke(action_input)을 실행한다.
6. 반환값을 문자열 Observation으로 정리한다.
7. LLM 출력과 Observation을 scratchpad에 추가한다.
8. 갱신된 scratchpad를 다음 프롬프트에 넣는다.
9. Final Answer가 반환되거나 반복 한도에 도달할 때까지 반복한다.

핵심 부분은 다음과 같다.

~~~python
observation_obj = tool_map[tool].invoke(action_input)
observation = _observation_to_text(observation_obj)

scratchpad += f"{text}\nObservation: {observation}\n"
~~~

LLM이 만든 Action 문자열 자체가 검색을 실행하는 것이 아니다. tool_map에서 도구를 찾고, Python 코드가 실행하고, 결과를 다시 모델 입력에 포함한다. 이 책임 경계를 분리해 두어야 허용되지 않은 도구 이름이나 잘못된 입력을 애플리케이션에서 거부할 수 있다.

### 출력 파싱

Notebook은 다음 정규식을 사용한다.

~~~python
ACTION_RE = re.compile(
    r"^Action\s*:\s*(?P<tool>.+?)\s*$",
    re.MULTILINE,
)
ACTION_INPUT_RE = re.compile(
    r"^Action Input\s*:\s*(?P<input>.+?)\s*$",
    re.MULTILINE,
)
FINAL_ANSWER_RE = re.compile(
    r"Final Answer\s*:\s*(?P<final>[\s\S]+)$",
    re.IGNORECASE,
)
~~~

_parse_action_and_input()은 Action과 Action Input이 모두 발견되면 도구 이름과 입력값을 반환한다. 둘이 없고 Final Answer가 있으면 최종 답변으로 처리한다. 어느 형식도 찾지 못하면 (None, None)을 반환한다.

모델 출력이 프롬프트 형식과 다를 수 있으므로 파싱 실패 처리도 필요하다. 이 실습에서는 안내 문구를 scratchpad에 추가하고 다음 반복으로 넘어간다. 파서가 실패했다고 해서 임의의 도구를 실행하지 않는 것이 중요하다.

### Observation과 Stop Sequence

실제 도구 반환값은 _observation_to_text()로 정리한다. 리스트로 반환된 Document는 최대 일부 문서의 source와 page_content를 문자열로 만들어 다음 LLM 호출에 넣는다. Observation은 모델이 지어내는 정보가 아니라 도구 실행 결과로 채워져야 한다.

~~~python
STOP_SEQ = ["\nObservation:"]
~~~

이 값을 LLM 호출에 전달한 이유는 모델이 Observation: 다음 내용까지 이어서 쓰지 않도록 출력을 끊기 위해서다. 이후 Observation은 애플리케이션이 도구를 실행해 채운다. 다만 Stop Sequence만으로 잘못된 도구 선택이나 부정확한 Action Input을 막을 수 있는 것은 아니다. 출력 파싱, 도구 검증, 예외 처리가 함께 필요하다.

### 예외와 반복 제한

실습 코드에는 다음 분기가 있다.

- 형식 파싱 실패: 안내 문구를 Scratchpad에 넣고 다음 반복
- 존재하지 않는 도구: 오류 Observation을 기록하고 다음 반복
- 도구 실행 예외: [도구실행오류]를 Observation으로 기록
- Final Answer: 결과를 반환하고 루프 종료
- 최대 반복 초과: 반복 한도를 초과했다는 답변 반환

함수 기본값 max_iters는 8이고, 단일 질문도 8로 실행했다. 복합 질문과 ConversationManager에서는 10을 전달했다. 반복 제한이 없으면 모델 호출과 도구 실행이 계속될 수 있다. 따라서 max_iters는 무한 루프를 막는 동시에 실행 시간과 API 호출 비용을 제어하는 장치다.

{% include interactive/rag-visualization.html kind='react-loop' %}

## 5. 단일 질문과 복합 질문에서 확인한 차이

Notebook에서는 다음 두 질문을 실행했다.

~~~python
q1 = "미국의 블록체인 시장 규모는 어떤가요?"
q2 = "미국과 일본의 ICT 주요 정책의 공통점과 차이점을 설명해주고 미국의 블록체인 스타트업 지원 제도를 정리해 주세요."
~~~

저장된 실행 로그에서 단일 질문은 다음과 같이 진행됐다.

~~~text
Thought
→ Action: usa_blockchain_trend_searcher
→ Action Input: 미국 블록체인 시장 규모 및 성장 동향
→ Observation
→ Thought
→ Final Answer
~~~

하나의 검색 도구에서 필요한 정보를 얻은 뒤 최종 답변으로 넘어갔다. 반면 복합 질문의 저장 로그는 다음 순서를 보였다.

~~~text
usa_ict_trend_searcher
→ japan_ict_trend_searcher
→ usa_blockchain_trend_searcher
→ Final Answer
~~~

미국 ICT 자료를 먼저 확인하고 일본 ICT 자료를 추가한 뒤, 블록체인 스타트업 관련 자료를 검색했다. 앞선 Observation을 보고 다음 도구를 고른 흐름이 로그에 남아 있다. 이 순서는 이번 실행에서 확인한 결과이지, 같은 질문을 실행할 때마다 반드시 보장되는 고정 순서는 아니다.

시장 규모나 정책 내용 자체보다 중요한 것은 질문을 분할해 필요한 도구를 여러 번 선택했다는 점이다. 정보가 충분해지면 Final Answer를 반환하고 더 이상 도구를 실행하지 않는다. 반대로 형식이 잘못되거나 정보가 부족하면 반복이 이어질 수 있다.

## 6. ConversationManager와 대화 맥락

ReAct의 scratchpad와 이전 대화 기록은 비슷해 보이지만 생명주기가 다르다.

~~~python
class ConversationManager:
    def __init__(self):
        self.chat_history = []
        self.execution_logs = []
~~~

- chat_history: 이전 질문과 답변을 (질문, 답변) 튜플로 저장하는 내부 기록
- execution_logs: 각 요청의 실행 로그를 저장하는 목록
- scratchpad: 현재 run_react() 호출에서만 누적되는 중간 실행 정보

run_react()가 시작될 때 scratchpad는 매번 빈 문자열로 초기화된다. 따라서 이전 질문의 Thought와 Observation이 자동으로 남아 있지 않다. 반면 chat_history는 ConversationManager 인스턴스에 남아 다음 질문을 처리할 때 활용된다.

이전 대화를 Agent에 전달하는 코드는 다음과 같은 형태다.

~~~python
context_str = "이전 대화 내용:\n"
for i, (q, a) in enumerate(self.chat_history):
    context_str += f"질문 {i+1}: {q}\n답변 {i+1}: {a}\n"

full_message = context_str + message
~~~

LLM이 자동으로 과거 대화를 기억하는 것이 아니다. 애플리케이션이 저장해 둔 질문과 답변을 문자열로 구성해 새로운 요청에 포함하는 방식이다. 이번 실습에서 벡터 데이터베이스를 장기 기억으로 사용하거나 별도의 영속 메모리 시스템을 만든 것은 아니다.

## 7. 어제의 Gradio 오류와 오늘의 튜플

이번 학습에서 가장 헷갈렸던 부분은 어제와 오늘 모두 튜플을 사용하는데 동작이 달랐다는 점이다.

### Ch02에서 튜플을 Gradio에 직접 반환한 경우

어제 PDF Chatbot에는 다음 코드가 있었다.

~~~python
chat_history.append((message, bot_message))
return "", chat_history
~~~

여기서 chat_history는 Gradio Chatbot의 출력값으로 직접 반환됐다. 실행 환경에 따라 Chatbot이 기대하는 형식과 튜플 목록이 맞지 않으면 오류가 발생할 수 있다. 실제 실행에서 확인한 정확한 오류 문구와 그때 설치된 Gradio 버전은 기록하지 않았으므로 특정 예외를 만들어 넣지 않는다.

Notebook에 저장된 출력에도 type을 지정하지 않아 기본 Tuples 형식이 사용되며 향후 변경될 수 있다는 경고가 남아 있다. 공식 [Gradio 6 Migration Guide](https://gradio.app/guides/gradio-6-migration-guide)는 Gradio 6.0에서 Chatbot과 ChatInterface의 tuple format이 제거됐고, role과 content 키를 가진 Messages 형식을 사용해야 한다고 설명한다.

그래서 어제는 다음처럼 수정했다.

~~~python
chat_history.append({
    "role": "user",
    "content": message,
})

chat_history.append({
    "role": "assistant",
    "content": bot_message,
})
~~~

공식 문서에서 확인한 Gradio의 형식 변경과 실제 학습 환경에서 겪은 오류는 구분해야 한다. 문서가 Gradio 6의 변경 배경을 설명해 주지만, 어제 실행 환경이 정확히 어떤 버전이었는지는 이 기록만으로 단정할 수 없다.

### Ch03에서 튜플이 정상적으로 쓰인 이유

오늘 Ch03의 ConversationManager에도 다음 코드가 있다.

~~~python
self.chat_history.append((message, response))
~~~

하지만 이 튜플은 Gradio에 직접 반환되지 않는다. ConversationManager 내부에서 다음 요청의 맥락을 만들기 위한 Python 자료형이다. Gradio에 전달하는 데이터는 chat_with_agent()에서 별도로 만든다.

~~~python
def chat_with_agent(message, history):
    response, execution_log = (
        conversation_manager.process_message(message)
    )

    history = (history or []) + [
        {"role": "user", "content": message},
        {"role": "assistant", "content": response},
    ]

    return "", history, execution_log
~~~

위 코드는 핵심 흐름만 보여 주기 위해 예외 처리 부분을 생략한 예시다. 내부 기록과 UI 기록의 대상이 다르므로, 하나는 튜플이고 다른 하나는 role·content 메시지 목록이어도 문제가 없다.

이를 세 문장으로 정리하면 다음과 같다.

1. Python 내부에서 튜플을 사용하는 것은 정상적인 데이터 관리 방식이다.
2. Gradio 컴포넌트에 전달하는 값은 Gradio가 요구하는 형식을 따라야 한다.
3. Ch03은 내부 기록과 화면에 전달하는 메시지 데이터를 분리해 관리한다.

따라서 오늘 코드가 웹에서 실행돼서 오류가 사라졌다고 단정할 수 없다. 실제 코드에서 확인되는 핵심 차이는 튜플을 어디에 전달했는지다. Ch02는 튜플 기반 기록을 Gradio에 직접 반환했고, Ch03은 내부에는 튜플을 저장하면서 Gradio에는 메시지 딕셔너리를 추가했다.

{% include interactive/rag-visualization.html kind='agent-history' %}

이번 비교를 통해 라이브러리 오류를 만났을 때 자료형 자체가 잘못된 것인지, 외부 컴포넌트와의 데이터 계약이 어긋난 것인지 분리해서 확인해야 한다는 점을 배웠다. 백엔드에서도 내부 모델과 외부 응답 DTO가 서로 다른 이유와 같은 맥락이다.

## 8. 백엔드 개발과 연결하기

이번 Notebook의 Agent를 백엔드 관점에서 보면 책임이 네 부분으로 나뉜다.

~~~text
LLM: 도구 이름과 입력값 결정
애플리케이션: 도구 존재 여부와 입력 검증
도구 실행부: Retriever·Chroma 검색 실행
애플리케이션: Observation을 다시 LLM에 전달
~~~

LLM의 출력과 실제 동작을 같은 것으로 보면 안 된다. LLM이 Action: usa_blockchain_trend_searcher를 출력한 것은 실행 의도에 가깝고, 실제 검색은 애플리케이션이 tool_map에서 허용된 도구를 확인한 뒤 실행한다.

Gradio 문제는 데이터 계약의 예시이기도 하다. 내부 chat_history가 애플리케이션 입장에서 올바른 자료형이어도, 외부 컴포넌트가 role과 content를 요구하면 그대로 전달할 수 없다. 내부 도메인 모델과 외부 API 응답 DTO가 다른 이유를 작은 실습에서 확인한 셈이다.

ReAct는 질문에 따라 LLM 호출과 도구 실행이 반복된다. 따라서 구현할 때는 max_iters, 응답 지연, API 호출 비용을 함께 봐야 한다. 이번 글에서는 운영 환경의 재시도 체계나 복잡한 장애 처리까지 확장하지 않고, Notebook에 구현된 반복 제한과 예외 기록까지만 다룬다.

## 9. 오늘 학습한 내용 정리

어제는 PDF 문서를 검색 가능한 데이터로 바꾸고, 질문과 관련된 문서를 찾아 LLM 답변의 context로 전달하는 RAG 구조를 학습했다. 오늘은 그 Retriever들을 도구로 묶고, LLM이 질문에 따라 필요한 도구를 선택하는 ReAct Agent를 직접 따라갔다.

이번 실습에서 이해한 핵심은 세 가지다.

- ReAct는 LLM의 판단을 실제 도구 실행과 연결하고, Observation을 다음 판단에 다시 넣는 반복 구조다.
- scratchpad는 현재 질문의 중간 실행 결과를 누적하고, chat_history는 이후 요청에도 사용할 이전 질문과 답변을 저장한다.
- 어제와 오늘의 튜플 코드는 비슷해 보여도 전달 대상이 달랐다. 내부 Python 자료형과 Gradio UI 메시지 형식은 분리해서 봐야 한다.

처음에는 Action 문자열이 곧 도구 실행이라고 생각하기 쉬웠다. 코드를 비교해 보니 LLM은 선택을 출력할 뿐이고, 실제 실행과 결과 변환, 예외 처리는 애플리케이션의 책임이었다. ReAct Agent를 이해한다는 것은 “LLM이 알아서 검색한다”는 뜻이 아니라, 판단·도구 실행·관찰·재호출을 연결하는 경계를 확인하는 일에 가까웠다.

### 관련 글

- [RAG와 PDF 챗봇 — 문서는 어떻게 검색 가능한 데이터가 될까?](/posts/rag-pdf-chatbot/) — 어제 학습한 PDF 로딩, 청킹, 임베딩, Chroma, Retriever, Gradio 기록 형식을 정리했다.
- [RAG의 핵심은 생성이 아니라 검색이다](/posts/rag-search-not-generation/) — RAG에서 검색 결과가 답변 품질에 미치는 영향을 정리했다.
- [AI 에이전트 아키텍처와 실행 루프](/posts/ai-agent-architecture-and-loop/) — Agent를 LLM, 도구, 관찰, 반복 구조를 조합한 실행 시스템으로 바라본 글이다.

## 참고 자료

- [AI Agent Tutorial - Ch03 ReAct Agent](https://github.com/ai-agent-kr/agent-tutorial/blob/main/Ch03/ch03_REACT_AGENT.ipynb) — 세 PDF Retriever 구성, create_retriever_tool(), ReAct Prompt, 정규식 파싱, run_react(), 실행 로그, ConversationManager, Gradio 인터페이스를 확인했다.
- [AI Agent Tutorial - Ch02](https://github.com/ai-agent-kr/agent-tutorial/tree/main/Ch02) — 이전 PDF 기반 RAG 실습의 문서 검색과 Chatbot 연결을 확인했다.
- [AI Agent Tutorial - Ch02 PDF Chatbot](https://github.com/ai-agent-kr/agent-tutorial/blob/main/Ch02/ch02_PDF_CHATBOT.ipynb) — query_rag(), chat_history.append((message, bot_message)), Notebook에 저장된 Gradio 경고를 확인했다.
- [ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/abs/2210.03629) — Reasoning과 Acting을 번갈아 연결하고 외부 정보의 실행 결과를 다음 판단에 활용하는 기본 개념을 참고했다.
- [Gradio 6 Migration Guide](https://gradio.app/guides/gradio-6-migration-guide) — Chatbot과 ChatInterface의 tuple 형식 제거와 role·content 기반 Messages 형식 변경을 확인했다.

## 마무리

오늘은 어제 만든 RAG의 Retriever를 Agent가 사용할 수 있는 도구로 감싸 보았다. 질문에 따라 LLM이 도구를 고르고, 애플리케이션이 실제 검색을 실행하고, 그 결과를 Observation으로 다시 전달하는 구조였다. 정보가 부족하면 다음 도구를 더 실행하고, 충분해지면 Final Answer에서 멈춘다.

특히 scratchpad와 chat_history의 역할을 나누어 보면서 현재 실행의 중간 상태와 이전 대화의 맥락이 서로 다른 데이터라는 점을 확인했다. Gradio 튜플 문제도 같은 방식으로 이해할 수 있었다. 튜플이 무조건 잘못된 것이 아니라, 내부 기록에 쓰는지 외부 컴포넌트에 반환하는지에 따라 지켜야 할 계약이 달랐다.

어제의 RAG가 “어떤 문서를 검색해 답변 근거로 넣을까”에 대한 학습이었다면, 오늘의 ReAct Agent는 “이 질문을 풀기 위해 어떤 도구를 어떤 순서로 사용할까”를 실행 중에 판단하는 구조였다. 두 흐름을 연결해 보니 Agent는 RAG의 대체재가 아니라, RAG 검색을 포함한 여러 도구를 조정하는 실행 방식으로 이해하는 편이 정확했다.
