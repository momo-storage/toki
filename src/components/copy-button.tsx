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
  /** true면 아이콘 옆에 "복사" 텍스트를 항상 표시한다. */
  showText?: boolean;
};

// AI 응답 복사와 코드 블록 복사에 함께 사용한다.
export function CopyButton({ text, label, showText = false }: CopyButtonProps) {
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
  const visibleText =
    state === "idle" ? (showText ? "복사" : null) : FEEDBACK[state];

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={label}
      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-control px-2 text-xs text-muted transition-[color,background-color] hover:bg-sidebar-hover hover:text-foreground active:bg-sidebar-active"
    >
      <Icon className="size-4" aria-hidden="true" />
      {visibleText && <span aria-hidden="true">{visibleText}</span>}
      {/* 복사 결과는 스크린 리더에도 안내한다. */}
      <span role="status" className="sr-only">
        {state === "idle" ? "" : FEEDBACK[state]}
      </span>
    </button>
  );
}
