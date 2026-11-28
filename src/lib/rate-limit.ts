// 메모리 기반 API 요청 제한 (외부 저장소 없음)
// 주의: 서버리스 환경에서는 인스턴스마다 따로 계산되고, 새 인스턴스가 시작되면 초기화된다.
// 전역적으로 정확한 제한이 아니므로 배포 시 Vercel WAF Rate Limiting과 함께 사용한다. (CLAUDE.md 13장)

/** IP별 요청 제한 기간 */
export const RATE_LIMIT_WINDOW_MS = 60_000;
/** 기간 안에 허용하는 IP별 최대 요청 수 */
export const RATE_LIMIT_MAX_REQUESTS = 10;
/** 동시 요청 해제가 누락되더라도 이 시간이 지나면 만료 처리한다. (함수 최대 실행 시간 30초보다 길게) */
const STREAM_SLOT_TTL_MS = 90_000;
/** 기록할 수 있는 최대 IP 수 (메모리 보호). 초과 시 가장 오래된 기록부터 제거한다. */
const MAX_TRACKED_CLIENTS = 10_000;

const requestLog = new Map<string, number[]>();
const activeStreams = new Map<string, { acquiredAt: number; token: symbol }>();
let lastSweepAt = 0;

// 만료된 기록을 정리한다. 요청이 들어올 때 최대 기간마다 한 번 실행된다.
function sweep(now: number) {
  if (now - lastSweepAt < RATE_LIMIT_WINDOW_MS) return;
  lastSweepAt = now;
  for (const [key, timestamps] of requestLog) {
    const recent = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
    if (recent.length > 0) requestLog.set(key, recent);
    else requestLog.delete(key);
  }
  for (const [key, slot] of activeStreams) {
    if (now - slot.acquiredAt >= STREAM_SLOT_TTL_MS) activeStreams.delete(key);
  }
}

function trimToCapacity(map: Map<string, unknown>) {
  // Map은 삽입 순서를 유지하므로 앞쪽이 가장 오래된 항목이다.
  while (map.size > MAX_TRACKED_CLIENTS) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

export type RateLimitResult =
  { allowed: true } | { allowed: false; retryAfterSeconds: number };

/** IP별 분당 요청 수를 확인하고, 허용되면 이번 요청을 기록한다. */
export function checkRateLimit(
  clientKey: string,
  now = Date.now(),
): RateLimitResult {
  sweep(now);
  const recent = (requestLog.get(clientKey) ?? []).filter(
    (t) => now - t < RATE_LIMIT_WINDOW_MS,
  );
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    requestLog.set(clientKey, recent);
    const retryAfterMs = recent[0] + RATE_LIMIT_WINDOW_MS - now;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
    };
  }
  recent.push(now);
  // 최근 요청한 IP가 Map의 뒤쪽에 오도록 다시 넣는다.
  requestLog.delete(clientKey);
  requestLog.set(clientKey, recent);
  trimToCapacity(requestLog);
  return { allowed: true };
}

/**
 * IP별 동시 요청을 1건으로 제한한다.
 * 허용되면 해제 함수를 반환하고, 이미 진행 중인 요청이 있으면 null을 반환한다.
 * 해제 함수는 여러 번 호출해도 한 번만 동작한다. (정상 완료·중단·오류 등 모든 종료 경로에서 호출)
 */
export function acquireStreamSlot(
  clientKey: string,
  now = Date.now(),
): (() => void) | null {
  const current = activeStreams.get(clientKey);
  if (current && now - current.acquiredAt < STREAM_SLOT_TTL_MS) {
    return null;
  }
  const token = Symbol(clientKey);
  activeStreams.set(clientKey, { acquiredAt: now, token });
  trimToCapacity(activeStreams);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    // 만료 후 같은 IP가 새 슬롯을 받은 경우 그 슬롯을 지우지 않는다.
    if (activeStreams.get(clientKey)?.token === token) {
      activeStreams.delete(clientKey);
    }
  };
}

/**
 * 스트리밍 응답이 끝나는 모든 경로(정상 완료, 오류, 클라이언트 취소)에서 onEnd를 호출하도록 감싼다.
 * 동시 요청 슬롯 해제에 사용한다.
 */
export function withEndCallback<T>(
  source: ReadableStream<T>,
  onEnd: () => void,
): ReadableStream<T> {
  const reader = source.getReader();
  return new ReadableStream<T>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          onEnd();
          controller.close();
        } else {
          controller.enqueue(value);
        }
      } catch (error) {
        onEnd();
        controller.error(error);
      }
    },
    cancel(reason) {
      onEnd();
      return reader.cancel(reason);
    },
  });
}

/** 테스트·점검용: 현재 메모리에 보관 중인 요청 제한 데이터 수 */
export function getRateLimitStoreSize() {
  return { requestLog: requestLog.size, activeStreams: activeStreams.size };
}
