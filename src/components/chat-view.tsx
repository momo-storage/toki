"use client";

import { useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import {
  APICallError,
  DefaultChatTransport,
  type ChatStatus,
  type UIMessage,
} from "ai";
import { ChatInput } from "@/components/chat-input";
import { useConversations } from "@/components/conversation-provider";
import { Mascot } from "@/components/logo";
import { MessageList } from "@/components/message-list";
import { MAX_MESSAGES } from "@/lib/chat-limits";

// 서버 Route Handler(/api/chat)로 요청한다. API Key는 서버에서만 사용한다.
const chatTransport = new DefaultChatTransport({ api: "/api/chat" });

// 추천 질문 아이콘 (말랑 토키 전용 채색 아이콘)
function GiftIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
      <rect x="4" y="10" width="16" height="10" rx="3" fill="#ff917c" />
      <rect x="3" y="7" width="18" height="5" rx="2.5" fill="#ffb3a1" />
      <path d="M12 7v13" stroke="#fff" strokeWidth="2.4" />
      <path
        d="M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0"
        fill="none"
        stroke="#ff917c"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
function UmbrellaIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
      <path
        d="M3 12.5a9 9 0 0 1 18 0c-1.5-1.2-3-1.2-4.5 0-1.5-1.2-3-1.2-4.5 0-1.5-1.2-3-1.2-4.5 0-1.5-1.2-3-1.2-4.5 0z"
        fill="#8e7ff5"
      />
      <path
        d="M12 12.5v5.5a2 2 0 0 1-4 0"
        fill="none"
        stroke="#7a6fd6"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
function BulbIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
      <path
        d="M12 3a6.5 6.5 0 0 0-4 11.6V17h8v-2.4A6.5 6.5 0 0 0 12 3z"
        fill="#ffd23f"
      />
      <rect x="9" y="18.5" width="6" height="2.5" rx="1.25" fill="#d9b73a" />
      <path
        d="M10 10.5l2 2 2-2"
        fill="none"
        stroke="#d9b73a"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function ShoeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
      <path
        d="M3 16c0-5 2-9 5-9l2 4c3 1 7 1 9 3 1.5 1.5 1.5 4 0 4H5a2 2 0 0 1-2-2z"
        fill="#3fbf8f"
      />
      <path d="M3.5 17.5h17" stroke="#fff" strokeWidth="1.6" />
    </svg>
  );
}

