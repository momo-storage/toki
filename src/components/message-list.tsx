import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { ChatStatus, UIMessage } from "ai";
import { RotateCcw } from "lucide-react";
import { CopyButton } from "@/components/copy-button";
import { Mascot } from "@/components/logo";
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

const AVATAR_COLORS = {
  lilac: "bg-lilac",
  mint: "bg-mint",
  peach: "bg-peach",
} as const;

// AI 아바타: 마스코트 토키. article의 이름("toki. 응답")과 겹치므로 스크린 리더에서 숨긴다.
function Avatar({
  color = "lilac",
  jumping = false,
}: {
  color?: keyof typeof AVATAR_COLORS;
  jumping?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-9 shrink-0 place-items-center overflow-hidden rounded-[14px] shadow-[inset_0_-3px_0_rgb(46_49_80/0.08)] sm:size-[46px] sm:rounded-[18px] ${AVATAR_COLORS[color]} ${jumping ? "animate-jump" : ""}`}
    >
      <Mascot className="size-[34px] sm:size-11" />
    </span>
  );
}

// AI 말풍선: 왼쪽 위 모서리만 작게 해 아바타 쪽을 가리킨다.
const AI_BUBBLE = "rounded-[8px_26px_26px_26px] px-4 py-3 sm:px-5 sm:py-3.5";

// 응답 대기 표시: 말풍선 안에서 색 점 세 개가 차례로 튄다.
// 생성 상태는 role="status"로 안내하므로 점은 스크린 리더에서 숨긴다.
function WaitingDots() {
  return (
    <span aria-hidden="true" className="inline-flex gap-1.5 px-0.5 py-1.5">
      {["bg-coral", "bg-soda", "bg-mint-deep"].map((color, index) => (
        <span
          key={color}
          style={{ animationDelay: `${index * 150}ms` }}
          className={`size-2.5 animate-bounce-dot rounded-full ${color}`}
        />
      ))}
    </span>
  );
}

// 응답 상태 안내 (중지·잘림·오류로 끊김): 말풍선 하단에 점선으로 구분해 표시한다.
function StatusNote({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 border-t-2 border-dashed border-background pt-2.5 text-[13px] text-muted first:mt-0 first:border-t-0 first:pt-0">
      {children}
    </p>
  );
}

function RegenerateButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="응답 다시 생성"
      className="button-mini"
    >
      <RotateCcw className="size-[15px]" strokeWidth={2.4} aria-hidden="true" />
      <span aria-hidden="true">다시 생성</span>
    </button>
  );
}

// 질문 바로 다음에 오는 응답 영역 (응답 대기, 응답 없음 안내)
function AssistantRow({
  children,
  jumping = false,
}: {
  children: ReactNode;
  jumping?: boolean;
}) {
  return (
    <div className="mt-4 flex items-start gap-2 sm:gap-2.5">
      <Avatar jumping={jumping} />
      <div className="min-w-0 flex-1">{children}</div>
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

  // AI 아바타 색을 응답마다 번갈아 바꾼다. (라일락 → 민트)
  let assistantIndex = 0;

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      // relative: 내부 sr-only(absolute) 요소가 문서 전체 높이를 늘리지 않도록 스크롤 영역 안에 가둔다.
      className="relative min-h-0 flex-1 overflow-y-auto"
    >
      {/* 턴 단위 간격: 질문과 답변은 가깝게(mt-4), 다음 질문과는 넓게(mt-[34px]) */}
      <div className="mx-auto flex w-full max-w-chat flex-col px-3.5 pt-4.5 pb-7 sm:px-5">
        <h1 className="sr-only">대화</h1>

        {messages.map((message) => {
          const text = getMessageText(message);
          const isLast = message === lastMessage;

          if (message.role === "user") {
            return (
              <article
                key={message.id}
                aria-label="내 메시지"
                className="mt-[34px] flex justify-end first-of-type:mt-1"
              >
                {/* 오른쪽 아래 모서리만 작게 해 말하는 방향을 나타낸다. */}
                <p className="max-w-[86%] rounded-bubble rounded-br-lg bg-soda px-4.5 py-3 font-medium wrap-anywhere whitespace-pre-wrap text-white shadow-bubble-user sm:max-w-[80%]">
                  {text}
                </p>
              </article>
            );
          }

          const isWaitingText = isLast && status === "streaming" && !text;
          const note = stoppedMessageIds.has(message.id) ? (
            <StatusNote>응답을 중지했어요.</StatusNote>
          ) : incompleteMessageIds.has(message.id) &&
            !(isLast && status === "error") ? (
            // 오류 말풍선이 표시 중일 때는 중복 안내하지 않는다.
            <StatusNote>오류로 응답이 완료되지 않았어요.</StatusNote>
          ) : isTruncated(message) ? (
            <StatusNote>
              답변이 최대 길이에 도달해 중간에 끝났어요. 이어서 질문해 주세요.
            </StatusNote>
          ) : null;
          const avatarColor = assistantIndex++ % 2 === 0 ? "lilac" : "mint";

          return (
            <article
              key={message.id}
              aria-label="toki. 응답"
              className="mt-4 flex items-start gap-2 sm:gap-2.5"
            >
              <Avatar color={avatarColor} jumping={isWaitingText} />
              <div className="min-w-0 flex-1">
                {(text || note || isWaitingText) && (
                  <div className={`${AI_BUBBLE} bg-surface shadow-clay`}>
                    {/* 응답 스트림이 시작됐지만 아직 텍스트가 도착하지 않은 경우 */}
                    {isWaitingText && <WaitingDots />}
                    {/* parts 구조에 따라 text part를 순서대로 렌더링한다. (reasoning 등 다른 part는 표시하지 않음) */}
                    {message.parts.map((part, index) =>
                      part.type === "text" && part.text ? (
                        <div key={index} className="mt-2 first:mt-0">
                          <Markdown content={part.text} />
                        </div>
                      ) : null,
                    )}
                    {note}
                  </div>
                )}
                {/* 생성 중인 응답에는 동작 버튼을 표시하지 않는다. */}
                {!(isResponding && isLast) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {text && <CopyButton text={text} label="응답 복사" />}
                    {isLast && status === "ready" && (
                      <RegenerateButton onClick={onRegenerate} />
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}

        {/* 응답 대기: 서버 응답이 시작되기 전까지 표시 */}
        {status === "submitted" && (
          <AssistantRow jumping>
            <div className={`${AI_BUBBLE} inline-block bg-surface shadow-clay`}>
              <WaitingDots />
            </div>
          </AssistantRow>
        )}

        {/* 마지막이 사용자 메시지인 채로 응답이 없는 경우
            - 응답 시작 전 중지: "응답을 중지했어요."
            - 저장된 대화 복원 시 이전 오류·중단으로 응답이 없던 경우: "응답을 받지 못했어요." */}
        {status === "ready" && lastMessage?.role === "user" && (
          <AssistantRow>
            <div className={`${AI_BUBBLE} bg-surface shadow-clay`}>
              <p className="text-muted">
                {stoppedMessageIds.has(lastMessage.id)
                  ? "응답을 중지했어요."
                  : "응답을 받지 못했어요."}
              </p>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <RegenerateButton onClick={onRegenerate} />
            </div>
          </AssistantRow>
        )}

        {status === "error" && (
          <div className="mt-4 flex items-start gap-2 sm:gap-2.5">
            <Avatar color="peach" />
            <div
              className={`${AI_BUBBLE} min-w-0 flex-1 bg-error-surface shadow-error`}
            >
              <p className="mb-3 flex items-start gap-2.5 font-medium">
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="mt-px size-[22px] shrink-0"
                >
                  <circle cx="12" cy="12" r="10" fill="#ff917c" />
                  <path
                    d="M12 7v6"
                    stroke="#fff"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                  <circle cx="12" cy="16.6" r="1.5" fill="#fff" />
                </svg>
                {errorMessage}
              </p>
              <button
                type="button"
                onClick={onRegenerate}
                className="button-primary"
              >
                다시 시도
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
