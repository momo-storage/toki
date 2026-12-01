import { useId } from "react";

// 서비스 워드마크: "toki" + 코랄 마침표 (마스코트 꼬리와 같은 색)
export function Logo() {
  return (
    <span className="font-latin text-[25px] leading-none font-bold tracking-[-0.5px] text-foreground">
      toki<span className="text-coral">.</span>
    </span>
  );
}

// 마스코트 토키: 말랑한 입체 토끼. 오른쪽 아래의 동그란 꼬리가 "toki."의 마침표다.
// 장식 요소이므로 스크린 리더에서 숨긴다. 크기는 className(size-*)으로 지정한다.
// 한 화면에 여러 번 렌더링되므로 그라데이션 id는 useId로 만든다.
export function Mascot({ className = "" }: { className?: string }) {
  const id = useId();
  const head = `${id}-head`;
  const tail = `${id}-tail`;

  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <radialGradient id={head} cx="40%" cy="35%" r="75%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".7" stopColor="#f6f5ff" />
          <stop offset="1" stopColor="#e3e3f7" />
        </radialGradient>
        <radialGradient id={tail} cx="35%" cy="30%" r="70%">
          <stop offset="0" stopColor="#ffc0b2" />
          <stop offset="1" stopColor="#ff8b74" />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="110" rx="30" ry="5" fill="#2e3150" opacity=".08" />
      <path
        d="M42 54 C32 30 32 8 43 6 C55 4 57 30 55 54 Z"
        fill={`url(#${head})`}
      />
      <path d="M45 46 C40 30 40 15 44 13 C49 12 50 30 50 46 Z" fill="#ffc9b9" />
      <path
        d="M66 54 C69 32 76 16 87 18 C99 21 92 40 76 56 Z"
        fill={`url(#${head})`}
      />
      <path d="M71 49 C73 35 79 25 85 26 C91 28 86 40 76 51 Z" fill="#ffc9b9" />
      <ellipse cx="60" cy="78" rx="37" ry="31" fill={`url(#${head})`} />
      <circle cx="101" cy="98" r="9" fill={`url(#${tail})`} />
      <ellipse cx="47" cy="75" rx="4.2" ry="5" fill="#2e3150" />
      <circle cx="48.4" cy="73.2" r="1.4" fill="#fff" />
      <ellipse cx="73" cy="75" rx="4.2" ry="5" fill="#2e3150" />
      <circle cx="74.4" cy="73.2" r="1.4" fill="#fff" />
      <ellipse cx="37" cy="87" rx="7" ry="4.2" fill="#ffb3a1" opacity=".75" />
      <ellipse cx="83" cy="87" rx="7" ry="4.2" fill="#ffb3a1" opacity=".75" />
      <path
        d="M55 84 q2.5 3.5 5 0 q2.5 3.5 5 0"
        fill="none"
        stroke="#2e3150"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
