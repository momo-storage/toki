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
