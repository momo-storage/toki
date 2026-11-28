"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { UIMessage } from "ai";
import {
  createTitle,
  loadStoredData,
  saveStoredData,
  type Conversation,
  type StoredData,
} from "@/lib/conversation-storage";

type SaveInput = {
  id: string;
  messages: UIMessage[];
  stoppedMessageIds: string[];
  incompleteMessageIds: string[];
  /** 처음 저장되는 새 대화를 현재 대화로 선택할지 여부 */
  activate: boolean;
};

type ConversationContextValue = {
  /** 최근 수정일 기준 내림차순 */
  conversations: Conversation[];
  currentConversation: Conversation | null;
  currentConversationId: string | null;
  /** 저장된 데이터를 불러오기 전에는 false (SSR·첫 렌더링과 동일한 화면 유지) */
  isLoaded: boolean;
  /** 이 값이 바뀌면 채팅 화면을 다시 마운트한다. (새 채팅·대화 전환) */
  sessionKey: number;
  storageError: string | null;
  saveConversation: (input: SaveInput) => void;
  selectConversation: (id: string) => void;
  startNewChat: () => void;
  renameConversation: (id: string, title: string) => void;
  deleteConversation: (id: string) => void;
};

const ConversationContext = createContext<ConversationContextValue | null>(
  null,
);

export function useConversations() {
  const value = useContext(ConversationContext);
  if (!value) {
    throw new Error(
      "useConversations는 ConversationProvider 안에서 사용해야 합니다.",
    );
  }
  return value;
}

const STORAGE_MESSAGES = {
  unavailable:
    "이 브라우저에서는 대화를 저장할 수 없어요. 새로고침하면 대화가 사라져요.",
  corrupted: "저장된 대화를 불러오지 못해 대화 내역을 초기화했어요.",
  dropped: "일부 대화를 불러오지 못했어요.",
  saveFailed:
    "저장 공간이 부족해 대화를 저장하지 못했어요. 오래된 대화를 삭제해 주세요.",
} as const;

