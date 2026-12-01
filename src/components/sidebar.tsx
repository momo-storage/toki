import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Ellipsis, Pencil, Trash2 } from "lucide-react";
import type { Conversation } from "@/lib/conversation-storage";

const TITLE_INPUT_MAX_LENGTH = 100;

// 대화 카드 앞의 색 점. 목록 순서가 바뀌어도 같은 대화는 같은 색이 되도록 id로 고른다.
const DOT_COLORS = [
  "bg-soda",
  "bg-coral",
  "bg-mint-deep",
  "bg-peach",
  "bg-lilac",
];
function getDotColor(id: string) {
  let sum = 0;
  for (const char of id) sum += char.charCodeAt(0);
  return DOT_COLORS[sum % DOT_COLORS.length];
}

// 수정일: 오늘이면 "오늘", 아니면 "12월 2일"
function formatDate(timestamp: number) {
  const date = new Date(timestamp);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "오늘";
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

type SidebarProps = {
  conversations: Conversation[];
  /** 저장된 대화를 불러오기 전에는 목록·빈 상태를 표시하지 않는다. */
  isLoaded: boolean;
  selectedConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, title: string) => void;
  onRequestDelete: (id: string) => void;
  /** 시트 제목 오른쪽에 둘 버튼 (닫기 버튼) */
  headerAction?: ReactNode;
};

