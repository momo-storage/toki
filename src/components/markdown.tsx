import { isValidElement, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkCjkFriendly from "remark-cjk-friendly";
import remarkGfm from "remark-gfm";
import { CopyButton } from "@/components/copy-button";

// 코드 블록: 네이비 카드 + 언어 표시 + 복사 버튼, 긴 코드는 블록 내부에서만 가로 스크롤
function CodeBlock({ children }: { children?: ReactNode }) {
  const code = isValidElement<{ className?: string; children?: ReactNode }>(
    children,
  )
    ? children.props
    : { className: undefined, children };
  const language = /language-([\w-]+)/.exec(code.className ?? "")?.[1];
  const text = String(code.children ?? "").replace(/\n$/, "");

  return (
    <div className="my-3 overflow-hidden rounded-[20px] bg-code text-code-text shadow-code">
      <div className="flex items-center justify-between py-2 pr-2 pl-4">
        <span className="rounded-full bg-code-chip px-2.5 py-0.5 font-latin text-[13px] font-semibold">
          {language ?? "code"}
        </span>
        <CopyButton text={text} label="코드 복사" variant="code" />
      </div>
      <pre className="overflow-x-auto px-4.5 pt-1 pb-4.5 text-[13.5px] leading-[1.75]">
        <code className="font-mono">{text}</code>
      </pre>
    </div>
  );
}

// 페이지의 h1과 겹치지 않도록 마크다운 제목은 한 단계 낮춰 렌더링한다. (# → h2)
// 제목은 Jua로 표시하고, 위 여백을 아래 여백보다 넓게 두어 다음 내용과 묶어 보이게 한다.
// 목록 안의 목록은 간격을 좁힌다.
const components: Components = {
  h1: ({ children }) => (
    <h2 className="mt-6 mb-2 font-display text-2xl leading-snug">{children}</h2>
  ),
  h2: ({ children }) => (
    <h3 className="mt-5 mb-1.5 font-display text-xl leading-snug">
      {children}
    </h3>
  ),
  h3: ({ children }) => <h4 className="mt-4 mb-1 font-bold">{children}</h4>,
  p: ({ children }) => <p className="my-2">{children}</p>,
  ul: ({ children }) => (
    <ul className="md-bullets my-2 grid gap-1.5 [li_&]:my-1.5">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2 list-decimal space-y-1.5 pl-6 marker:font-latin marker:font-semibold marker:text-soda [li_&]:my-1.5">
      {children}
    </ol>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-3 rounded-2xl bg-lemon/50 px-4 py-2.5">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-5 border-t-2 border-dashed border-clay" />,
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-soda-deep underline decoration-2 underline-offset-2 hover:text-soda"
    >
      {children}
    </a>
  ),
  // 표: 라벤더 바탕 위에 흰 알약형 행
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-[18px] bg-background p-1">
      <table className="w-full border-separate border-spacing-y-1 text-[14.5px] wrap-normal">
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th className="px-3.5 py-1.5 text-left font-display text-[15px] font-normal whitespace-nowrap text-muted">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="bg-surface px-3.5 py-2 align-top break-keep first:rounded-l-[14px] first:font-semibold last:rounded-r-[14px]">
      {children}
    </td>
  ),
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  // 인라인 코드 (코드 블록의 code는 CodeBlock에서 직접 렌더링한다)
  code: ({ children }) => (
    <code className="rounded-lg bg-background px-[7px] py-0.5 font-mono text-[0.86em] text-soda-deep">
      {children}
    </code>
  ),
};

// AI 응답 마크다운 렌더링
// rehype-raw를 사용하지 않으므로 raw HTML은 렌더링되지 않는다.
// 링크의 javascript: 등 위험한 URL은 react-markdown 기본 urlTransform이 제거한다.
// remark-cjk-friendly: "**강조.**입니다"처럼 강조 기호 뒤에 한글이 붙는 경우도 강조로 인식한다.
export function Markdown({ content }: { content: string }) {
  return (
    <div className="wrap-anywhere [&>:first-child]:mt-0 [&>:last-child]:mb-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkCjkFriendly]}
        components={components}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
