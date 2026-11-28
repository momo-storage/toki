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
import { MAX_MESSAGE_LENGTH, MAX_MESSAGES } from "@/lib/chat-limits";

// 스트리밍 응답 최대 실행 시간(초). Vercel 배포 시 함수 실행 제한으로 적용된다.
export const maxDuration = 30;

// 무료 등급에서 사용 가능한 정식(Stable) 경량 모델
const MODEL_ID = "gemini-3.5-flash-lite";

// 무료 사용량 보호를 위한 응답 제한 (요청 제한은 @/lib/chat-limits)
const MAX_OUTPUT_TOKENS = 2048;

const INSTRUCTIONS = `당신은 친근하고 정확한 AI 어시스턴트 "toki."입니다.
사용자가 사용한 언어로 답변하고, 가독성을 위해 필요한 경우 마크다운을 사용하세요.`;

const requestSchema = z.object({
  messages: z.array(z.unknown()).min(1).max(MAX_MESSAGES),
});

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function getText(message: UIMessage) {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");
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

export async function POST(req: Request) {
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse("요청 형식이 올바르지 않아요.", 400);
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("요청 형식이 올바르지 않아요.", 400);
  }

  let messages: UIMessage[];
  try {
    messages = await validateUIMessages({ messages: parsed.data.messages });
  } catch {
    return errorResponse("메시지 형식이 올바르지 않아요.", 400);
  }

  // 클라이언트가 시스템 메시지를 보내 지시문을 바꾸지 못하도록 사용자·AI 메시지만 허용한다.
  if (messages.some((m) => m.role !== "user" && m.role !== "assistant")) {
    return errorResponse("메시지 형식이 올바르지 않아요.", 400);
  }

  const lastMessage = messages.at(-1);
  if (lastMessage?.role !== "user" || !getText(lastMessage).trim()) {
    return errorResponse("메시지를 입력해 주세요.", 400);
  }

  if (messages.some((m) => getText(m).length > MAX_MESSAGE_LENGTH)) {
    return errorResponse(
      `메시지는 ${MAX_MESSAGE_LENGTH.toLocaleString()}자 이내로 입력해 주세요.`,
      400,
    );
  }

  const result = streamText({
    model: google(MODEL_ID),
    instructions: INSTRUCTIONS,
    messages: await convertToModelMessages(messages),
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    // 사용량 초과(429) 등에서 자동 재시도로 무료 사용량을 추가 소모하지 않도록 재시도하지 않는다.
    maxRetries: 0,
    // 사용자가 응답을 중지하거나 연결이 끊기면 Gemini 요청도 중단한다.
    abortSignal: req.signal,
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      onError: getErrorMessage,
      // 종료 사유를 메시지 metadata에 기록한다. (최대 출력 토큰 도달 시 "length" → 클라이언트에서 안내)
      messageMetadata: ({ part }) =>
        part.type === "finish"
          ? { finishReason: part.finishReason }
          : undefined,
    }),
  });
}
