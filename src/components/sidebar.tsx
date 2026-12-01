import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Ellipsis, Pencil, SquarePen, Trash2 } from "lucide-react";
import { Logo } from "@/components/logo";
import type { Conversation } from "@/lib/conversation-storage";

const TITLE_INPUT_MAX_LENGTH = 100;

type SidebarProps = {
  conversations: Conversation[];
  /** 저장된 대화를 불러오기 전에는 목록·빈 상태를 표시하지 않는다. */
  isLoaded: boolean;
  selectedConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, title: string) => void;
  onRequestDelete: (id: string) => void;
  /** 브랜드 영역 오른쪽에 둘 버튼 (모바일 Drawer의 닫기 버튼 등) */
  headerAction?: ReactNode;
};

// 데스크톱 사이드바와 모바일 Drawer에서 같은 내용을 사용한다.
// 두 곳에 동시에 렌더링되므로 id는 useId로 생성해 중복을 피한다.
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
    <div ref={rootRef} className="flex h-full flex-col bg-sidebar">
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
          className="px-3 pb-2 text-xs font-medium text-sidebar-muted"
        >
          최근 대화
        </h2>

        {isLoaded && conversations.length === 0 && (
          <p className="px-3 py-2 text-sm text-sidebar-muted">
            아직 대화가 없어요.
          </p>
        )}

        <ul className="flex flex-col gap-0.5">
          {conversations.map((conversation) => {
            const { id, title } = conversation;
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
                    className="w-full rounded-control bg-surface px-3 py-2 text-sm text-foreground"
                  />
                </li>
              );
            }

            return (
              <li key={id} className="group relative">
                <button
                  type="button"
                  data-conversation-id={id}
                  aria-current={isSelected ? "true" : undefined}
                  title={title}
                  onClick={() => onSelectConversation(id)}
                  className={`relative flex w-full cursor-pointer items-center rounded-control py-2 pr-10 pl-3 text-left text-sm transition-[color,background-color] ${
                    isSelected
                      ? "bg-sidebar-active font-semibold before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-primary"
                      : "hover:bg-sidebar-hover"
                  }`}
                >
                  <span className="truncate">{title}</span>
                </button>
                {/* 마우스 환경에서는 hover·초점 시 표시하고, 터치 환경에서는 항상 표시한다. */}
                <button
                  type="button"
                  data-menu-trigger={id}
                  aria-label={`"${title}" 대화 더보기`}
                  aria-expanded={isMenuOpen}
                  aria-controls={isMenuOpen ? menuId : undefined}
                  onClick={() => setOpenMenuId(isMenuOpen ? null : id)}
                  className={`absolute top-1 right-1 inline-flex size-7 cursor-pointer items-center justify-center rounded-control text-sidebar-muted transition-[color,background-color] hover:bg-sidebar-active hover:text-foreground focus-visible:opacity-100 aria-expanded:opacity-100 ${
                    isSelected
                      ? ""
                      : "pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100"
                  }`}
                >
                  <Ellipsis className="size-4" aria-hidden="true" />
                </button>

                {isMenuOpen && (
                  <div
                    id={menuId}
                    data-menu-for={id}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        // 모바일 Drawer(dialog)가 함께 닫히지 않도록 메뉴만 닫는다.
                        event.preventDefault();
                        event.stopPropagation();
                        closeMenu(id);
                      }
                    }}
                    className="mt-1 mb-2 flex flex-col gap-0.5 rounded-control bg-surface p-1"
                  >
                    <button
                      type="button"
                      onClick={() => startEditing(conversation)}
                      className="flex cursor-pointer items-center gap-2 rounded-control px-3 py-2 text-left text-sm transition-[color,background-color] hover:bg-sidebar-hover"
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                      제목 수정
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        onRequestDelete(id);
                      }}
                      className="flex cursor-pointer items-center gap-2 rounded-control px-3 py-2 text-left text-sm transition-[color,background-color] hover:bg-sidebar-hover"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                      삭제
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <p className="shrink-0 px-5 pb-4 text-xs text-sidebar-muted">
        대화 내역은 현재 브라우저에 저장돼요.
      </p>
    </div>
  );
}
