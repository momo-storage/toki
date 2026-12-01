import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { ChatStatus, UIMessage } from "ai";
import { CircleAlert, RotateCcw } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { Logo } from "@/components/logo";
import { Markdown } from "@/components/markdown";

// 하단에서 이 거리(px) 안에 있으면 "하단을 보고 있는 상태"로 보고 자동 스크롤한다.
const STICK_THRESHOLD_PX = 80;

/** 최대 출력 토큰에 도달해 답변이 중간에 끝났는지 (서버가 metadata.finishReason으로 전달) */
function isTruncated(message: UIMessage) {
  const metadata = message.metadata;
  return (
    typeof metadata === "object" &&
    metadata !== null &&
    "finishReason" in metadata &&
    metadata.finishReason === "length"
  );
}

/** UI Message의 text part만 이어 붙인 텍스트 (복사, 빈 응답 판단에 사용) */
function getMessageText(message: UIMessage) {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");
}

type MessageListProps = {
  messages: UIMessage[];
  status: ChatStatus;
  errorMessage: string | null;
  /** 사용자가 생성 중에 중지한 AI 응답의 id */
  stoppedMessageIds: ReadonlySet<string>;
  /** 오류로 중간에 끊긴 부분 응답의 id */
  incompleteMessageIds: ReadonlySet<string>;
  onRegenerate: () => void;
};

function RegenerateButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="응답 다시 생성"
      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-control text-muted transition-[color,background-color] hover:bg-sidebar-hover hover:text-foreground active:bg-sidebar-active"
    >
      <RotateCcw className="size-4" aria-hidden="true" />
    </button>
  );
}

function WaitingIndicator() {
  return (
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
  );
}

function AssistantBlock({ children }: { children: ReactNode }) {
  return (
    <div>
      <Logo size="sm" />
      {children}
    </div>
  );
}

export function MessageList({
  messages,
  status,
  errorMessage,
  stoppedMessageIds,
  incompleteMessageIds,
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
  }, [messages, lastMessage, status, errorMessage]);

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

        {messages.map((message) => {
          const text = getMessageText(message);
          const isLast = message === lastMessage;

          if (message.role === "user") {
            return (
              <article
                key={message.id}
                aria-label="내 메시지"
                className="flex justify-end"
              >
                <p className="max-w-[85%] rounded-panel bg-user-message px-4 py-3 leading-7 wrap-anywhere whitespace-pre-wrap">
                  {text}
                </p>
              </article>
            );
          }

          return (
            <article key={message.id} aria-label="toki. 응답">
              <Logo size="sm" />
              {/* 응답 스트림이 시작됐지만 아직 텍스트가 도착하지 않은 경우 */}
              {isLast && status === "streaming" && !text && (
                <WaitingIndicator />
              )}
              {/* parts 구조에 따라 text part를 순서대로 렌더링한다. (reasoning 등 다른 part는 표시하지 않음) */}
              {message.parts.map((part, index) =>
                part.type === "text" && part.text ? (
                  <div key={index} className="mt-2">
                    <Markdown content={part.text} />
                  </div>
                ) : null,
              )}
              {stoppedMessageIds.has(message.id) ? (
                <p className="mt-2 text-sm text-muted">응답을 중지했어요.</p>
              ) : incompleteMessageIds.has(message.id) &&
                !(isLast && status === "error") ? (
                // 오류 박스가 표시 중일 때는 중복 안내하지 않는다.
                <p className="mt-2 text-sm text-muted">
                  오류로 응답이 완료되지 않았어요.
                </p>
              ) : (
                isTruncated(message) && (
                  <p className="mt-2 text-sm text-muted">
                    답변이 최대 길이에 도달해 중간에 끝났어요. 이어서 질문해
                    주세요.
                  </p>
                )
              )}
              {/* 생성 중인 응답에는 동작 버튼을 표시하지 않는다. */}
              {!(isResponding && isLast) && (
                <div className="mt-2 -ml-2 flex items-center gap-1">
                  {text && <CopyButton text={text} label="응답 복사" />}
                  {isLast && status === "ready" && (
                    <RegenerateButton onClick={onRegenerate} />
                  )}
                </div>
              )}
            </article>
          );
        })}

        {/* 응답 대기: 서버 응답이 시작되기 전까지 표시 */}
        {status === "submitted" && (
          <AssistantBlock>
            <WaitingIndicator />
          </AssistantBlock>
        )}

        {/* 마지막이 사용자 메시지인 채로 응답이 없는 경우
            - 응답 시작 전 중지: "응답을 중지했어요."
            - 저장된 대화 복원 시 이전 오류·중단으로 응답이 없던 경우: "응답을 받지 못했어요." */}
        {status === "ready" && lastMessage?.role === "user" && (
          <AssistantBlock>
            <p className="mt-2 text-sm text-muted">
              {stoppedMessageIds.has(lastMessage.id)
                ? "응답을 중지했어요."
                : "응답을 받지 못했어요."}
            </p>
            <div className="mt-2 -ml-2 flex items-center gap-1">
              <RegenerateButton onClick={onRegenerate} />
            </div>
          </AssistantBlock>
        )}

        {status === "error" && (
          <div className="flex flex-col items-start gap-3 rounded-control border border-border bg-surface p-4 sm:flex-row sm:items-center">
            <p className="flex flex-1 items-center gap-2">
              <CircleAlert
                className="size-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              {errorMessage}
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
