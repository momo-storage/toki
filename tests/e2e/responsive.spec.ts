import {
  expect,
  openApp,
  sendMessage,
  test,
  waitForReady,
} from "./support/chat-mock";

const VIEWPORTS = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 800 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 360, height: 800 },
];

const LONG_TEXT = `${"공백없는아주긴메시지".repeat(20)} https://example.com/${"a".repeat(150)}`;

test.describe("반응형 레이아웃", () => {
  // 데스크톱 프로젝트에서 뷰포트를 바꿔 가며 검증한다. (모바일 프로젝트는 다른 테스트에서 터치 환경을 검증)
  test.skip(({ isMobile }) => isMobile, "데스크톱 프로젝트에서 뷰포트별 검증");

  for (const viewport of VIEWPORTS) {
    test(`${viewport.width}×${viewport.height}`, async ({ chatPage: page }) => {
      await page.setViewportSize(viewport);
      await openApp(page);
      await sendMessage(page, LONG_TEXT);
      await waitForReady(page);

      const isDesktop = viewport.width >= 1024;
      await expect(page.locator("aside")).toBeVisible({ visible: isDesktop });
      await expect(
        page.getByRole("button", { name: "사이드바 열기", exact: true }),
      ).toBeVisible({ visible: !isDesktop });

      const layout = await page.evaluate(() => {
        const main = document.querySelector("main")!.getBoundingClientRect();
        const bubble = document
          .querySelector('main article[aria-label="내 메시지"] p')!
          .getBoundingClientRect();
        const pre = document.querySelector("main pre")!;
        const table = document.querySelector("main table")!.parentElement!;
        const form = document
          .querySelector("main form")!
          .getBoundingClientRect();
        return {
          pageHorizontalScroll:
            document.documentElement.scrollWidth > window.innerWidth,
          pageVerticalScroll:
            document.documentElement.scrollHeight > window.innerHeight,
          bubbleInside: bubble.right <= main.right && bubble.left >= main.left,
          preInside: pre.getBoundingClientRect().right <= main.right,
          preScrollsInternally: pre.scrollWidth > pre.clientWidth,
          tableInside: table.getBoundingClientRect().right <= main.right,
          inputInView: form.bottom <= window.innerHeight && form.top >= 0,
        };
      });
      expect(layout).toEqual({
        pageHorizontalScroll: false,
        pageVerticalScroll: false,
        bubbleInside: true,
        preInside: true,
        preScrollsInternally: true,
        tableInside: true,
        inputInView: true,
      });

      // 긴 대화 제목은 말줄임 처리된다.
      if (!isDesktop) {
        await page
          .getByRole("button", { name: "사이드바 열기", exact: true })
          .click();
      }
      const title = page
        .locator("aside:visible, dialog[open][aria-label='사이드바']")
        .locator("button[data-conversation-id] span")
        .first();
      await expect(title).toHaveCSS("text-overflow", "ellipsis");
      expect(
        await title.evaluate((el) => el.scrollWidth > el.clientWidth),
      ).toBe(true);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        ),
      ).toBe(false);
    });
  }
});
