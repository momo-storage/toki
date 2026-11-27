"use client";

import { useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import {
  APICallError,
  DefaultChatTransport,
  type ChatStatus,
  type UIMessage,
} from "ai";
import { BookOpen, Code, Lightbulb, Mail, type LucideIcon } from "lucide-react";
import { ChatInput } from "@/components/chat-input";
import { Logo } from "@/components/logo";
import { MessageList } from "@/components/message-list";
import { MAX_MESSAGES } from "@/lib/chat-limits";

// 서버 Route Handler(/api/chat)로 요청한다. API Key는 서버에서만 사용한다.
const chatTransport = new DefaultChatTransport({ api: "/api/chat" });

const SUGGESTIONS: { icon: LucideIcon; text: string }[] = [
  { icon: Lightbulb, text: "새로운 아이디어를 제안해 줘" },
  { icon: BookOpen, text: "복잡한 개념을 쉽게 설명해 줘" },
  { icon: Mail, text: "업무용 이메일을 작성해 줘" },
  { icon: Code, text: "코드를 작성하고 개선해 줘" },
];

// 스크린 리더용 응답 상태 안내 문구. 스트리밍 텍스트 자체는 낭독하지 않는다.
function getStatusMessage(
  status: ChatStatus,
  stoppedMessageIds: ReadonlySet<string>,
  lastMessage?: UIMessage,
) {
  if (status === "submitted" || status === "streaming")
    return "답변을 생성하고 있어요.";
  if (status === "error") return "오류가 발생했어요. 다시 시도해 주세요.";
  if (!lastMessage) return "";
  // 응답 시작 전 중지(마지막이 사용자 메시지) 또는 생성 중 중지
  if (lastMessage.role === "user" || stoppedMessageIds.has(lastMessage.id))
    return "응답을 중지했어요.";
  return "답변이 완료되었어요.";
}

// 사용자에게 표시할 오류 문구
// - 서버가 요청을 거절한 경우(HTTP 400/500): 응답 본문의 { error } 문구
// - 스트리밍 중 오류: 서버 onError가 만든 안내 문구 (error.message)
// - 네트워크 오류: fetch 실패
function getErrorMessage(error: Error) {
  if (APICallError.isInstance(error) && error.responseBody) {
    try {
      const body: unknown = JSON.parse(error.responseBody);
      if (
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        typeof body.error === "string"
      ) {
        return body.error;
      }
    } catch {
      // JSON이 아닌 응답은 아래 기본 문구를 사용한다.
    }
    return "응답을 생성하지 못했어요. 다시 시도해 주세요.";
  }
  if (error instanceof TypeError) {
    return "네트워크 연결을 확인하고 다시 시도해 주세요.";
  }
  return error.message || "응답을 생성하지 못했어요. 다시 시도해 주세요.";
}

// 채팅 화면: 입력값과 채팅 상태를 관리하고,
// 메시지가 없으면 Welcome 영역을, 있으면 메시지 목록을 표시한다.
export function ChatView() {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [stoppedMessageIds, setStoppedMessageIds] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const { messages, status, error, sendMessage, stop, regenerate } = useChat({
    transport: chatTransport,
    // 사용자가 생성 중에 중지한 응답을 기록해 "응답을 중지했어요."를 표시한다.
    onFinish: ({ message, isAbort }) => {
      if (isAbort) setStoppedMessageIds((ids) => new Set(ids).add(message.id));
    },
  });
  const isResponding = status === "submitted" || status === "streaming";
  // 무료 사용량 보호: 대화가 최대 메시지 수에 도달하면 새 메시지 전송을 막고 새 채팅을 안내한다.
  const isLimitReached = messages.length >= MAX_MESSAGES;

  const handleSelectSuggestion = (text: string) => {
    setInput(text);
    // 문구 반영 후 바로 이어서 입력할 수 있도록 입력창으로 초점을 옮긴다. (자동 전송하지 않음)
    textareaRef.current?.focus();
  };

  // ChatInput이 공백을 제거한 메시지를 전달한다.
  const handleSubmit = (message: string) => {
    if (isLimitReached) return;
    void sendMessage({ text: message });
    setInput("");
  };

  const handleRegenerate = () => {
    void regenerate();
  };

  return (
    <div className="flex h-full flex-col">
      {messages.length > 0 ? (
        <MessageList
          messages={messages}
          status={status}
          errorMessage={error ? getErrorMessage(error) : null}
          stoppedMessageIds={stoppedMessageIds}
          onRegenerate={handleRegenerate}
        />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <section
            aria-labelledby="welcome-heading"
            className="mx-auto flex min-h-full w-full max-w-chat flex-col items-center justify-center px-4 py-8 text-center sm:py-10"
          >
            <Logo size="lg" />
            <h1
              id="welcome-heading"
              className="mt-4 text-2xl font-bold sm:mt-6"
            >
              무엇을 도와드릴까요?
            </h1>
            <p className="mt-2 text-muted">Good conversations start here.</p>

            <ul
              aria-label="추천 질문"
              className="mt-8 grid w-full gap-2 sm:mt-10 sm:grid-cols-2"
            >
              {SUGGESTIONS.map(({ icon: Icon, text }) => (
                <li key={text}>
                  <button
                    type="button"
                    onClick={() => handleSelectSuggestion(text)}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-control border border-border px-4 py-3 text-left text-sm transition-[color,background-color] hover:bg-white active:bg-white"
                  >
                    <Icon
                      className="size-5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    {text}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      <p role="status" className="sr-only">
        {getStatusMessage(status, stoppedMessageIds, messages.at(-1))}
      </p>

      <div className="mx-auto w-full max-w-chat shrink-0 px-4 pb-4">
        {isLimitReached && (
          <p className="mb-2 text-center text-sm text-balance break-keep text-muted">
            대화가 최대 길이에 도달했어요. 새 채팅을 시작해 주세요.
          </p>
        )}
        <ChatInput
          value={input}
          onChange={setInput}
          onSubmit={handleSubmit}
          textareaRef={textareaRef}
          isResponding={isResponding}
          onStop={() => void stop()}
          submitDisabled={isLimitReached}
        />
      </div>
    </div>
  );
}
