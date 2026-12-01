import {
  expect,
  test as base,
  type Locator,
  type Page,
} from "@playwright/test";

// 테스트 전용 Mock: 브라우저의 fetch("/api/chat")를 가로채 실제 서버와 같은 형식(UI Message Stream)으로 응답한다.
// 실제 Gemini API는 호출하지 않는다.

export type MockMode =
  | "normal"
  | "slow"
  | "delayStart"
  | "streamError"
  | "truncated"
  | "http400"
  | "rateLimited"
  | "network";

declare global {
  interface Window {
    __mock: { mode: MockMode; requests: unknown[]; aborted: number };
  }
}

// page.addInitScript로 페이지 스크립트보다 먼저 실행된다. (외부 변수를 참조하지 않는 독립 함수)
function installChatMock() {
  const realFetch = window.fetch.bind(window);
  window.__mock = { mode: "normal", requests: [], aborted: 0 };
  const encoder = new TextEncoder();
  const sse = (data: unknown) =>
    encoder.encode(
      `data: ${typeof data === "string" ? data : JSON.stringify(data)}\n\n`,
    );
  const sleep = (ms: number, signal?: AbortSignal | null) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, ms);
      signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      });
    });

  const REPLY = [
    "## Mock 응답\n\n안녕하세요, **toki.**입니다! ",
    '**"따옴표 강조"**와 *기울임.*을 확인해요.\n\n',
    "- 목록 항목\n- `인라인 코드`\n\n",
    '```ts\nconst greeting: string = "안녕하세요"; // 코드 블록 안에서만 가로 스크롤이 생기는지 확인하기 위한 아주 긴 주석입니다.\n```\n\n',
    "| 항목 | 값 | 비고 | 단계 | 상태 | 검증 |\n| --- | --- | --- | --- | --- | --- |\n| 모델 | Mock | 테스트 | Phase 7 | 완료 | Playwright |\n",
  ];

  const stream = (
    chunks: string[],
    options: {
      interval: number;
      signal?: AbortSignal | null;
      errorAt?: number;
      finishReason?: string;
    },
  ) =>
    new Response(
      new ReadableStream({
        async start(controller) {
          try {
            controller.enqueue(sse({ type: "start" }));
            controller.enqueue(sse({ type: "start-step" }));
            controller.enqueue(sse({ type: "text-start", id: "0" }));
            for (let i = 0; i < chunks.length; i++) {
              await sleep(options.interval, options.signal);
              if (i === options.errorAt) {
                controller.enqueue(
                  sse({
                    type: "error",
                    errorText:
                      "무료 사용량을 모두 사용했어요. 잠시 후 다시 시도해 주세요.",
                  }),
                );
                controller.close();
                return;
              }
              controller.enqueue(
                sse({ type: "text-delta", id: "0", delta: chunks[i] }),
              );
            }
            const finishReason = options.finishReason ?? "stop";
            controller.enqueue(sse({ type: "text-end", id: "0" }));
            controller.enqueue(sse({ type: "finish-step" }));
            controller.enqueue(
              sse({
                type: "finish",
                finishReason,
                messageMetadata: { finishReason },
              }),
            );
            controller.enqueue(sse("[DONE]"));
            controller.close();
          } catch (error) {
            window.__mock.aborted++;
            controller.error(error);
          }
        },
      }),
      {
        status: 200,
        headers: {
          "content-type": "text/event-stream",
          "x-vercel-ai-ui-message-stream": "v1",
        },
      },
    );

  window.fetch = async (input, init = {}) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (!url.includes("/api/chat")) return realFetch(input, init);
    window.__mock.requests.push(JSON.parse(String(init.body)));
    const { signal } = init;
    switch (window.__mock.mode) {
      case "rateLimited":
        return new Response(
          JSON.stringify({
            error: "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.",
          }),
          {
            status: 429,
            headers: {
              "content-type": "application/json",
              "retry-after": "30",
            },
          },
        );
      case "network":
        throw new TypeError("Failed to fetch");
      case "http400":
        return new Response(
          JSON.stringify({ error: "메시지는 4,000자 이내로 입력해 주세요." }),
          { status: 400, headers: { "content-type": "application/json" } },
        );
      case "delayStart":
        await sleep(5000, signal).catch((error: unknown) => {
          window.__mock.aborted++;
          throw error;
        });
        return stream(REPLY, { interval: 30, signal });
      case "slow":
        return stream(
          Array.from({ length: 40 }, (_, i) => `느린 응답 조각 ${i + 1}. `),
          { interval: 120, signal },
        );
      case "streamError":
        return stream(
          ["오류 전까지 생성된 ", "부분 응답입니다.", "(전송되지 않음)"],
          {
            interval: 80,
            errorAt: 2,
            signal,
          },
        );
      case "truncated":
        return stream(["최대 길이에 도달해 ", "중간에 끝난 답변"], {
          interval: 50,
          finishReason: "length",
          signal,
        });
      default:
        return stream(REPLY, { interval: 30, signal });
    }
  };
}

