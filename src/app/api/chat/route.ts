import { google } from "@ai-sdk/google";
import {
  APICallError,
  LoadAPIKeyError,
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  validateUIMessages,
  type UIMessage,
} from "ai";
import { z } from "zod";
import {
  MAX_MESSAGE_LENGTH,
  MAX_MESSAGES,
  MAX_REQUEST_BODY_BYTES,
} from "@/lib/chat-limits";
import {
  acquireStreamSlot,
  checkRateLimit,
  withEndCallback,
} from "@/lib/rate-limit";

// 스트리밍 응답 최대 실행 시간(초). Vercel 배포 시 함수 실행 제한으로 적용된다.
export const maxDuration = 30;

// 무료 등급에서 사용 가능한 정식(Stable) 경량 모델
const MODEL_ID = "gemini-3.5-flash-lite";

// 무료 사용량 보호를 위한 응답 제한 (요청 제한은 @/lib/chat-limits)
const MAX_OUTPUT_TOKENS = 2048;

const INSTRUCTIONS = `당신은 친근하고 정확한 AI 어시스턴트 "toki."입니다.
사용자가 사용한 언어로 답변하고, 가독성을 위해 필요한 경우 마크다운을 사용하세요.`;

// 메시지 조각 종류 제한: 사용자는 텍스트만, AI 메시지는 useChat이 만드는 조각만 허용한다.
// (파일·URL 등 다른 조각을 Gemini로 보내 토큰을 과도하게 사용하는 것을 막는다)
const ALLOWED_PART_TYPES: Record<"user" | "assistant", ReadonlySet<string>> = {
  user: new Set(["text"]),
  assistant: new Set(["text", "step-start", "reasoning"]),
};

function hasAllowedParts(message: UIMessage) {
  if (message.role !== "user" && message.role !== "assistant") return false;
  const allowed = ALLOWED_PART_TYPES[message.role];
  return message.parts.every((part) => allowed.has(part.type));
}

const requestSchema = z.object({
  messages: z.array(z.unknown()).min(1).max(MAX_MESSAGES),
});

function errorResponse(
  message: string,
  status: number,
  headers?: Record<string, string>,
) {
  return Response.json({ error: message }, { status, headers });
}

function getText(message: UIMessage) {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");
}

// 요청한 클라이언트의 IP. Vercel은 x-forwarded-for를 실제 클라이언트 IP로 덮어써 위조를 막는다.
function getClientKey(req: Request) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip") || "unknown";
}

// 같은 출처 확인 (보조 방어): 다른 웹사이트의 브라우저 요청을 막는다.
// 헤더가 없는 요청(직접 API 호출)은 통과하며, 헤더 위조가 가능한 직접 호출까지 막지는 못한다.
function isCrossSiteRequest(req: Request) {
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") return true;
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== req.headers.get("host");
  } catch {
    return true;
  }
}

