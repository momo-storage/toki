import { useLayoutEffect, useRef } from "react";
import { CircleAlert, RotateCcw } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { Logo } from "@/components/logo";
import { Markdown } from "@/components/markdown";
import type { ChatMessage, ChatStatus } from "@/lib/mock-chat";

// 하단에서 이 거리(px) 안에 있으면 "하단을 보고 있는 상태"로 보고 자동 스크롤한다.
const STICK_THRESHOLD_PX = 80;

type MessageListProps = {
  messages: ChatMessage[];
  status: ChatStatus;
  error: string | null;
  onRegenerate: () => void;
};

export function MessageList({
  messages,
  status,
  error,
  onRegenerate,
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const messageCountRef = useRef(0);

  const lastMessage = messages.at(-1);
  const isResponding = status === "submitted" || status === "streaming";

  // 새 메시지·응답 내용이 추가되면 하단으로 스크롤한다.
  // 사용자가 이전 메시지를 보고 있으면(하단에서 벗어남) 강제로 이동하지 않는다.
  // 단, 사용자가 새 메시지를 보낸 경우에는 항상 하단으로 이동한다.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const isNewUserMessage =
      messages.length > messageCountRef.current && lastMessage?.role === "user";
    messageCountRef.current = messages.length;
    if (isNewUserMessage) stickToBottomRef.current = true;
    if (stickToBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [messages, lastMessage, status, error]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < STICK_THRESHOLD_PX;
  };

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      // relative: 내부 sr-only(absolute) 요소가 문서 전체 높이를 늘리지 않도록 스크롤 영역 안에 가둔다.
      className="relative min-h-0 flex-1 overflow-y-auto"
    >
      <div className="mx-auto flex w-full max-w-chat flex-col gap-8 px-4 py-6">
        <h1 className="sr-only">대화</h1>

        {messages.map((message) =>
          message.role === "user" ? (
            <article
              key={message.id}
              aria-label="내 메시지"
              className="flex justify-end"
            >
              <p className="max-w-[85%] rounded-panel bg-user-message px-4 py-3 leading-7 wrap-anywhere whitespace-pre-wrap">
                {message.content}
              </p>
            </article>
          ) : (
            <article key={message.id} aria-label="toki. 응답">
              <Logo size="sm" />
              {message.content && (
                <div className="mt-2">
                  <Markdown content={message.content} />
                </div>
              )}
              {message.stopped && (
                <p className="mt-2 text-sm text-muted">응답을 중지했어요.</p>
              )}
              {/* 생성 중인 응답에는 동작 버튼을 표시하지 않는다. */}
              {!(isResponding && message === lastMessage) && (
                <div className="mt-2 -ml-2 flex items-center gap-1">
                  {message.content && (
                    <CopyButton text={message.content} label="응답 복사" />
                  )}
                  {message === lastMessage && status === "ready" && (
                    <button
                      type="button"
                      onClick={onRegenerate}
                      aria-label="응답 다시 생성"
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-control text-muted transition-[color,background-color] hover:bg-sidebar-hover hover:text-foreground active:bg-sidebar-active"
                    >
                      <RotateCcw className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </article>
          ),
        )}

        {/* 응답 대기: 첫 내용이 도착하기 전까지 표시 */}
        {status === "submitted" && (
          <div>
            <Logo size="sm" />
            <p className="mt-2 flex items-center gap-2 text-muted">
              답변을 준비하고 있어요
              <span className="flex gap-1" aria-hidden="true">
                {[0, 150, 300].map((delay) => (
                  <span
                    key={delay}
                    style={{ animationDelay: `${delay}ms` }}
                    className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse"
                  />
                ))}
              </span>
            </p>
          </div>
        )}

        {status === "error" && (
          <div className="flex flex-col items-start gap-3 rounded-control border border-border bg-white p-4 sm:flex-row sm:items-center">
            <p className="flex flex-1 items-center gap-2">
              <CircleAlert
                className="size-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              {error} 잠시 후 다시 시도해 주세요.
            </p>
            <button
              type="button"
              onClick={onRegenerate}
              className="button-primary"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              다시 시도
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