// 선택하면 그대로 보낼 수 있는 구체적인 질문
const SUGGESTIONS = [
  {
    Icon: GiftIcon,
    bg: "bg-peach",
    text: "친구 생일 축하 메시지를 다정하게 써 줘",
  },
  {
    Icon: UmbrellaIcon,
    bg: "bg-lilac",
    text: "비 오는 날 집에서 할 일 추천해 줘",
  },
  { Icon: BulbIcon, bg: "bg-lemon", text: "useEffect를 쉬운 비유로 설명해 줘" },
  { Icon: ShoeIcon, bg: "bg-mint", text: "4주 러닝 입문 계획을 세워 줘" },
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
  // 생성 중 중지 또는 응답 시작 전 중지
  if (stoppedMessageIds.has(lastMessage.id)) return "응답을 중지했어요.";
  // 저장된 대화를 복원했을 때 응답이 없는 상태(이전 오류·중단)는 안내하지 않는다.
  if (lastMessage.role === "user") return "";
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
// 대화 전환·새 채팅 시 AppShell이 key를 바꿔 다시 마운트하므로, 한 번 마운트된 화면은 하나의 대화만 다룬다.
export function ChatView() {
  const { currentConversation, saveConversation, storageError, isLoaded } =
    useConversations();
  // 마운트 시점의 대화로 초기화한다. (새 채팅은 첫 메시지 전송 시 저장)
  const [initialConversation] = useState(currentConversation);
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [stoppedMessageIds, setStoppedMessageIds] = useState<
    ReadonlySet<string>
  >(() => new Set(initialConversation?.stoppedMessageIds));
  const [incompleteMessageIds, setIncompleteMessageIds] = useState<
    ReadonlySet<string>
  >(() => new Set(initialConversation?.incompleteMessageIds));
  const chat = useChat({
    // 저장된 대화는 기존 id를 사용하고, 새 채팅은 useChat이 생성한 id를 대화 id로 사용한다.
    // chat.id는 처음 읽을 때 생성되므로(무작위 값) 렌더링 중이 아닌 effect 안에서만 읽는다. (프리렌더링 안정성)
    id: initialConversation?.id,
    messages: initialConversation?.messages,
    transport: chatTransport,
    onFinish: ({ message, messages: finishedMessages, isAbort, isError }) => {
      const isInMessages = finishedMessages.some((m) => m.id === message.id);
      // 오류로 끊긴 부분 응답을 기록해, 복원 후에도 불완전한 응답임을 안내한다.
      if (isError && isInMessages) {
        setIncompleteMessageIds((ids) => new Set(ids).add(message.id));
      }
      // 사용자가 중지한 응답을 기록해 "응답을 중지했어요."를 표시한다.
      // 응답이 시작되기 전에 중지하면 응답 메시지가 없으므로 마지막 사용자 메시지에 기록한다.
      if (!isAbort) return;
      const targetId = isInMessages ? message.id : finishedMessages.at(-1)?.id;
      if (targetId) setStoppedMessageIds((ids) => new Set(ids).add(targetId));
    },
  });
  const { messages, status, error, sendMessage, stop, regenerate } = chat;
  const isResponding = status === "submitted" || status === "streaming";

  // 저장 정책: 스트리밍 중에는 저장하지 않고 상태가 바뀌는 시점에만 저장한다.
  // - 전송 직후(submitted): 사용자 메시지·제목 저장
  // - 완료·중지(ready), 오류(error): 응답 결과 저장 (오류 상태 자체는 저장하지 않음)
  // 저장 내용이 같으면 다시 저장하지 않아, 대화를 열기만 해도 수정일이 바뀌지 않는다.
  const lastSavedRef = useRef(
    JSON.stringify([
      initialConversation?.messages ?? [],
      initialConversation?.stoppedMessageIds ?? [],
      initialConversation?.incompleteMessageIds ?? [],
    ]),
  );
  // 다른 대화로 전환되는 순간(unmount) 진행 중이던 응답을 정리하기 위한 최신 상태
  const latestRef = useRef({
    id: "",
    messages,
    status,
    stoppedMessageIds,
    incompleteMessageIds,
  });

  useEffect(() => {
    const conversationId = chat.id;
    latestRef.current = {
      id: conversationId,
      messages,
      status,
      stoppedMessageIds,
      incompleteMessageIds,
    };
    if (status === "streaming" || messages.length === 0) return;
    const stoppedIds = [...stoppedMessageIds];
    const incompleteIds = [...incompleteMessageIds];
    const snapshot = JSON.stringify([messages, stoppedIds, incompleteIds]);
    if (snapshot === lastSavedRef.current) return;
    lastSavedRef.current = snapshot;
    saveConversation({
      id: conversationId,
      messages,
      stoppedMessageIds: stoppedIds,
      incompleteMessageIds: incompleteIds,
      activate: true,
    });
  }, [
    chat,
    messages,
    status,
    stoppedMessageIds,
    incompleteMessageIds,
    saveConversation,
  ]);

  // 응답 생성 중 새 채팅·다른 대화로 전환하면 useChat이 요청을 중단한다.
  // 이때 생성된 부분 응답을 "중지된 응답"으로 저장한다. (삭제된 대화는 저장되지 않음)
  useEffect(
    () => () => {
      const latest = latestRef.current;
      if (latest.status !== "submitted" && latest.status !== "streaming")
        return;
      const lastMessage = latest.messages.at(-1);
      if (!lastMessage) return;
      saveConversation({
        id: latest.id,
        messages: latest.messages,
        stoppedMessageIds: [...latest.stoppedMessageIds, lastMessage.id],
        incompleteMessageIds: [...latest.incompleteMessageIds],
        activate: false,
      });
    },
    [saveConversation],
  );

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
          incompleteMessageIds={incompleteMessageIds}
          onRegenerate={handleRegenerate}
        />
      ) : !isLoaded ? (
        // 저장된 대화를 불러오기 전에는 Welcome을 표시하지 않는다.
        // (새로고침 시 이전 대화가 열리기 전에 Welcome이 잠깐 보이는 현상 방지, 서버 렌더링도 동일)
        <div className="min-h-0 flex-1" />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <section
            aria-labelledby="welcome-heading"
            className="mx-auto w-full max-w-chat px-3.5 pt-[3vh] pb-6 text-center sm:px-5 short:pb-3"
          >
            <div className="relative inline-block">
              <Mascot className="size-32 sm:size-[168px] short:size-20" />
              <span
                aria-hidden="true"
                className="absolute top-2 left-[70%] rounded-[18px_18px_18px_6px] bg-surface px-3.5 py-1.5 font-display text-[15px] whitespace-nowrap shadow-clay-sm motion-safe:animate-float sm:left-[82%] sm:text-[17px]"
              >
                안녕! 나는 토키야
              </span>
            </div>
            <h1
              id="welcome-heading"
              className="mt-1.5 font-display text-[32px] leading-[1.2] sm:text-[42px] short:text-[28px]"
            >
              오늘 기분은 어때?
            </h1>
            <p className="mt-1 font-latin font-medium text-muted short:text-sm">
              Good conversations start here.
            </p>

            <ul
              aria-label="추천 질문"
              className="mt-[22px] grid gap-2.5 text-left sm:mt-[30px] sm:grid-cols-2 sm:gap-3.5 short:mt-3 short:gap-2"
            >
              {SUGGESTIONS.map(({ Icon, bg, text }) => (
                <li key={text}>
                  <button
                    type="button"
                    onClick={() => handleSelectSuggestion(text)}
                    className="flex w-full squish items-center gap-3 rounded-bubble bg-surface px-3.5 py-2.5 text-[15px] leading-[1.45] font-medium shadow-clay sm:px-4 sm:py-3.5 short:py-1.5"
                  >
                    <span
                      className={`grid size-[38px] shrink-0 place-items-center rounded-[14px] shadow-[inset_0_-3px_0_rgb(46_49_80/0.07)] sm:size-11 sm:rounded-2xl short:size-8 short:rounded-xl ${bg}`}
                    >
                      <Icon />
                    </span>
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

      {/* 하단 입력 독 */}
      <div className="mx-auto w-full max-w-chat shrink-0 px-3 pt-1 pb-2.5 sm:px-5 sm:pb-3.5">
        {storageError && (
          <p
            role="status"
            className="mb-2 text-center text-sm text-balance break-keep text-muted"
          >
            {storageError}
          </p>
        )}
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