export const test = base.extend<{ chatPage: Page }>({
  chatPage: async ({ page }, provide) => {
    // 안전장치: Mock을 거치지 않고 네트워크로 나가는 /api/chat 요청은 서버에 도달하지 못하게 막고 기록한다.
    const leakedRequests: string[] = [];
    await page.route("**/api/chat", (route) => {
      leakedRequests.push(route.request().url());
      return route.fulfill({ status: 599, body: "blocked by test" });
    });
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => consoleErrors.push(error.message));

    await page.addInitScript(installChatMock);
    await provide(page);

    expect(leakedRequests, "실제 /api/chat 네트워크 요청이 없어야 함").toEqual(
      [],
    );
    expect(consoleErrors, "브라우저 콘솔 오류가 없어야 함").toEqual([]);
  },
});

export { expect };

export async function setMockMode(page: Page, mode: MockMode) {
  await page.evaluate((m) => {
    window.__mock.mode = m;
  }, mode);
}

/** 페이지를 열고 저장된 대화를 불러올 때까지 기다린다. */
export async function openApp(page: Page) {
  await page.goto("/");
  await expect(
    page.getByRole("textbox", { name: "메시지 입력", exact: true }),
  ).toBeVisible();
  // 불러오기가 끝나면 Welcome 또는 대화 목록이 표시된다.
  await expect(
    page
      .getByRole("heading", {
        name: "오늘 기분은 어때?",
        exact: true,
      })
      .or(page.getByRole("heading", { name: "대화", exact: true })),
  ).toBeAttached();
}

export async function sendMessage(page: Page, text: string) {
  const input = page.getByRole("textbox", { name: "메시지 입력", exact: true });
  await input.fill(text);
  await page
    .getByRole("button", { name: "메시지 보내기", exact: true })
    .click();
}

export async function waitForReady(page: Page) {
  await expect(
    page.getByRole("button", { name: "메시지 보내기", exact: true }),
  ).toBeVisible();
  // 응답 대기(색 점) 중에는 상태 안내가 "답변을 생성하고 있어요."로 유지된다.
  await expect(page.locator("main p[role='status']").first()).not.toHaveText(
    "답변을 생성하고 있어요.",
  );
}

/** 열린 대화 목록 시트 (모든 화면 크기에서 dialog로 연다) */
export function conversationSheet(page: Page) {
  return page.locator("dialog[open][aria-label='대화 목록']");
}

export async function openConversationList(page: Page) {
  await page
    .getByRole("button", { name: "대화 목록 열기", exact: true })
    .click();
  await expect(conversationSheet(page)).toBeVisible();
}

/** 대화 카드의 수정일 표시 형식: "오늘" 또는 "11월 24일" */
export const CONVERSATION_DATE = "(오늘|\\d{1,2}월 \\d{1,2}일)";

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 대화 카드 버튼. 접근 가능한 이름은 "제목 수정일"이다. (예: "대화 A 오늘") */
export function conversationButton(scope: Page | Locator, title: string) {
  return scope.getByRole("button", {
    name: new RegExp(`^${escapeRegExp(title)} ${CONVERSATION_DATE}$`),
  });
}
