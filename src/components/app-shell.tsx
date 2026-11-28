"use client";

import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Menu, PanelLeft, X } from "lucide-react";
import { useConversations } from "@/components/conversation-provider";
import { Logo } from "@/components/logo";
import { Sidebar } from "@/components/sidebar";

// Tailwind lg 브레이크포인트(64rem = 1024px)와 동일한 기준
const DESKTOP_QUERY = "(min-width: 64rem)";

// 사이드바 열림 상태와 Drawer 동작이 필요하므로 Client Component로 둔다.
// 페이지 콘텐츠(children)는 Server Component로 유지된다.
export function AppShell({ children }: { children: ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const {
    conversations,
    currentConversationId,
    isLoaded,
    sessionKey,
    selectConversation,
    startNewChat,
    renameConversation,
    deleteConversation,
  } = useConversations();
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const pendingDelete = conversations.find((c) => c.id === pendingDeleteId);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const desktopSidebarId = useId();
  const deleteTitleId = useId();

  // dialog를 닫을 때 연 요소로 초점을 되돌린다.
  // - Chrome은 기본으로 복귀하지만 WebKit/Safari는 복귀하지 않는다.
  // - Safari는 클릭·터치 시 버튼에 초점을 주지 않으므로 activeElement 대신 연 요소를 직접 기억한다.
  // Drawer 위에서 삭제 확인 dialog가 열릴 수 있으므로 dialog별로 따로 기억한다.
  const drawerReturnFocusRef = useRef<HTMLElement | null>(null);
  const deleteReturnFocusRef = useRef<HTMLElement | null>(null);
  const restoreFocus = (
    ref: RefObject<HTMLElement | null>,
    dialog: HTMLDialogElement,
  ) => {
    const target = ref.current;
    ref.current = null;
    const active = document.activeElement;
    // 초점이 없거나 닫힌 dialog 안에 남아 있을 때만 복귀한다.
    // (연 요소가 사라졌거나 이미 다른 곳으로 초점이 이동했으면 복귀하지 않는다)
    const focusIsLost =
      active === null || active === document.body || dialog.contains(active);
    if (target?.isConnected && focusIsLost) target.focus();
  };

  const openDrawer = (event: MouseEvent<HTMLButtonElement>) => {
    drawerReturnFocusRef.current = event.currentTarget;
    drawerRef.current?.showModal();
  };
  const closeDrawer = () => drawerRef.current?.close();

  // Drawer가 열린 상태로 데스크톱 너비가 되면 Drawer를 닫는다.
  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches) drawerRef.current?.close();
    };
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  const handleSelectConversation = (id: string) => {
    selectConversation(id);
    closeDrawer();
  };

  // 새 채팅: 기존 대화는 유지하고(진행 중인 요청은 채팅 화면이 정리되며 중단) Welcome 화면을 표시한다.
  const handleNewChat = () => {
    startNewChat();
    closeDrawer();
  };

  // 삭제 확인 대화상자 (모달 dialog: 초점 가두기·Esc 닫기는 브라우저 기본 동작)
  const handleRequestDelete = (id: string) => {
    setPendingDeleteId(id);
    // 메뉴의 "삭제" 버튼은 메뉴가 닫히며 사라지므로, 화면에 보이는 해당 대화의 더보기 버튼으로 복귀한다.
    deleteReturnFocusRef.current =
      [
        ...document.querySelectorAll<HTMLElement>(
          `[data-menu-trigger="${id}"]`,
        ),
      ].find((el) => el.checkVisibility()) ?? null;
    deleteDialogRef.current?.showModal();
  };

  const handleConfirmDelete = () => {
    if (pendingDeleteId) deleteConversation(pendingDeleteId);
    deleteDialogRef.current?.close();
    closeDrawer();
    // 삭제한 항목의 버튼이 사라지므로 초점을 메시지 입력창으로 옮긴다.
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>("#main-content textarea")?.focus(),
    );
  };

  const sidebarProps = {
    conversations,
    isLoaded,
    selectedConversationId: currentConversationId,
    onSelectConversation: handleSelectConversation,
    onNewChat: handleNewChat,
    onRenameConversation: renameConversation,
    onRequestDelete: handleRequestDelete,
  };

  return (
    <div className="flex h-dvh overflow-hidden">
      <a
        href="#main-content"
        className="sr-only rounded-control bg-primary px-4 py-2 font-medium text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        본문으로 건너뛰기
      </a>

      {/* 데스크톱 사이드바 (1024px 이상) */}
      <aside
        id={desktopSidebarId}
        aria-label="사이드바"
        className={`w-sidebar shrink-0 ${isSidebarOpen ? "hidden lg:block" : "hidden"}`}
      >
        <Sidebar {...sidebarProps} />
      </aside>

      {/* 모바일·태블릿 Drawer (1024px 미만) */}
      {/* showModal()로 열어 초점 가두기, Esc 닫기, 배경 비활성화를 브라우저 기본 동작으로 처리한다. */}
      <dialog
        ref={drawerRef}
        onClose={(event) =>
          restoreFocus(drawerReturnFocusRef, event.currentTarget)
        }
        aria-label="사이드바"
        onClick={(event) => {
          // Drawer 바깥(::backdrop) 클릭 시 닫기
          if (event.target === event.currentTarget) closeDrawer();
        }}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-sidebar max-w-[calc(100vw-3rem)] -translate-x-full overflow-hidden rounded-r-panel border-0 p-0 text-foreground shadow-panel transition-[translate,display,overlay] transition-discrete duration-200 ease-out backdrop:bg-foreground/40 open:translate-x-0 motion-reduce:transition-none lg:hidden starting:open:-translate-x-full"
      >
        <Sidebar
          {...sidebarProps}
          headerAction={
            <button
              type="button"
              className="button-icon"
              aria-label="사이드바 닫기"
              onClick={closeDrawer}
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          }
        />
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-header shrink-0 items-center gap-1 px-2">
          <button
            type="button"
            className="button-icon lg:hidden"
            aria-label="사이드바 열기"
            aria-haspopup="dialog"
            onClick={openDrawer}
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="button-icon hidden lg:inline-flex"
            aria-label="사이드바"
            aria-expanded={isSidebarOpen}
            aria-controls={desktopSidebarId}
            onClick={() => setIsSidebarOpen((open) => !open)}
          >
            <PanelLeft className="size-5" aria-hidden="true" />
          </button>
          {/* 사이드바의 브랜드 영역이 보이지 않을 때만 Header에 서비스명 표시 */}
          <div className={`pl-1 ${isSidebarOpen ? "lg:hidden" : ""}`}>
            <Logo />
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="min-h-0 flex-1 overflow-y-auto outline-none"
        >
          <Fragment key={sessionKey}>{children}</Fragment>
        </main>
      </div>

      <dialog
        ref={deleteDialogRef}
        aria-labelledby={deleteTitleId}
        onClose={(event) => {
          setPendingDeleteId(null);
          restoreFocus(deleteReturnFocusRef, event.currentTarget);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-panel border-0 bg-background p-6 text-foreground shadow-panel backdrop:bg-foreground/40"
      >
        <h2 id={deleteTitleId} className="text-lg font-bold">
          대화를 삭제할까요?
        </h2>
        <p className="mt-2 text-sm break-keep text-muted">
          <span className="font-semibold wrap-anywhere text-foreground">
            {pendingDelete?.title}
          </span>{" "}
          대화가 삭제되며 복구할 수 없어요.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => deleteDialogRef.current?.close()}
            className="inline-flex h-10 cursor-pointer items-center rounded-control px-4 font-medium transition-[color,background-color] hover:bg-sidebar-hover active:bg-sidebar-active"
          >
            취소
          </button>
          <button
            type="button"
            onClick={handleConfirmDelete}
            className="button-primary"
          >
            삭제
          </button>
        </div>
      </dialog>
    </div>
  );
}
