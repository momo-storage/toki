import {
  CONVERSATION_DATE,
  conversationButton,
  conversationSheet,
  expect,
  openApp,
  openConversationList,
  sendMessage,
  setMockMode,
  test,
  waitForReady,
} from "./support/chat-mock";

test.describe("대화 내역 저장·관리", () => {
  test("저장 → 새로고침 복원 → 이어서 전송 시 문맥 유지", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    await sendMessage(page, "첫 번째 대화의 질문");
    await waitForReady(page);

    await page.reload();
    await expect(
      page.getByRole("article", { name: "내 메시지", exact: true }),
    ).toHaveText("첫 번째 대화의 질문");
    await openConversationList(page);
    await expect(
      conversationButton(conversationSheet(page), "첫 번째 대화의 질문"),
    ).toHaveAttribute("aria-current", "true");
    await page
      .getByRole("button", { name: "대화 목록 닫기", exact: true })
      .click();
    await expect(conversationSheet(page)).toHaveCount(0);

    await sendMessage(page, "이어서 질문");
    await waitForReady(page);
    const lastRequest = await page.evaluate(
      () => window.__mock.requests.at(-1) as { messages: { role: string }[] },
    );
    expect(lastRequest.messages.map((m) => m.role)).toEqual([
      "user",
      "assistant",
      "user",
    ]);
  });

  test("새 채팅, 대화 전환 시 메시지 혼입 없음", async ({ chatPage: page }) => {
    await openApp(page);
    await sendMessage(page, "대화 A");
    await waitForReady(page);

    // 대화 목록 시트의 "새 대화 시작하기" (헤더의 "새 채팅"은 아래 다른 테스트에서 검증)
    await openConversationList(page);
    await conversationSheet(page)
      .getByRole("button", { name: "새 대화 시작하기", exact: true })
      .click();
    await expect(conversationSheet(page)).toHaveCount(0);
    await expect(
      page.getByRole("heading", {
        name: "오늘 기분은 어때?",
        exact: true,
      }),
    ).toBeVisible();
    await sendMessage(page, "대화 B");
    await waitForReady(page);

    await openConversationList(page);
    const sidebar = conversationSheet(page);
    // 최근 수정 순: B가 위 (카드 텍스트는 제목 + 수정일)
    await expect(sidebar.locator("button[data-conversation-id]")).toHaveText([
      new RegExp(`^대화 B${CONVERSATION_DATE}$`),
      new RegExp(`^대화 A${CONVERSATION_DATE}$`),
    ]);
    await conversationButton(sidebar, "대화 A").click();
    await expect(
      page.getByRole("article", { name: "내 메시지", exact: true }),
    ).toHaveText("대화 A");
    // 대화를 선택하면 시트가 닫힌다.
    await expect(
      page.locator("dialog[aria-label='대화 목록']"),
    ).not.toBeVisible();
  });

  test("제목 수정: Enter 저장, Escape 취소, 공백 무시", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    await sendMessage(page, "원래 제목");
    await waitForReady(page);
    await openConversationList(page);
    const sidebar = conversationSheet(page);
    const more = sidebar.getByRole("button", {
      name: '"원래 제목" 대화 더보기',
    });

    await more.click();
    await sidebar
      .getByRole("button", { name: "제목 수정", exact: true })
      .click();
    const titleInput = sidebar.getByRole("textbox", {
      name: "대화 제목",
      exact: true,
    });
    await titleInput.fill("   ");
    await titleInput.press("Enter");
    await expect(conversationButton(sidebar, "원래 제목")).toBeVisible();

    await more.click();
    await sidebar
      .getByRole("button", { name: "제목 수정", exact: true })
      .click();
    await titleInput.fill("취소될 제목");
    await titleInput.press("Escape");
    await expect(conversationButton(sidebar, "원래 제목")).toBeVisible();

    await more.click();
    await sidebar
      .getByRole("button", { name: "제목 수정", exact: true })
      .click();
    await titleInput.fill("수정한 제목");
    await titleInput.press("Enter");
    await expect(conversationButton(sidebar, "수정한 제목")).toBeVisible();

    await page.reload();
    await openConversationList(page);
    await expect(
      conversationButton(conversationSheet(page), "수정한 제목"),
    ).toBeVisible();
  });

  test("삭제 확인 dialog: 취소 유지, 현재 대화 삭제 시 Welcome·빈 상태", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    await sendMessage(page, "삭제할 대화");
    await waitForReady(page);
    await openConversationList(page);
    const sidebar = conversationSheet(page);

    await sidebar
      .getByRole("button", { name: '"삭제할 대화" 대화 더보기', exact: true })
      .click();
    await sidebar.getByRole("button", { name: "삭제", exact: true }).click();
    const dialog = page.getByRole("dialog", {
      name: "정말 지울까?",
      exact: true,
    });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "취소", exact: true }),
    ).toBeFocused();
    await dialog.getByRole("button", { name: "취소", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(conversationButton(sidebar, "삭제할 대화")).toBeVisible();

    await sidebar
      .getByRole("button", { name: '"삭제할 대화" 대화 더보기', exact: true })
      .click();
    await sidebar.getByRole("button", { name: "삭제", exact: true }).click();
    await dialog.getByRole("button", { name: "삭제", exact: true }).click();
    await expect(
      page.getByRole("heading", {
        name: "오늘 기분은 어때?",
        exact: true,
      }),
    ).toBeVisible();
    await openConversationList(page);
    await expect(
      conversationSheet(page).getByText("아직 대화가 없어요."),
    ).toBeVisible();
  });

  test("응답 생성 중 대화 전환 → 요청 중단, 부분 응답은 중지된 응답으로 저장", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    await sendMessage(page, "다른 대화");
    await waitForReady(page);
    // 헤더의 "새 채팅"
    await page
      .getByRole("banner")
      .getByRole("button", { name: "새 채팅", exact: true })
      .click();

    await setMockMode(page, "slow");
    await sendMessage(page, "생성 중 전환");
    await expect(
      page.getByRole("article", { name: "toki. 응답", exact: true }).last(),
    ).toContainText("느린 응답 조각 2.");
    await openConversationList(page);
    await conversationButton(conversationSheet(page), "다른 대화").click();
    await expect(
      page.getByRole("article", { name: "내 메시지", exact: true }),
    ).toHaveText("다른 대화");
    expect(await page.evaluate(() => window.__mock.aborted)).toBeGreaterThan(0);

    await openConversationList(page);
    await conversationButton(conversationSheet(page), "생성 중 전환").click();
    const answer = page
      .getByRole("article", { name: "toki. 응답", exact: true })
      .last();
    await expect(answer).toContainText("느린 응답 조각 2.");
    await expect(answer).toContainText("응답을 중지했어요.");
  });

  test("LocalStorage 손상·저장 실패 시 안내하고 채팅은 계속 동작", async ({
    chatPage: page,
  }) => {
    // 앱의 첫 불러오기·저장이 끝난 뒤 손상 데이터를 넣고 새로고침한다. (앱 저장과의 경쟁 방지)
    await openApp(page);
    await page.evaluate(() =>
      localStorage.setItem("toki:conversations", "{broken json"),
    );
    await page.reload();
    await expect(
      page.getByText("저장된 대화를 불러오지 못해 대화 내역을 초기화했어요."),
    ).toBeVisible();
    // 손상 데이터는 백업하지 않는다. (삭제한 대화 내용이 남지 않도록)
    expect(
      await page.evaluate(() =>
        localStorage.getItem("toki:conversations:corrupted"),
      ),
    ).toBeNull();

    // 저장 실패(용량 초과) 시뮬레이션
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === "toki:conversations") {
          throw new DOMException("Quota exceeded", "QuotaExceededError");
        }
        return original.call(this, key, value);
      };
    });
    await sendMessage(page, "저장 실패 중 질문");
    await waitForReady(page);
    await expect(
      page.getByText(
        "저장 공간이 부족해 대화를 저장하지 못했어요. 오래된 대화를 삭제해 주세요.",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("article", { name: "toki. 응답", exact: true }),
    ).toHaveCount(1);
  });
  test("이전 버전의 손상 데이터 백업 키는 불러올 때 삭제", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    await page.evaluate(() => {
      localStorage.setItem(
        "toki:conversations:corrupted",
        '{"conversations":[{"title":"삭제했던 대화"}]}',
      );
    });
    await page.reload();
    await expect(
      page.getByRole("textbox", { name: "메시지 입력", exact: true }),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() =>
          localStorage.getItem("toki:conversations:corrupted"),
        ),
      )
      .toBeNull();
  });
});
