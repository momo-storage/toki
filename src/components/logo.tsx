const SIZE_CLASS = {
  sm: "text-base",
  md: "text-xl",
  lg: "text-4xl",
} as const;

// 서비스 워드마크: "toki" + 포인트 컬러 마침표
export function Logo({ size = "md" }: { size?: keyof typeof SIZE_CLASS }) {
  return (
    <span
      className={`${SIZE_CLASS[size]} font-bold tracking-tight text-foreground`}
    >
      toki<span className="text-primary">.</span>
    </span>
  );
}

// 브랜드 심볼: "t" + 마침표 (파비콘 src/app/icon.svg와 같은 도형)
// 장식 요소이므로 스크린 리더에서 숨긴다. 크기는 className(size-*)으로 지정한다.
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className}`}
    >
      <rect width="32" height="32" rx="7" className="fill-primary" />
      <path
        d="M9.5 6.5h5v4.5h5v4.5h-5v6q0 2.5 2.5 2.5h2.5v4.5h-3.5q-6.5 0-6.5-6.5v-6.5h-3v-4.5h3z"
        className="fill-white"
      />
      <circle cx="24.5" cy="25.5" r="3" className="fill-sidebar" />
    </svg>
  );
}
