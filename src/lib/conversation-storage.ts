import { validateUIMessages, type UIMessage } from "ai";
import { z } from "zod";

// 대화 내역은 이 브라우저의 LocalStorage에만 저장한다. (서버 저장·API Key 저장 없음)

export type Conversation = {
  id: string;
  title: string;
  /** 사용자가 제목을 직접 수정했는지 여부 */
  titleEdited: boolean;
  /** AI SDK UIMessage 그대로 저장한다. (parts, providerMetadata 유지) */
  messages: UIMessage[];
  /** 생성 중 중지한 응답(또는 응답 시작 전 중지한 사용자 메시지)의 id */
  stoppedMessageIds: string[];
  /** 오류로 중간에 끊긴 부분 응답의 id */
  incompleteMessageIds: string[];
  createdAt: number;
  updatedAt: number;
};

export type StoredData = {
  conversations: Conversation[];
  activeConversationId: string | null;
};

export type LoadResult =
  | { status: "ok"; data: StoredData; droppedCount: number }
  | { status: "unavailable" }
  | { status: "corrupted"; data: StoredData };

const STORAGE_KEY = "toki:conversations";
// 손상된 원본 데이터를 덮어쓰기 전에 한 번 보관해 둔다. (복구용)
const CORRUPTED_BACKUP_KEY = "toki:conversations:corrupted";
const STORAGE_VERSION = 1;
const TITLE_MAX_LENGTH = 30;

const conversationSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  titleEdited: z.boolean(),
  messages: z.array(z.unknown()).min(1),
  stoppedMessageIds: z.array(z.string()),
  // Phase 7 추가 필드: 이전에 저장된 데이터와 호환되도록 없으면 빈 배열로 처리한다.
  incompleteMessageIds: z.array(z.string()).default([]),
  createdAt: z.number(),
  updatedAt: z.number(),
});

const storedSchema = z.object({
  version: z.literal(STORAGE_VERSION),
  conversations: z.array(z.unknown()),
  activeConversationId: z.string().nullable(),
});

const EMPTY_DATA: StoredData = {
  conversations: [],
  activeConversationId: null,
};

/** 첫 사용자 메시지로 제목을 만든다. (AI 호출 없음) */
export function createTitle(messages: UIMessage[]) {
  const firstUserMessage = messages.find((m) => m.role === "user");
  const text = (firstUserMessage?.parts ?? [])
    .map((part) => (part.type === "text" ? part.text : ""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return "새 대화";
  return text.length > TITLE_MAX_LENGTH
    ? `${text.slice(0, TITLE_MAX_LENGTH).trimEnd()}…`
    : text;
}

function getStorage() {
  try {
    // 사생활 보호 모드·저장소 차단 등으로 접근 자체가 실패할 수 있다.
    return window.localStorage;
  } catch {
    return null;
  }
}

export async function loadStoredData(): Promise<LoadResult> {
  const storage = getStorage();
  if (!storage) return { status: "unavailable" };

  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { status: "unavailable" };
  }
  if (raw === null) return { status: "ok", data: EMPTY_DATA, droppedCount: 0 };

  const backupCorrupted = () => {
    try {
      storage.setItem(CORRUPTED_BACKUP_KEY, raw);
    } catch {
      // 백업 실패는 무시한다. (복구용 보조 기능)
    }
  };

  let parsed: z.infer<typeof storedSchema>;
  try {
    parsed = storedSchema.parse(JSON.parse(raw));
  } catch {
    backupCorrupted();
    return { status: "corrupted", data: EMPTY_DATA };
  }

  // 대화 단위로 검증해, 손상된 대화만 제외하고 나머지는 복원한다.
  const conversations: Conversation[] = [];
  for (const item of parsed.conversations) {
    const result = conversationSchema.safeParse(item);
    if (!result.success) continue;
    try {
      const messages = await validateUIMessages({
        messages: result.data.messages,
      });
      conversations.push({ ...result.data, messages });
    } catch {
      // UIMessage 형식이 아닌 대화는 제외한다.
    }
  }

  const droppedCount = parsed.conversations.length - conversations.length;
  if (droppedCount > 0) backupCorrupted();

  const activeConversationId = conversations.some(
    (c) => c.id === parsed.activeConversationId,
  )
    ? parsed.activeConversationId
    : null;

  return {
    status: "ok",
    data: { conversations, activeConversationId },
    droppedCount,
  };
}

/** 저장 성공 여부를 반환한다. (용량 초과·저장소 차단 시 false) */
export function saveStoredData(data: StoredData) {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: STORAGE_VERSION, ...data }),
    );
    return true;
  } catch {
    return false;
  }
}
