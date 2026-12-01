import {
  expect,
  openApp,
  sendMessage,
  setMockMode,
  test,
  waitForReady,
} from "./support/chat-mock";

test.describe("채팅 핵심 기능", () => {
  test("메시지 전송 → 단계적 스트리밍 표시 → 마크다운 렌더링", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    await setMockMode(page, "slow");
    await sendMessage(page, "첫 질문입니다");

    // 전송 직후: Welcome 숨김, 입력창 비움, 응답 중지 버튼
    await expect(
      page.getByRole("list", { name: "이렇게 시작해 보세요", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("textbox", { name: "메시지 입력", exact: true }),
    ).toHaveValue("");
    await expect(
      page.getByRole("button", { name: "응답 중지", exact: true }),
    ).toBeVisible();

    // 단계적 표시: 일부만 표시된 상태를 거쳐 전체가 표시된다.
    const answer = page
      .getByRole("article", { name: "toki. 응답", exact: true })
      .last();
    await expect(answer).toContainText("느린 응답 조각 3.");
    await expect(answer).not.toContainText("느린 응답 조각 40.");
    await expect(answer).toContainText("느린 응답 조각 40.", {
      timeout: 15_000,
    });
    await waitForReady(page);
    await expect(
      page.getByRole("status").filter({ hasText: "답변이 완료되었어요." }),
    ).toBeAttached();

    // 마크다운 (한글과 붙은 강조 포함)
    await setMockMode(page, "normal");
    await sendMessage(page, "마크다운 확인");
    await waitForReady(page);
    const md = page
      .getByRole("article", { name: "toki. 응답", exact: true })
      .last();
    await expect(md.locator("strong")).toHaveText(["toki.", '"따옴표 강조"']);
    await expect(md.locator("em")).toHaveText("기울임.");
    await expect(md).not.toContainText("**");
    await expect(md.locator("pre")).toBeVisible();
    await expect(md.getByText("ts", { exact: true })).toBeVisible();
    await expect(md.locator("table th")).toHaveCount(6);
  });

  test("응답 중지 시 생성된 내용 유지, 이후 재전송", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    await setMockMode(page, "slow");
    await sendMessage(page, "중지 테스트");
    const answer = page
      .getByRole("article", { name: "toki. 응답", exact: true })
      .last();
    await expect(answer).toContainText("느린 응답 조각 2.");
    await page.getByRole("button", { name: "응답 중지", exact: true }).click();

    await expect(answer).toContainText("응답을 중지했어요.");
    await expect(answer).not.toContainText("느린 응답 조각 40.");
    await expect(
      page.getByRole("button", { name: "응답 다시 생성", exact: true }),
    ).toBeVisible();

    await setMockMode(page, "normal");
    await sendMessage(page, "중지 후 재전송");
    await waitForReady(page);
    await expect(
      page.getByRole("article", { name: "toki. 응답", exact: true }),
    ).toHaveCount(2);
  });

  test("마지막 응답 재생성", async ({ chatPage: page }) => {
    await openApp(page);
    await sendMessage(page, "첫 번째");
    await waitForReady(page);
    await sendMessage(page, "두 번째");
    await waitForReady(page);

    // 재생성 버튼은 마지막 응답에만 있다.
    await expect(
      page.getByRole("button", { name: "응답 다시 생성", exact: true }),
    ).toHaveCount(1);
    await page
      .getByRole("button", { name: "응답 다시 생성", exact: true })
      .click();
    await waitForReady(page);
    await expect(
      page.getByRole("article", { name: "toki. 응답", exact: true }),
    ).toHaveCount(2);
    const requests = await page.evaluate(() => window.__mock.requests.length);
    expect(requests).toBe(3);
  });

  test("API 오류·네트워크 오류 안내와 다시 시도", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    for (const [mode, text] of [
      ["http400", "메시지는 4,000자 이내로 입력해 주세요."],
      ["network", "네트워크 연결을 확인하고 다시 시도해 주세요."],
    ] as const) {
      await setMockMode(page, mode);
      await sendMessage(page, `오류 테스트 ${mode}`);
      await expect(page.getByText(text)).toBeVisible();
      await expect(
        page.getByRole("status").filter({ hasText: "오류가 발생했어요." }),
      ).toBeAttached();
      await setMockMode(page, "normal");
      await page
        .getByRole("button", { name: "다시 시도", exact: true })
        .click();
      await waitForReady(page);
      await expect(
        page.getByRole("button", { name: "다시 시도", exact: true }),
      ).toHaveCount(0);
    }
  });

  test("스트림 오류 후 부분 응답은 복원 후에도 불완전한 응답으로 안내", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    await setMockMode(page, "streamError");
    await sendMessage(page, "스트림 오류 질문");
    await expect(
      page.getByText(
        "무료 사용량을 모두 사용했어요. 잠시 후 다시 시도해 주세요.",
      ),
    ).toBeVisible();
    const partial = page
      .getByRole("article", { name: "toki. 응답", exact: true })
      .last();
    await expect(partial).toContainText("부분 응답입니다.");
    // 오류 박스가 있는 동안에는 중복 안내하지 않는다.
    await expect(partial).not.toContainText("오류로 응답이 완료되지 않았어요.");

    await page.reload();
    const restored = page
      .getByRole("article", { name: "toki. 응답", exact: true })
      .last();
    await expect(restored).toContainText("부분 응답입니다.");
    await expect(restored).toContainText("오류로 응답이 완료되지 않았어요.");
  });

  test("최대 출력 토큰 도달 시 답변 잘림 안내 (새로고침 후 유지)", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    await setMockMode(page, "truncated");
    await sendMessage(page, "아주 긴 답변 요청");
    await waitForReady(page);
    const notice =
      "답변이 최대 길이에 도달해 중간에 끝났어요. 이어서 질문해 주세요.";
    await expect(page.getByText(notice)).toBeVisible();
    await page.reload();
    await expect(page.getByText(notice)).toBeVisible();
  });

  test("응답·코드 복사", async ({ chatPage: page, browserName, context }) => {
    test.skip(
      browserName !== "chromium",
      "클립보드 권한 부여는 Chromium에서만 지원 (WebKit은 수동 검증)",
    );
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openApp(page);
    await sendMessage(page, "복사 테스트");
    await waitForReady(page);
    const answer = page
      .getByRole("article", { name: "toki. 응답", exact: true })
      .last();

    await answer
      .getByRole("button", { name: "응답 복사", exact: true })
      .click();
    await expect(
      answer.getByRole("button", { name: "응답 복사", exact: true }),
    ).toContainText("복사됨");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
      "**toki.**입니다",
    );

    await answer
      .getByRole("button", { name: "코드 복사", exact: true })
      .click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
      /^const greeting/,
    );
  });

  test("입력 글자 수(4,000자)와 대화 메시지 수(40개) 제한", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    const input = page.getByRole("textbox", {
      name: "메시지 입력",
      exact: true,
    });
    await input.fill("가".repeat(4100));
    await expect(input).toHaveValue("가".repeat(4000));

    // 메시지 40개인 대화를 저장해 두고 새로고침해 제한 상태를 확인한다.
    await page.evaluate(() => {
      const messages = Array.from({ length: 40 }, (_, i) => ({
        id: `m${i}`,
        role: i % 2 === 0 ? "user" : "assistant",
        parts: [{ type: "text", text: `메시지 ${i + 1}` }],
      }));
      localStorage.setItem(
        "toki:conversations",
        JSON.stringify({
          version: 1,
          activeConversationId: "limit",
          conversations: [
            {
              id: "limit",
              title: "제한 대화",
              titleEdited: false,
              messages,
              stoppedMessageIds: [],
              createdAt: 1,
              updatedAt: 1,
            },
          ],
        }),
      );
    });
    await page.reload();
    await expect(
      page.getByText("대화가 최대 길이에 도달했어요. 새 채팅을 시작해 주세요."),
    ).toBeVisible();
    await input.fill("41번째 메시지");
    await expect(
      page.getByRole("button", { name: "메시지 보내기", exact: true }),
    ).toBeDisabled();
  });

  test("자동 스크롤: 하단 유지, 이전 메시지를 보는 중에는 강제 이동 없음", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    for (const text of ["스크롤 1", "스크롤 2", "스크롤 3"]) {
      await sendMessage(page, text);
      await waitForReady(page);
    }
    const scroller = page.locator("main .overflow-y-auto").first();
    const distanceFromBottom = () =>
      scroller.evaluate(
        (el) => el.scrollHeight - el.scrollTop - el.clientHeight,
      );
    expect(await distanceFromBottom()).toBeLessThan(2);

    // 새 메시지를 보내면 하단으로 이동하고, 스트리밍 중에도 하단을 따라간다.
    await setMockMode(page, "slow");
    await sendMessage(page, "스크롤 중 응답");
    const answer = page
      .getByRole("article", { name: "toki. 응답", exact: true })
      .last();
    await expect(answer).toContainText("느린 응답 조각 3.");
    expect(await distanceFromBottom()).toBeLessThan(2);

    // 응답 생성 중 사용자가 위로 스크롤하면 강제로 하단으로 이동하지 않는다.
    await scroller.evaluate((el) => {
      el.scrollTop = 0;
      el.dispatchEvent(new Event("scroll"));
    });
    await expect(answer).toContainText("느린 응답 조각 10.");
    expect(await scroller.evaluate((el) => el.scrollTop)).toBe(0);
  });
  test("서버 요청 제한(429) 안내와 다시 시도", async ({ chatPage: page }) => {
    await openApp(page);
    await setMockMode(page, "rateLimited");
    await sendMessage(page, "요청 제한 확인");
    await expect(
      page.getByText("요청이 너무 많아요. 잠시 후 다시 시도해 주세요."),
    ).toBeVisible();
    await setMockMode(page, "normal");
    await page.getByRole("button", { name: "다시 시도", exact: true }).click();
    await waitForReady(page);
    await expect(
      page.getByRole("article", { name: "toki. 응답", exact: true }),
    ).toHaveCount(1);
  });

  test("4,000자를 넘는 AI 답변이 있는 대화에서 후속 메시지 전송", async ({
    chatPage: page,
  }) => {
    await openApp(page);
    await page.evaluate(() => {
      localStorage.setItem(
        "toki:conversations",
        JSON.stringify({
          version: 1,
          activeConversationId: "long",
          conversations: [
            {
              id: "long",
              title: "긴 답변 대화",
              titleEdited: false,
              messages: [
                {
                  id: "u1",
                  role: "user",
                  parts: [{ type: "text", text: "길게 설명해 줘" }],
                },
                {
                  id: "a1",
                  role: "assistant",
                  parts: [
                    { type: "step-start" },
                    { type: "text", text: "긴 답변 ".repeat(1000) },
                  ],
                },
              ],
              stoppedMessageIds: [],
              createdAt: 1,
              updatedAt: 1,
            },
          ],
        }),
      );
    });
    await page.reload();
    await sendMessage(page, "이어서 질문");
    await waitForReady(page);
    await expect(
      page.getByRole("article", { name: "toki. 응답", exact: true }),
    ).toHaveCount(2);
    const lastRequest = await page.evaluate(
      () =>
        window.__mock.requests.at(-1) as {
          messages: { role: string; parts: { text?: string }[] }[];
        },
    );
    expect(
      lastRequest.messages[1].parts.map((p) => p.text ?? "").join("").length,
    ).toBeGreaterThan(4000);
  });

  test("개인정보 안내: 메시지 전송 전 입력창 아래와 사이드바에 표시", async ({
    chatPage: page,
    isMobile,
  }) => {
    await openApp(page);
    const notice = page.getByText(
      "메시지는 Google Gemini API로 전송되며, 서비스 개선에 사용될 수 있어요. 개인정보 및 민감정보는 입력하지 마세요.",
      { exact: false },
    );
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("AI 답변은 정확하지 않을 수 있어요.");
    // 첫 화면에서 스크롤 없이 보인다.
    const box = await notice.boundingBox();
    const viewport = page.viewportSize()!;
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);

    if (isMobile) {
      await page
        .getByRole("button", { name: "사이드바 열기", exact: true })
        .click();
    }
    await expect(
      page
        .locator("aside:visible, dialog[open][aria-label='사이드바']")
        .getByText("대화 내역은 현재 브라우저에 저장돼요."),
    ).toBeVisible();
  });
});
