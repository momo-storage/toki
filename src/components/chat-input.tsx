"use client";

import {
  useId,
  useLayoutEffect,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { ArrowUp, Square } from "lucide-react";
import { MAX_MESSAGE_LENGTH } from "@/lib/chat-limits";

// textarea 최대 높이(px). 초과하면 내부 스크롤된다. max-h-48(12rem)과 같은 값이다.
const MAX_TEXTAREA_HEIGHT = 192;

// 터치 중심 기기(모바일): Enter는 줄바꿈으로 두고 전송 버튼으로만 전송한다.
const TOUCH_DEVICE_QUERY = "(pointer: coarse)";

type ChatInputProps = {
  value: string;
  onChange: (value: string) => void;
  /** 공백을 제거한 메시지를 전달한다. 빈 메시지는 호출되지 않는다. */
  onSubmit: (message: string) => void;
  /** 추천 질문 선택 시 초점 이동 등 상위에서 textarea를 제어하기 위한 ref */
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  /** AI 응답 대기·생성 중이면 전송 대신 중지 버튼을 표시한다. */
  isResponding: boolean;
  onStop: () => void;
  /** 대화 길이 제한 등으로 새 메시지를 보낼 수 없는 경우 */
  submitDisabled?: boolean;
};

export function ChatInput({
  value,
  onChange,
  onSubmit,
  textareaRef,
  isResponding,
  onStop,
  submitDisabled = false,
}: ChatInputProps) {
  const textareaId = useId();
  const message = value.trim();
  // 응답 중에도 입력은 가능하지만 전송은 응답이 끝난 뒤에만 할 수 있다.
  const canSubmit = message.length > 0 && !isResponding && !submitDisabled;

  // 입력 내용(추천 질문 반영 포함)에 맞춰 높이를 조절한다.
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_TEXTAREA_HEIGHT)}px`;
  }, [value, textareaRef]);

  const submit = () => {
    if (!canSubmit) return;
    onSubmit(message);
  };

  // PC: Enter 전송, Shift+Enter 줄바꿈 / 모바일: Enter 줄바꿈, 전송 버튼으로 전송
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (window.matchMedia(TOUCH_DEVICE_QUERY).matches) return;
    // 한글 등 IME 조합 중의 Enter는 글자 확정용이므로 전송하지 않는다.
    // Safari는 조합 확정 Enter에서 isComposing이 false일 수 있어 keyCode 229도 확인한다.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    submit();
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex items-end gap-2 rounded-composer bg-surface py-2 pr-2 pl-5.5 shadow-clay transition-shadow focus-within:shadow-[0_6px_0_var(--color-soda-soft),0_10px_24px_rgb(108_140_255/0.15)] has-[textarea:focus-visible]:outline-3 has-[textarea:focus-visible]:outline-offset-3 has-[textarea:focus-visible]:outline-soda">
        <label htmlFor={textareaId} className="sr-only">
          메시지 입력
        </label>
        <textarea
          ref={textareaRef}
          id={textareaId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder="토키에게 말을 걸어 보세요"
          className="max-h-48 min-h-12 flex-1 resize-none overflow-y-auto bg-transparent py-3 leading-6 text-foreground placeholder:text-placeholder focus-visible:outline-none"
        />
        {/* 전송·중지를 같은 버튼 요소로 전환해 키보드 초점이 사라지지 않도록 한다. */}
        <button
          type={isResponding ? "button" : "submit"}
          onClick={isResponding ? onStop : undefined}
          disabled={!isResponding && !canSubmit}
          aria-label={isResponding ? "응답 중지" : "메시지 보내기"}
          className="grid size-[50px] shrink-0 squish place-items-center rounded-full bg-soda text-white shadow-soda enabled:active:shadow-none disabled:cursor-not-allowed disabled:bg-soda-soft disabled:shadow-none"
        >
          {isResponding ? (
            <Square className="size-5 fill-current" aria-hidden="true" />
          ) : (
            <ArrowUp
              className="size-[22px]"
              strokeWidth={3}
              aria-hidden="true"
            />
          )}
        </button>
      </div>
      <p className="mx-2 mt-3 text-center text-[12.5px] leading-normal text-balance break-keep text-muted">
        메시지는 Google Gemini API로 전송되며, 서비스 개선에 사용될 수 있어요.
        개인정보 및 민감정보는 입력하지 마세요. AI 답변은 정확하지 않을 수
        있어요.
      </p>
    </form>
  );
}
