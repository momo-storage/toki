"use client";

import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Menu, PanelLeft, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { Sidebar } from "@/components/sidebar";
import { MOCK_CHATS } from "@/lib/mock-chats";

// Tailwind lg 브레이크포인트(64rem = 1024px)와 동일한 기준
const DESKTOP_QUERY = "(min-width: 64rem)";

// 사이드바 열림 상태와 Drawer 동작이 필요하므로 Client Component로 둔다.
// 페이지 콘텐츠(children)는 Server Component로 유지된다.
export function AppShell({ children }: { children: ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  // 새 채팅 시 값을 바꿔 메인 콘텐츠(채팅 화면)를 다시 마운트하고 메시지·입력값을 초기화한다.
  const [chatSessionKey, setChatSessionKey] = useState(0);
  // 채팅 선택 상태는 Mock 확인용이며, 대화 내역 기능 구현 시 교체한다.
  const [selectedChatId, setSelectedChatId] = useState<string | null>(
    MOCK_CHATS[0].id,
  );
  const drawerRef = useRef<HTMLDialogElement>(null);
  const desktopSidebarId = useId();

  const openDrawer = () => drawerRef.current?.showModal();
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

  const handleSelectChat = (id: string) => {
    setSelectedChatId(id);
    closeDrawer();
  };

  const handleNewChat = () => {
    setSelectedChatId(null);
    setChatSessionKey((key) => key + 1);
    closeDrawer();
  };

  const sidebarProps = {
    chats: MOCK_CHATS,
    selectedChatId,
    onSelectChat: handleSelectChat,
    onNewChat: handleNewChat,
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
          <Fragment key={chatSessionKey}>{children}</Fragment>
        </main>
      </div>
    </div>
  );
}