// 대화 목록 시트의 내용. id는 useId로 생성한다.
export function Sidebar({
  conversations,
  isLoaded,
  selectedConversationId,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onRequestDelete,
  headerAction,
}: SidebarProps) {
  const baseId = useId();
  const historyHeadingId = `${baseId}-history`;
  const rootRef = useRef<HTMLDivElement>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  // Enter·Escape로 편집을 끝낸 뒤 이어지는 blur에서 다시 저장하지 않도록 한다.
  const skipBlurSaveRef = useRef(false);

  const focusElement = (selector: string) => {
    requestAnimationFrame(() =>
      rootRef.current?.querySelector<HTMLElement>(selector)?.focus(),
    );
  };

  // 더보기 메뉴: 열리면 첫 항목으로 초점 이동, 메뉴 바깥을 누르면 닫는다.
  useEffect(() => {
    if (!openMenuId) return;
    requestAnimationFrame(() =>
      rootRef.current
        ?.querySelector<HTMLElement>(`[data-menu-for="${openMenuId}"] button`)
        ?.focus(),
    );
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (
        !target?.closest(
          `[data-menu-for="${openMenuId}"], [data-menu-trigger="${openMenuId}"]`,
        )
      ) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [openMenuId]);

  const closeMenu = (id: string) => {
    setOpenMenuId(null);
    focusElement(`[data-menu-trigger="${id}"]`);
  };

  const startEditing = (conversation: Conversation) => {
    setOpenMenuId(null);
    setEditValue(conversation.title);
    setEditingId(conversation.id);
  };

  // 공백만 입력했거나 변경이 없으면 저장하지 않는다.
  const finishEditing = (id: string, save: boolean) => {
    const original = conversations.find((c) => c.id === id)?.title;
    const title = editValue.trim();
    if (save && title && title !== original) onRenameConversation(id, title);
    setEditingId(null);
    focusElement(`[data-conversation-id="${id}"]`);
  };

  const handleEditKeyDown = (
    event: KeyboardEvent<HTMLInputElement>,
    id: string,
  ) => {
    // 한글 IME 조합 중의 Enter는 글자 확정용이므로 저장하지 않는다.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter") {
      event.preventDefault();
      skipBlurSaveRef.current = true;
      finishEditing(id, true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      // 모바일 Drawer(dialog)가 Escape로 함께 닫히지 않도록 한다.
      event.stopPropagation();
      skipBlurSaveRef.current = true;
      finishEditing(id, false);
    }
  };

  return (
    <div ref={rootRef} className="flex h-full flex-col gap-3.5 px-4 py-4.5">
      <div className="flex items-center justify-between">
        <h2 id={historyHeadingId} className="font-display text-[22px]">
          토키와의 대화
        </h2>
        {headerAction}
      </div>

      <button
        type="button"
        className="button-primary w-full"
        onClick={onNewChat}
      >
        새 대화 시작하기
      </button>

      <nav
        aria-labelledby={historyHeadingId}
        className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pt-1 pb-2"
      >
        {isLoaded && conversations.length === 0 && (
          <p className="rounded-[20px] bg-surface/60 px-4 py-3 text-sm text-muted">
            아직 대화가 없어요.
          </p>
        )}

        <ul className="flex flex-col gap-2.5">
          {conversations.map((conversation) => {
            const { id, title, updatedAt } = conversation;
            const isSelected = id === selectedConversationId;
            const isMenuOpen = id === openMenuId;
            const menuId = `${baseId}-menu-${id}`;

            if (id === editingId) {
              return (
                <li key={id}>
                  <input
                    type="text"
                    aria-label="대화 제목"
                    value={editValue}
                    maxLength={TITLE_INPUT_MAX_LENGTH}
                    autoFocus
                    onFocus={(event) => event.currentTarget.select()}
                    onChange={(event) => setEditValue(event.target.value)}
                    onKeyDown={(event) => handleEditKeyDown(event, id)}
                    onBlur={() => {
                      if (skipBlurSaveRef.current) {
                        skipBlurSaveRef.current = false;
                        return;
                      }
                      finishEditing(id, true);
                    }}
                    className="w-full rounded-[20px] border-2 border-soda bg-surface px-3.5 py-3 text-[14.5px] text-foreground shadow-clay-sm"
                  />
                </li>
              );
            }

            return (
              <li key={id}>
                <div className="relative">
                  <button
                    type="button"
                    data-conversation-id={id}
                    aria-current={isSelected ? "true" : undefined}
                    title={title}
                    onClick={() => onSelectConversation(id)}
                    className={`flex w-full squish items-center gap-3 rounded-[20px] border-2 bg-surface py-2.5 pr-12 pl-3.5 text-left shadow-clay-sm ${
                      isSelected ? "border-soda" : "border-transparent"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-3.5 shrink-0 rounded-[6px] ${getDotColor(id)}`}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-[14.5px] font-semibold">
                        {title}
                      </span>
                      <span className="block text-[12.5px] text-muted">
                        {formatDate(updatedAt)}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    data-menu-trigger={id}
                    aria-label={`"${title}" 대화 더보기`}
                    aria-expanded={isMenuOpen}
                    aria-controls={isMenuOpen ? menuId : undefined}
                    onClick={() => setOpenMenuId(isMenuOpen ? null : id)}
                    className="absolute top-1/2 right-2 inline-grid size-[34px] -translate-y-1/2 cursor-pointer place-items-center rounded-xl text-muted transition-[color,background-color] hover:bg-background hover:text-foreground aria-expanded:bg-background"
                  >
                    <Ellipsis
                      className="size-[18px]"
                      strokeWidth={2.6}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {isMenuOpen && (
                  <div
                    id={menuId}
                    data-menu-for={id}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        // 시트(dialog)가 함께 닫히지 않도록 메뉴만 닫는다.
                        event.preventDefault();
                        event.stopPropagation();
                        closeMenu(id);
                      }
                    }}
                    className="mt-2 flex flex-col gap-0.5 rounded-[18px] bg-surface p-1.5 shadow-clay-sm"
                  >
                    <button
                      type="button"
                      onClick={() => startEditing(conversation)}
                      className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium transition-[color,background-color] hover:bg-background"
                    >
                      <Pencil
                        className="size-4"
                        strokeWidth={2.4}
                        aria-hidden="true"
                      />
                      제목 수정
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        onRequestDelete(id);
                      }}
                      className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-coral-deep transition-[color,background-color] hover:bg-background"
                    >
                      <Trash2
                        className="size-4"
                        strokeWidth={2.4}
                        aria-hidden="true"
                      />
                      삭제
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <p className="text-center text-[12.5px] text-muted">
        대화 내역은 현재 브라우저에 저장돼요.
      </p>
    </div>
  );
}
