import { isValidElement, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkCjkFriendly from "remark-cjk-friendly";
import remarkGfm from "remark-gfm";
import { CopyButton } from "@/components/copy-button";

// 코드 블록: 언어 표시 + 복사 버튼, 긴 코드는 블록 내부에서만 가로 스크롤
function CodeBlock({ children }: { children?: ReactNode }) {
  const code = isValidElement<{ className?: string; children?: ReactNode }>(
    children,
  )
    ? children.props
    : { className: undefined, children };
  const language = /language-([\w-]+)/.exec(code.className ?? "")?.[1];
  const text = String(code.children ?? "").replace(/\n$/, "");

  return (
    <div className="my-4 overflow-hidden rounded-control border border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border py-1 pr-1 pl-4">
        <span className="font-mono text-xs text-muted">
          {language ?? "code"}
        </span>
        <CopyButton text={text} label="코드 복사" showText />
      </div>
      <pre className="overflow-x-auto p-4 text-sm leading-6">
        <code className="font-mono">{text}</code>
      </pre>
    </div>
  );
}

// 페이지의 h1과 겹치지 않도록 마크다운 제목은 한 단계 낮춰 렌더링한다. (# → h2)
const components: Components = {
  h1: ({ children }) => (
    <h2 className="mt-6 mb-3 text-xl font-bold">{children}</h2>
  ),
  h2: ({ children }) => (
    <h3 className="mt-6 mb-3 text-lg font-bold">{children}</h3>
  ),
  h3: ({ children }) => <h4 className="mt-5 mb-2 font-semibold">{children}</h4>,
  p: ({ children }) => <p className="my-3">{children}</p>,
  ul: ({ children }) => (
    <ul className="my-3 list-disc space-y-1 pl-6">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-3 list-decimal space-y-1 pl-6">{children}</ol>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-4 border-l-4 border-sidebar pl-4 text-muted">
      {children}
    </blockquote>
  ),
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline underline-offset-2 hover:text-primary-hover"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto rounded-control border border-border">
      <table className="w-full border-collapse text-sm wrap-normal">
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-border bg-surface px-3 py-2 text-left font-semibold whitespace-nowrap">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-border px-3 py-2 align-top break-keep">
      {children}
    </td>
  ),
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  // 인라인 코드 (코드 블록의 code는 CodeBlock에서 직접 렌더링한다)
  code: ({ children }) => (
    <code className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-sm">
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
    <div className="leading-7 wrap-anywhere [&>:first-child]:mt-0 [&>:last-child]:mb-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkCjkFriendly]}
        components={components}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
