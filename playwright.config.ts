import { defineConfig, devices } from "@playwright/test";

// E2E 테스트 설정
// - /api/chat은 테스트에서 Mock 응답으로 대체하고, 서버도 API Key 없이 실행해 실제 Gemini API 호출을 차단한다.
// - Chromium 계열은 설치된 Google Chrome(channel: "chrome")을 사용한다.
// - WebKit은 Playwright WebKit 엔진이며, 실제 Safari 검증을 대체하지 않는다.
const PORT = 3200;
// 브라우저와 무관한 단위·HTTP 테스트는 chrome 프로젝트에서만 한 번 실행한다.
const BROWSER_INDEPENDENT_TESTS = /(rate-limit|api-security)\.spec\.ts/;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 2,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
    // 빈 값을 지정하면 .env.local의 API Key보다 우선하므로 서버가 Gemini를 호출하지 않는다.
    env: { GOOGLE_GENERATIVE_AI_API_KEY: "" },
  },
  projects: [
    {
      name: "chrome",
      use: {
        ...devices["Desktop Chrome"],
        channel: "chrome",
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      name: "chrome-mobile",
      testIgnore: BROWSER_INDEPENDENT_TESTS,
      use: {
        ...devices["Pixel 7"],
        channel: "chrome",
        viewport: { width: 390, height: 844 },
      },
    },
    {
      name: "webkit",
      testIgnore: BROWSER_INDEPENDENT_TESTS,
      use: {
        ...devices["Desktop Safari"],
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      name: "webkit-mobile",
      testIgnore: BROWSER_INDEPENDENT_TESTS,
      use: { ...devices["iPhone 14"] },
    },
  ],
});
