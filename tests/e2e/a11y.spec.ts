import {
  conversationButton,
  conversationSheet,
  expect,
  openApp,
  sendMessage,
  setMockMode,
  test,
  waitForReady,
} from "./support/chat-mock";

// 기본 웹 접근성 (CLAUDE.md 기준). 명도 대비·스크린 리더 검증은 범위에서 제외한다.
test.describe("기본 웹 접근성", () => {
  test("시맨틱 구조와 접근 가능한 이름", async ({ chatPage: page }) => {
    await openApp(page);
    await sendMessage(page, "접근성 확인");
    await waitForReady(page);

    await expect(page.locator("html")).toHaveAttribute("lang", "ko");
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("banner")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(
      page.getByRole("textbox", { name: "메시지 입력", exact: true }),
    ).toBeVisible();

    // 화면에 보이는 모든 버튼·링크에 접근 가능한 이름이 있다.
    const unnamed = await page.evaluate(
      () =>
        [...document.querySelectorAll<HTMLElement>("button, a[href]")]
          .filter((el) => el.checkVisibility())
          .filter(
            (el) => !(el.getAttribute("aria-label") || el.textContent?.trim()),
          ).length,
    );
    expect(unnamed).toBe(0);
  });

  test("상태 안내: 생성·완료·중지·오류, 메시지 목록은 live region이 아님", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    const status = page.locator("main p[role='status']").last();

    await setMockMode(page, "slow");
    await sendMessage(page, "상태 안내");
    await expect(status).toHaveText("답변을 생성하고 있어요.");
    await page.getByRole("button", { name: "응답 중지", exact: true }).click();
    await expect(status).toHaveText("응답을 중지했어요.");

    await setMockMode(page, "normal");
    await sendMessage(page, "완료 안내");
    await waitForReady(page);
    await expect(status).toHaveText("답변이 완료되었어요.");

    await setMockMode(page, "http400");
    await sendMessage(page, "오류 안내");
    await expect(status).toHaveText("오류가 발생했어요. 다시 시도해 주세요.");

    // 스트리밍 텍스트가 반복 낭독되지 않도록 메시지 영역에는 live region을 두지 않는다.
    const liveInMessages = await page
      .locator("main article [aria-live], main article [role='status']")
      .evaluateAll((els) => els.filter((el) => !el.closest("button")).length);
    expect(liveInMessages).toBe(0);
  });

  test("키보드: 건너뛰기 링크, 더보기 메뉴, Escape 초점 복귀, 삭제 dialog", async ({
    chatPage: page,
    browserName,
    isMobile,
  }) => {
    test.skip(isMobile, "데스크톱 키보드 시나리오");
    test.skip(
      browserName === "webkit",
      "WebKit은 기본 설정에서 Tab으로 버튼에 이동하지 않음 (Safari 설정 의존, 수동 검증)",
    );
    await openApp(page);
    // 페이지를 연 직후 첫 Tab은 건너뛰기 링크로 이동하고, Enter로 본문(main)으로 이동한다.
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "본문으로 건너뛰기", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();

    await sendMessage(page, "키보드 대화");
    await waitForReady(page);

    // 대화 목록 시트를 키보드(Enter)로 연다. 열리면 초점이 시트 안으로 이동한다.
    const openButton = page.getByRole("button", {
      name: "대화 목록 열기",
      exact: true,
    });
    await openButton.focus();
    await page.keyboard.press("Enter");
    const sheet = conversationSheet(page);
    await expect(sheet).toBeVisible();
    await expect(
      sheet.getByRole("button", { name: "대화 목록 닫기", exact: true }),
    ).toBeFocused();
    await conversationButton(sheet, "키보드 대화").focus();
    await page.keyboard.press("Tab");
    const more = sheet.getByRole("button", {
      name: '"키보드 대화" 대화 더보기',
    });
    await expect(more).toBeFocused();
    await expect(more).toHaveCSS("outline-style", "solid");

    await page.keyboard.press("Enter");
    await expect(more).toHaveAttribute("aria-expanded", "true");
    await expect(
      sheet.getByRole("button", { name: "제목 수정", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(more).toHaveAttribute("aria-expanded", "false");
    await expect(more).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(
      sheet.getByRole("button", { name: "제목 수정", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      sheet.getByRole("button", { name: "삭제", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", {
      name: "정말 지울까?",
      exact: true,
    });
    await expect(
      dialog.getByRole("button", { name: "취소", exact: true }),
    ).toBeFocused();
    // 모달 dialog 뒤의 페이지 콘텐츠로는 초점이 이동하지 않는다.
    // (마지막 버튼 이후에는 브라우저 UI로 이동할 수 있어 페이지 요소 여부만 확인)
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press("Tab");
      const focusOutsideDialog = await page.evaluate(() => {
        const active = document.activeElement;
        return (
          !!active &&
          active !== document.body &&
          !active.closest("dialog[open]:not([aria-label='대화 목록'])")
        );
      });
      expect(focusOutsideDialog).toBe(false);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    // 닫으면 해당 대화의 더보기 버튼으로 초점이 돌아온다.
    await expect(more).toBeFocused();
    // 시트를 Escape로 닫으면 여는 버튼으로 초점이 돌아온다.
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await expect(openButton).toBeFocused();
  });

  // 대화 목록 시트는 모든 화면 크기에서 사용하므로 데스크톱·모바일 모두 검증한다.
  test("대화 목록 시트: 초점 이동, 메뉴 Escape는 시트를 닫지 않음, Escape 후 초점 복귀", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    await sendMessage(page, "드로어 대화");
    await waitForReady(page);

    const openButton = page.getByRole("button", {
      name: "대화 목록 열기",
      exact: true,
    });
    await openButton.click();
    const drawer = page.locator("dialog[aria-label='대화 목록']");
    await expect(drawer).toBeVisible();
    await expect(conversationButton(drawer, "드로어 대화")).toHaveAttribute(
      "aria-current",
      "true",
    );

    await drawer
      .getByRole("button", { name: '"드로어 대화" 대화 더보기', exact: true })
      .click();
    await expect(
      drawer.getByRole("button", { name: "제목 수정", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(drawer).not.toBeVisible();
    await expect(openButton).toBeFocused();
  });
});
