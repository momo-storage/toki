"use client";

import { useRef, useState } from "react";
import { BookOpen, Code, Lightbulb, Mail, type LucideIcon } from "lucide-react";
import { ChatInput } from "@/components/chat-input";
import { Logo } from "@/components/logo";

const SUGGESTIONS: { icon: LucideIcon; text: string }[] = [
  { icon: Lightbulb, text: "새로운 아이디어를 제안해 줘" },
  { icon: BookOpen, text: "복잡한 개념을 쉽게 설명해 줘" },
  { icon: Mail, text: "업무용 이메일을 작성해 줘" },
  { icon: Code, text: "코드를 작성하고 개선해 줘" },
];

// 채팅 화면: 입력값 상태를 관리하고 Welcome 영역과 Chat Input을 배치한다.
// Phase 5에서 메시지가 생기면 Welcome 영역 자리에 메시지 목록을 표시한다.
export function ChatView() {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSelectSuggestion = (text: string) => {
    setInput(text);
    // 문구 반영 후 바로 이어서 입력할 수 있도록 입력창으로 초점을 옮긴다. (자동 전송하지 않음)
    textareaRef.current?.focus();
  };

  // 메시지 전송: ChatInput이 공백을 제거한 메시지를 onSubmit(message)으로 전달한다.
  // 이번 단계에서는 입력창만 비우고, Phase 5에서 메시지 목록 추가 및 AI 응답 요청을 연결한다.
  const handleSubmit = () => {
    setInput("");
  };

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <section
          aria-labelledby="welcome-heading"
          className="mx-auto flex min-h-full w-full max-w-chat flex-col items-center justify-center px-4 py-8 text-center sm:py-10"
        >
          <Logo size="lg" />
          <h1 id="welcome-heading" className="mt-4 text-2xl font-bold sm:mt-6">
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

      <div className="mx-auto w-full max-w-chat shrink-0 px-4 pb-4">
        <ChatInput
          value={input}
          onChange={setInput}
          onSubmit={handleSubmit}
          textareaRef={textareaRef}
        />
      </div>
    </div>
  );
}
