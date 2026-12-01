import { useEffect, useState } from "react";
import { Check, Copy, X } from "lucide-react";

type CopyState = "idle" | "copied" | "failed";

const RESET_DELAY_MS = 2000;

const FEEDBACK: Record<Exclude<CopyState, "idle">, string> = {
  copied: "복사됨",
  failed: "복사 실패",
};

type CopyButtonProps = {
  text: string;
  /** 버튼의 접근 가능한 이름 (예: "응답 복사", "코드 복사") */
  label: string;
  /** action: 응답 아래 흰 알약 버튼 / code: 코드 블록(네이비) 안의 버튼 */
  variant?: "action" | "code";
};

const VARIANT_CLASS = {
  action: "button-mini",
  code: "squish inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-code-chip px-3 text-[13px] font-semibold text-code-text",
} as const;

// AI 응답 복사와 코드 블록 복사에 함께 사용한다. 아이콘 옆에 "복사" 텍스트를 함께 표시한다.
export function CopyButton({
  text,
  label,
  variant = "action",
}: CopyButtonProps) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), RESET_DELAY_MS);
    return () => clearTimeout(timer);
  }, [state]);

  const handleCopy = async () => {
    try {
      // 보안 컨텍스트(HTTPS, localhost)가 아니면 clipboard API가 없어 실패로 안내한다.
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  };

  const Icon = state === "copied" ? Check : state === "failed" ? X : Copy;
  const visibleText = state === "idle" ? "복사" : FEEDBACK[state];

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={label}
      className={VARIANT_CLASS[variant]}
    >
      <Icon className="size-[15px]" strokeWidth={2.4} aria-hidden="true" />
      <span aria-hidden="true">{visibleText}</span>
      {/* 복사 결과는 스크린 리더에도 안내한다. */}
      <span role="status" className="sr-only">
        {state === "idle" ? "" : FEEDBACK[state]}
      </span>
    </button>
  );
}