// 요청 본문을 실제 읽은 바이트 기준으로 제한한다.
// Content-Length가 한도를 넘으면 읽지 않고, 헤더가 없거나 실제 크기와 달라도 한도를 넘는 순간 읽기를 중단한다.
async function readBodyWithLimit(req: Request): Promise<string | null> {
  const declared = Number(req.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_REQUEST_BODY_BYTES) {
    return null;
  }
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_REQUEST_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

// 스트리밍 중 발생한 오류를 사용자 안내 문구로 변환한다.
// 원본 오류(요청 내용, 응답 본문 등)는 클라이언트에 전달하지 않는다.
function getErrorMessage(error: unknown) {
  if (LoadAPIKeyError.isInstance(error)) {
    console.error("[api/chat] API Key를 불러오지 못했습니다.");
    return "AI 서비스 설정에 문제가 있어요. 잠시 후 다시 시도해 주세요.";
  }

  if (APICallError.isInstance(error)) {
    // 상태 코드만 기록한다. (요청 본문·헤더 등은 출력하지 않음)
    console.error(`[api/chat] Gemini API 오류 (status: ${error.statusCode})`);
    switch (error.statusCode) {
      case 429:
        return "무료 사용량을 모두 사용했어요. 잠시 후 다시 시도해 주세요.";
      case 400:
        return "요청을 처리하지 못했어요. 입력 내용을 확인해 주세요.";
      case 401:
      case 403:
        return "AI 서비스 인증에 실패했어요. 잠시 후 다시 시도해 주세요.";
      case 500:
      case 503:
        return "AI 서비스가 일시적으로 응답하지 않아요. 잠시 후 다시 시도해 주세요.";
    }
  }

  console.error("[api/chat] 알 수 없는 오류가 발생했습니다.");
  return "응답을 생성하지 못했어요. 다시 시도해 주세요.";
}

// 요청 검증. 통과하면 검증된 메시지를, 실패하면 오류 응답을 반환한다.
async function parseMessages(
  req: Request,
): Promise<{ messages: UIMessage[] } | { response: Response }> {
  let text: string | null;
  try {
    text = await readBodyWithLimit(req);
  } catch {
    // 업로드 중 클라이언트가 연결을 끊은 경우 등. (응답을 받을 클라이언트가 없으므로 오류로 기록하지 않음)
    return { response: errorResponse("요청을 읽지 못했어요.", 400) };
  }
  if (text === null) {
    return {
      response: errorResponse(
        "요청 크기가 너무 커요. 새 채팅을 시작해 주세요.",
        413,
      ),
    };
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return { response: errorResponse("요청 형식이 올바르지 않아요.", 400) };
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return { response: errorResponse("요청 형식이 올바르지 않아요.", 400) };
  }

  let messages: UIMessage[];
  try {
    messages = await validateUIMessages({ messages: parsed.data.messages });
  } catch {
    return { response: errorResponse("메시지 형식이 올바르지 않아요.", 400) };
  }

  // 클라이언트가 시스템 메시지를 보내 지시문을 바꾸지 못하도록 사용자·AI 메시지만 허용하고,
  // 메시지 조각 종류도 제한한다.
  if (!messages.every(hasAllowedParts)) {
    return { response: errorResponse("메시지 형식이 올바르지 않아요.", 400) };
  }

  const lastMessage = messages.at(-1);
  if (lastMessage?.role !== "user" || !getText(lastMessage).trim()) {
    return { response: errorResponse("메시지를 입력해 주세요.", 400) };
  }

  // 4,000자 제한은 사용자 메시지에만 적용한다.
  // (AI 답변 길이는 최대 출력 토큰으로 제한되며, 4,000자를 넘을 수 있다)
  const hasTooLongUserMessage = messages.some(
    (m) => m.role === "user" && getText(m).length > MAX_MESSAGE_LENGTH,
  );
  if (hasTooLongUserMessage) {
    return {
      response: errorResponse(
        `메시지는 ${MAX_MESSAGE_LENGTH.toLocaleString()}자 이내로 입력해 주세요.`,
        400,
      ),
    };
  }

  return { messages };
}

// 처리 순서: 출처 확인 → 요청 수 제한 → 동시 요청 제한 → 본문 크기·형식 검증 → API Key 확인 → Gemini 호출
export async function POST(req: Request) {
  if (isCrossSiteRequest(req)) {
    return errorResponse("허용되지 않은 요청이에요.", 403);
  }

  const clientKey = getClientKey(req);
  const rateLimit = checkRateLimit(clientKey);
  if (!rateLimit.allowed) {
    return errorResponse(
      "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.",
      429,
      { "Retry-After": String(rateLimit.retryAfterSeconds) },
    );
  }

  const releaseSlot = acquireStreamSlot(clientKey);
  if (!releaseSlot) {
    return errorResponse(
      "이전 응답을 생성하고 있어요. 잠시 후 다시 시도해 주세요.",
      429,
      { "Retry-After": "5" },
    );
  }

  // 스트리밍 응답으로 넘기기 전까지 발생하는 모든 종료(검증 실패·예외)에서 슬롯을 해제한다.
  let handedOffToStream = false;
  try {
    const result = await parseMessages(req);
    if ("response" in result) return result.response;

    // API Key는 서버 환경변수에서만 읽는다. (값은 출력하지 않음)
    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      console.error(
        "[api/chat] GOOGLE_GENERATIVE_AI_API_KEY가 설정되지 않았습니다.",
      );
      return errorResponse(
        "AI 서비스 설정에 문제가 있어요. 잠시 후 다시 시도해 주세요.",
        500,
      );
    }

    const streamResult = streamText({
      model: google(MODEL_ID),
      instructions: INSTRUCTIONS,
      messages: await convertToModelMessages(result.messages),
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      // 사용량 초과(429) 등에서 자동 재시도로 무료 사용량을 추가 소모하지 않도록 재시도하지 않는다.
      maxRetries: 0,
      // 사용자가 응답을 중지하거나 연결이 끊기면 Gemini 요청도 중단한다.
      abortSignal: req.signal,
    });

    const uiStream = toUIMessageStream({
      stream: streamResult.stream,
      onError: getErrorMessage,
      // 종료 사유를 메시지 metadata에 기록한다. (최대 출력 토큰 도달 시 "length" → 클라이언트에서 안내)
      messageMetadata: ({ part }) =>
        part.type === "finish"
          ? { finishReason: part.finishReason }
          : undefined,
    });

    // 스트리밍 이후의 종료 경로에서 슬롯을 해제한다.
    // - 정상 완료·Gemini 오류(오류 안내 후 스트림 종료)·스트림 예외: 스트림 종료 시
    // - 클라이언트 연결 종료·응답 취소: 스트림 cancel, req.signal abort
    req.signal.addEventListener("abort", releaseSlot, { once: true });
    handedOffToStream = true;
    return createUIMessageStreamResponse({
      stream: withEndCallback(uiStream, releaseSlot),
    });
  } finally {
    if (!handedOffToStream) releaseSlot();
  }
}
