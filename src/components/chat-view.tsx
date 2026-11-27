"use client";

import { useRef, useState } from "react";
import { BookOpen, Code, Lightbulb, Mail, type LucideIcon } from "lucide-react";
import { ChatInput } from "@/components/chat-input";
import { Logo } from "@/components/logo";
import { MessageList } from "@/components/message-list";
import {
  useMockChat,
  type ChatMessage,
  type ChatStatus,
} from "@/lib/mock-chat";

const SUGGESTIONS: { icon: LucideIcon; text: string }[] = [
  { icon: Lightbulb, text: "새로운 아이디어를 제안해 줘" },
  { icon: BookOpen, text: "복잡한 개념을 쉽게 설명해 줘" },
  { icon: Mail, text: "업무용 이메일을 작성해 줘" },
  { icon: Code, text: "코드를 작성하고 개선해 줘" },
];

// 스크린 리더용 응답 상태 안내 문구. 스트리밍 텍스트 자체는 낭독하지 않는다.
function getStatusMessage(status: ChatStatus, lastMessage?: ChatMessage) {
  if (status === "submitted" || status === "streaming")
    return "답변을 생성하고 있어요.";
  if (status === "error") return "오류가 발생했어요. 다시 시도해 주세요.";
  if (lastMessage?.role !== "assistant") return "";
  return lastMessage.stopped ? "응답을 중지했어요." : "답변이 완료되었어요.";
}

// 채팅 화면: 입력값과 채팅 상태를 관리하고,
// 메시지가 없으면 Welcome 영역을, 있으면 메시지 목록을 표시한다.
export function ChatView() {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // Phase 5에서 useMockChat을 실제 AI 연동(useChat)으로 교체한다.
  const { messages, status, error, sendMessage, stop, regenerate } =
    useMockChat();
  const isResponding = status === "submitted" || status === "streaming";

  const handleSelectSuggestion = (text: string) => {
    setInput(text);
    // 문구 반영 후 바로 이어서 입력할 수 있도록 입력창으로 초점을 옮긴다. (자동 전송하지 않음)
    textareaRef.current?.focus();
  };

  // ChatInput이 공백을 제거한 메시지를 전달한다.
  const handleSubmit = (message: string) => {
    sendMessage(message);
    setInput("");
  };

  return (
    <div className="flex h-full flex-col">
      {messages.length > 0 ? (
        <MessageList
          messages={messages}
          status={status}
          error={error}
          onRegenerate={regenerate}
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
        {getStatusMessage(status, messages.at(-1))}
      </p>

      <div className="mx-auto w-full max-w-chat shrink-0 px-4 pb-4">
        <ChatInput
          value={input}
          onChange={setInput}
          onSubmit={handleSubmit}
          textareaRef={textareaRef}
          isResponding={isResponding}
          onStop={stop}
        />
      </div>
    </div>
  );
}