// 대화 내역 상태와 LocalStorage 저장을 관리한다.
// 사이드바(레이아웃)와 채팅 화면(페이지)이 같은 대화 상태를 사용하도록 Context로 제공한다.
export function ConversationProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<
    string | null
  >(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [storageError, setStorageError] = useState<string | null>(null);
  // 각 동작이 최신 데이터를 기준으로 다음 상태를 계산하고 바로 저장할 수 있도록 보관한다.
  const storeRef = useRef<StoredData>({
    conversations: [],
    activeConversationId: null,
  });
  const isLoadedRef = useRef(false);
  const isStorageAvailableRef = useRef(true);
  // 삭제한 대화가 진행 중이던 채팅 화면의 정리(unmount) 시점에 다시 저장되지 않도록 기록한다.
  const deletedIdsRef = useRef(new Set<string>());

  // 다음 상태를 화면에 반영하고 LocalStorage에 저장한다.
  // 저장은 사용자 동작(전송·완료·중지·오류·선택·제목 수정·삭제) 단위로만 일어난다. (스트리밍 청크마다 저장하지 않음)
  const commit = useCallback((next: StoredData) => {
    storeRef.current = next;
    setConversations(next.conversations);
    setCurrentConversationId(next.activeConversationId);
    if (!isLoadedRef.current || !isStorageAvailableRef.current) return;
    const saved = saveStoredData(next);
    // 저장 실패 안내는 이후 저장에 성공하면(예: 대화 삭제로 공간 확보) 해제한다.
    setStorageError((error) =>
      saved
        ? error === STORAGE_MESSAGES.saveFailed
          ? null
          : error
        : STORAGE_MESSAGES.saveFailed,
    );
  }, []);

  // 첫 렌더링 이후에 불러온다. (서버 렌더링 결과와 달라 생기는 hydration 오류 방지)
  useEffect(() => {
    let cancelled = false;
    void loadStoredData().then((result) => {
      if (cancelled) return;
      isLoadedRef.current = true;
      setIsLoaded(true);

      if (result.status === "unavailable") {
        isStorageAvailableRef.current = false;
        setStorageError(STORAGE_MESSAGES.unavailable);
        return;
      }
      if (result.status === "corrupted") {
        setStorageError(STORAGE_MESSAGES.corrupted);
      } else if (result.droppedCount > 0) {
        setStorageError(STORAGE_MESSAGES.dropped);
      }

      // 불러오기 전에 이미 시작한 대화가 있으면 함께 유지한다.
      const current = storeRef.current;
      const loadedIds = new Set(result.data.conversations.map((c) => c.id));
      const restoreActive =
        current.activeConversationId === null &&
        result.data.activeConversationId !== null;
      commit({
        conversations: [
          ...current.conversations.filter((c) => !loadedIds.has(c.id)),
          ...result.data.conversations,
        ],
        activeConversationId: restoreActive
          ? result.data.activeConversationId
          : current.activeConversationId,
      });
      // 새로고침 전에 보던 대화를 다시 연다.
      if (restoreActive) setSessionKey((key) => key + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [commit]);

  const saveConversation = useCallback(
    ({
      id,
      messages,
      stoppedMessageIds,
      incompleteMessageIds,
      activate,
    }: SaveInput) => {
      if (deletedIdsRef.current.has(id) || messages.length === 0) return;
      const now = Date.now();
      const { conversations: prev, activeConversationId } = storeRef.current;
      const exists = prev.some((c) => c.id === id);
      commit({
        conversations: exists
          ? prev.map((c) =>
              c.id === id
                ? {
                    ...c,
                    messages,
                    stoppedMessageIds,
                    incompleteMessageIds,
                    updatedAt: now,
                  }
                : c,
            )
          : [
              {
                id,
                title: createTitle(messages),
                titleEdited: false,
                messages,
                stoppedMessageIds,
                incompleteMessageIds,
                createdAt: now,
                updatedAt: now,
              },
              ...prev,
            ],
        activeConversationId:
          activate && activeConversationId === null ? id : activeConversationId,
      });
    },
    [commit],
  );

  const selectConversation = useCallback(
    (id: string) => {
      if (id === storeRef.current.activeConversationId) return;
      commit({ ...storeRef.current, activeConversationId: id });
      setSessionKey((key) => key + 1);
    },
    [commit],
  );

  const startNewChat = useCallback(() => {
    commit({ ...storeRef.current, activeConversationId: null });
    setSessionKey((key) => key + 1);
  }, [commit]);

  // 제목 수정은 대화 순서(최근 수정일)를 바꾸지 않는다.
  const renameConversation = useCallback(
    (id: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      commit({
        ...storeRef.current,
        conversations: storeRef.current.conversations.map((c) =>
          c.id === id ? { ...c, title: trimmed, titleEdited: true } : c,
        ),
      });
    },
    [commit],
  );

  const deleteConversation = useCallback(
    (id: string) => {
      deletedIdsRef.current.add(id);
      const { conversations: prev, activeConversationId } = storeRef.current;
      const isCurrent = id === activeConversationId;
      commit({
        conversations: prev.filter((c) => c.id !== id),
        activeConversationId: isCurrent ? null : activeConversationId,
      });
      // 현재 대화를 삭제하면 Welcome 화면(새 채팅)으로 전환한다.
      if (isCurrent) setSessionKey((key) => key + 1);
    },
    [commit],
  );

  const value = useMemo<ConversationContextValue>(() => {
    const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
    return {
      conversations: sorted,
      currentConversation:
        conversations.find((c) => c.id === currentConversationId) ?? null,
      currentConversationId,
      isLoaded,
      sessionKey,
      storageError,
      saveConversation,
      selectConversation,
      startNewChat,
      renameConversation,
      deleteConversation,
    };
  }, [
    conversations,
    currentConversationId,
    isLoaded,
    sessionKey,
    storageError,
    saveConversation,
    selectConversation,
    startNewChat,
    renameConversation,
    deleteConversation,
  ]);

  return (
    <ConversationContext.Provider value={value}>
      {children}
    </ConversationContext.Provider>
  );
}
