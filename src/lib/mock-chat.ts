import { useEffect, useRef, useState } from "react";

// Mock 채팅 상태 (Phase 4-4)
// Phase 5에서 Vercel AI SDK의 useChat으로 교체한다.
// 교체가 쉽도록 반환값 이름(messages, status, error, sendMessage, stop, regenerate)을 useChat과 맞췄다.

export type ChatStatus = "ready" | "submitted" | "streaming" | "error";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** 응답 생성 중 사용자가 중지한 경우 */
  stopped?: boolean;
};

const RESPONSE_DELAY_MS = 800;
const CHUNK_SIZE = 12;
const CHUNK_INTERVAL_MS = 25;

let lastMessageId = 0;
const createId = () => `msg-${++lastMessageId}`;

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

export function useMockChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>("ready");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  // 오류 시연용: "오류"가 포함된 메시지는 첫 시도만 실패하고 재시도하면 성공한다.
  const failedOnceRef = useRef(new Set<string>());

  // 화면을 벗어나면(새 채팅 등) 진행 중인 응답을 중단한다.
  useEffect(() => () => abortRef.current?.abort(), []);

  const generate = async (history: ChatMessage[]) => {
    const controller = new AbortController();
    abortRef.current = controller;
    const lastUserMessage = history.at(-1);
    const assistantId = createId();
    let started = false;

    setError(null);
    setStatus("submitted");

    try {
      await wait(RESPONSE_DELAY_MS, controller.signal);

      if (
        lastUserMessage &&
        lastUserMessage.content.includes("오류") &&
        !failedOnceRef.current.has(lastUserMessage.id)
      ) {
        failedOnceRef.current.add(lastUserMessage.id);
        throw new Error("응답을 가져오지 못했어요.");
      }

      const reply = createMockReply(lastUserMessage?.content ?? "");
      setMessages([
        ...history,
        { id: assistantId, role: "assistant", content: "" },
      ]);
      started = true;
      setStatus("streaming");

      for (let end = CHUNK_SIZE; ; end += CHUNK_SIZE) {
        await wait(CHUNK_INTERVAL_MS, controller.signal);
        const content = reply.slice(0, end);
        setMessages((prev) =>
          prev.map((message) =>
            message.id === assistantId ? { ...message, content } : message,
          ),
        );
        if (end >= reply.length) break;
      }
      setStatus("ready");
    } catch (caught) {
      if (controller.signal.aborted) {
        // 중지: 이미 생성된 내용은 유지하고 중지 표시만 남긴다.
        setMessages((prev) =>
          started
            ? prev.map((message) =>
                message.id === assistantId
                  ? { ...message, stopped: true }
                  : message,
              )
            : [
                ...history,
                {
                  id: assistantId,
                  role: "assistant",
                  content: "",
                  stopped: true,
                },
              ],
        );
        setStatus("ready");
        return;
      }
      setError(
        caught instanceof Error
          ? caught.message
          : "알 수 없는 오류가 발생했어요.",
      );
      setStatus("error");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  };

  const sendMessage = (text: string) => {
    const history: ChatMessage[] = [
      ...messages,
      { id: createId(), role: "user", content: text },
    ];
    setMessages(history);
    void generate(history);
  };

  // 마지막 사용자 메시지를 기준으로 응답을 다시 생성한다. (오류 재시도에도 사용)
  const regenerate = () => {
    const lastUserIndex = messages.findLastIndex(
      (message) => message.role === "user",
    );
    if (lastUserIndex === -1) return;
    const history = messages.slice(0, lastUserIndex + 1);
    setMessages(history);
    void generate(history);
  };

  const stop = () => abortRef.current?.abort();

  return { messages, status, error, sendMessage, stop, regenerate };
}

function createMockReply(prompt: string) {
  return `## Mock 응답

"**${prompt.split("\n")[0].slice(0, 60)}**"에 대한 예시 응답이에요. Phase 5에서 실제 AI 응답으로 교체됩니다.

### 마크다운 요소

- **굵은 글씨**, *기울임*, \`인라인 코드\`
- [Next.js 문서](https://nextjs.org/docs) 링크
- 아주 긴 URL도 줄바꿈되는지 확인: https://example.com/very/long/path/that/should/wrap/inside/the/message/column/without/horizontal/scroll

1. 첫 번째 단계
2. 두 번째 단계

> 인용문은 이렇게 표시돼요.

\`\`\`tsx
export function Greeting({ name }: { name: string }) {
  return <p className="text-primary">안녕하세요, {name}님! 이 줄은 코드 블록 안에서만 가로 스크롤이 생기는지 확인하기 위한 아주 긴 코드 한 줄입니다.</p>;
}
\`\`\`

| 기능 | 상태 | 담당 단계 | 비고 | 우선순위 | 검증 |
| --- | --- | --- | --- | --- | --- |
| 메시지 UI | 완료 | Phase 4-4 | Mock 데이터 기반 | 높음 | Chrome |
| AI 연동 | 예정 | Phase 5 | Gemini API | 높음 | Chrome, Safari |
| 대화 저장 | 예정 | Phase 6 | LocalStorage | 보통 | Chrome, Safari |

<b>raw HTML</b> 태그는 렌더링되지 않아요.`;
}
