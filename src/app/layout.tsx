import type { Metadata, Viewport } from "next";
import { Fredoka, Jua } from "next/font/google";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { ConversationProvider } from "@/components/conversation-provider";

// 서체는 모두 SIL OFL 1.1 라이선스이며, next/font가 빌드 시 내려받아 자체 호스팅한다. (외부 요청 없음)
// - Jua: 제목·버튼 (한글 포함, 전체 글리프를 unicode-range로 나눠 필요한 조각만 불러온다)
// - Fredoka: 영문 워드마크
// - Pretendard: 본문 (npm 패키지의 dynamic subset)
const jua = Jua({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jua",
});

const fredoka = Fredoka({
  weight: ["500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-fredoka",
});

export const metadata: Metadata = {
  title: "toki.",
  description: "Good conversations start here.",
};

// 모바일 가상 키보드가 열리면 레이아웃 높이를 줄여 입력 영역이 키보드 위에 유지되도록 한다.
// (Android Chrome 등 지원 브라우저. iOS Safari는 dvh 기반 레이아웃으로 대응)
export const viewport: Viewport = {
  interactiveWidget: "resizes-content",
  themeColor: "#eef0fb",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${jua.variable} ${fredoka.variable}`}>
      <body>
        <ConversationProvider>
          <AppShell>{children}</AppShell>
        </ConversationProvider>
      </body>
    </html>
  );
}
