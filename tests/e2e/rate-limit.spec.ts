import { expect, test } from "@playwright/test";
import {
  RATE_LIMIT_MAX_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
  acquireStreamSlot,
  checkRateLimit,
  getRateLimitStoreSize,
  withEndCallback,
} from "@/lib/rate-limit";

// 요청 제한 모듈 단위 테스트 (브라우저·서버·API 호출 없음)
// 시간은 인자로 주입한다. 모듈 상태를 공유하므로 순서대로 실행하고, 테스트마다 시각을 앞으로 이동한다.
test.describe.configure({ mode: "serial" });

let clock = Date.now() + 10 * RATE_LIMIT_WINDOW_MS;
const advance = (ms: number) => (clock += ms);

test.describe("메모리 기반 요청 제한", () => {
  test("IP별 분당 10회, 11번째는 거부되고 기간이 지나면 다시 허용", () => {
    const ip = "unit-rate";
    for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i++) {
      expect(checkRateLimit(ip, advance(100)).allowed).toBe(true);
    }
    const blocked = checkRateLimit(ip, advance(100));
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) {
      expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
      expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(60);
    }
    // 다른 IP는 영향을 받지 않는다.
    expect(checkRateLimit("unit-other", clock).allowed).toBe(true);
    // 첫 요청으로부터 1분이 지나면 다시 허용된다.
    expect(checkRateLimit(ip, advance(RATE_LIMIT_WINDOW_MS)).allowed).toBe(
      true,
    );
  });

  test("만료된 요청 기록은 정리되어 메모리에 누적되지 않음", () => {
    for (let i = 0; i < 500; i++) checkRateLimit(`unit-sweep-${i}`, clock);
    expect(getRateLimitStoreSize().requestLog).toBeGreaterThanOrEqual(500);
    // 기간이 지난 뒤 다음 요청이 들어오면 만료 기록이 정리된다.
    checkRateLimit("unit-sweep-trigger", advance(RATE_LIMIT_WINDOW_MS + 1));
    expect(getRateLimitStoreSize().requestLog).toBe(1);
  });

  test("기록 수 상한(10,000개)을 넘지 않음", () => {
    advance(RATE_LIMIT_WINDOW_MS + 1);
    for (let i = 0; i < 10_050; i++) checkRateLimit(`unit-cap-${i}`, clock);
    expect(getRateLimitStoreSize().requestLog).toBeLessThanOrEqual(10_000);
  });

  test("동시 요청 1건: 해제 전 거부, 해제 후 허용, 중복 해제 무해", () => {
    const ip = "unit-slot";
    const release = acquireStreamSlot(ip, advance(1));
    expect(release).not.toBeNull();
    expect(acquireStreamSlot(ip, advance(1))).toBeNull();

    release!();
    const next = acquireStreamSlot(ip, advance(1));
    expect(next).not.toBeNull();
    // 이전 해제 함수를 다시 호출해도 새 슬롯은 유지된다.
    release!();
    expect(acquireStreamSlot(ip, advance(1))).toBeNull();
    next!();
    expect(getRateLimitStoreSize().activeStreams).toBe(0);
  });

  test("해제가 누락되어도 만료 시간(90초) 후 다시 허용", () => {
    const ip = "unit-slot-ttl";
    expect(acquireStreamSlot(ip, advance(1))).not.toBeNull();
    expect(acquireStreamSlot(ip, advance(60_000))).toBeNull();
    expect(acquireStreamSlot(ip, advance(31_000))).not.toBeNull();
  });
});

test.describe("스트림 종료 경로별 동시 요청 해제 (withEndCallback)", () => {
  const read = async (stream: ReadableStream<string>) => {
    const chunks: string[] = [];
    const reader = stream.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return chunks;
      chunks.push(value);
    }
  };

  test("정상 완료 시 1회 호출, 데이터는 그대로 전달", async () => {
    let calls = 0;
    const source = new ReadableStream<string>({
      start(controller) {
        controller.enqueue("a");
        controller.enqueue("b");
        controller.close();
      },
    });
    const chunks = await read(withEndCallback(source, () => calls++));
    expect(chunks).toEqual(["a", "b"]);
    expect(calls).toBe(1);
  });

  test("스트림 오류 시 호출되고 오류는 전달", async () => {
    let calls = 0;
    const source = new ReadableStream<string>({
      pull(controller) {
        controller.error(new Error("upstream error"));
      },
    });
    await expect(read(withEndCallback(source, () => calls++))).rejects.toThrow(
      "upstream error",
    );
    expect(calls).toBe(1);
  });

  test("클라이언트 취소(연결 종료) 시 호출되고 원본 스트림도 취소", async () => {
    let calls = 0;
    let sourceCancelled = false;
    const source = new ReadableStream<string>({
      pull(controller) {
        controller.enqueue("chunk");
      },
      cancel() {
        sourceCancelled = true;
      },
    });
    const reader = withEndCallback(source, () => calls++).getReader();
    await reader.read();
    await reader.cancel("client disconnected");
    expect(calls).toBe(1);
    expect(sourceCancelled).toBe(true);
  });
});
