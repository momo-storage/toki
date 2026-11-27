import type { Metadata, Viewport } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { ConversationProvider } from "@/components/conversation-provider";

export const metadata: Metadata = {
  title: "toki.",
  description: "Good conversations start here.",
};

// 모바일 가상 키보드가 열리면 레이아웃 높이를 줄여 입력 영역이 키보드 위에 유지되도록 한다.
// (Android Chrome 등 지원 브라우저. iOS Safari는 dvh 기반 레이아웃으로 대응)
export const viewport: Viewport = {
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>
        <ConversationProvider>
          <AppShell>{children}</AppShell>
        </ConversationProvider>
      </body>
    </html>
  );
}
