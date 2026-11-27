import { useId, type ReactNode } from "react";
import { SquarePen } from "lucide-react";
import { Logo } from "@/components/logo";
import type { ChatSummary } from "@/lib/mock-chats";

type SidebarProps = {
  chats: ChatSummary[];
  selectedChatId: string | null;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  /** 브랜드 영역 오른쪽에 둘 버튼 (모바일 Drawer의 닫기 버튼 등) */
  headerAction?: ReactNode;
};

// 데스크톱 사이드바와 모바일 Drawer에서 같은 내용을 사용한다.
// 두 곳에 동시에 렌더링되므로 id는 useId로 생성해 중복을 피한다.
export function Sidebar({
  chats,
  selectedChatId,
  onSelectChat,
  onNewChat,
  headerAction,
}: SidebarProps) {
  const historyHeadingId = useId();

  return (
    <div className="flex h-full flex-col bg-sidebar">
      <div className="flex h-header shrink-0 items-center justify-between pr-2 pl-5">
        <Logo />
        {headerAction}
      </div>

      <div className="shrink-0 px-3 pt-1 pb-4">
        <button
          type="button"
          className="button-primary w-full"
          onClick={onNewChat}
        >
          <SquarePen className="size-4" aria-hidden="true" />새 채팅
        </button>
      </div>

      <nav
        aria-labelledby={historyHeadingId}
        className="min-h-0 flex-1 overflow-y-auto px-3 pb-4"
      >
        <h2
          id={historyHeadingId}
          className="px-3 pb-2 text-xs font-medium text-muted"
        >
          최근 대화
        </h2>
        <ul className="flex flex-col gap-0.5">
          {chats.map((chat) => {
            const isSelected = chat.id === selectedChatId;
            return (
              <li key={chat.id}>
                <button
                  type="button"
                  aria-current={isSelected ? "true" : undefined}
                  onClick={() => onSelectChat(chat.id)}
                  className={`relative flex w-full cursor-pointer items-center rounded-control px-3 py-2 text-left text-sm transition-[color,background-color] ${
                    isSelected
                      ? "bg-sidebar-active font-semibold before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-primary"
                      : "hover:bg-sidebar-hover"
                  }`}
                >
                  <span className="truncate">{chat.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
