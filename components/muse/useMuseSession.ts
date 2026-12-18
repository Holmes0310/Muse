"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiKeysToHeaders, loadApiKeys } from "@/lib/apiKeys";
import { parseMuseTurn } from "@/lib/brainstorm/schema";
import { createSessionForSkill, setAnswerAccepted } from "@/lib/brainstorm/conversationActions";
import { loadMuseSessionStore, saveMuseSessionStore } from "@/lib/brainstorm/storage";
import {
  createEmptyMuseSession,
  createEmptyMuseSessionStore,
  type BrainstormState,
  type MuseMessage,
  type MuseModel,
  type MuseSession,
  type MuseSessionStore,
  type MuseSessionSummary,
  type InspirationReference,
  type MuseAttachment,
  type MuseSkillId,
  type MuseTurnResponse,
} from "@/lib/brainstorm/types";
import type { AppState } from "@/components/assistant/types";
import { deriveSessionTitle } from "./sessionPresentation";
import { calculateResearchStats, type ResearchData } from "@/lib/research/data";
import { loadAttachmentBlob } from "@/lib/attachments/db";
import { collectAttachmentImages } from "@/lib/attachments/images";

function createMessage(role: MuseMessage["role"], content: string, attachments: MuseAttachment[] = []): MuseMessage {
  return { id: crypto.randomUUID(), role, content, attachments, createdAt: new Date().toISOString() };
}

function mergeBrainstormState(
  current: BrainstormState,
  patch: Partial<Omit<BrainstormState, "version">>
): BrainstormState {
  return { ...current, ...patch, version: 1 };
}

export function updateSessionInStore(
  store: MuseSessionStore,
  sessionId: string,
  updater: (session: MuseSession) => MuseSession
): MuseSessionStore {
  const session = store.sessions[sessionId];
  if (!session) return store;
  return {
    ...store,
    sessionOrder: [sessionId, ...store.sessionOrder.filter((id) => id !== sessionId)],
    sessions: { ...store.sessions, [sessionId]: updater(session) },
  };
}

export function useMuseSession() {
  const [store, setStore] = useState<MuseSessionStore>(() => createEmptyMuseSessionStore());
  const storeRef = useRef(store);
  const [hydrated, setHydrated] = useState(false);
  const [appState, setAppState] = useState<AppState>("idle");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const commitStore = useCallback((next: MuseSessionStore | ((current: MuseSessionStore) => MuseSessionStore)) => {
    setStore((current) => {
      const resolved = typeof next === "function" ? next(current) : next;
      storeRef.current = resolved;
      return resolved;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const loaded = loadMuseSessionStore();
      storeRef.current = loaded;
      setStore(loaded);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (hydrated && !saveMuseSessionStore(store)) {
      queueMicrotask(() => setError("历史记录暂时无法保存"));
    }
  }, [hydrated, store]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setAppState("idle");
  }, []);

  useEffect(() => stop, [stop]);

  async function submit(text: string, attachments: MuseAttachment[] = []) {
    const trimmed = text.trim();
    if ((!trimmed && attachments.length === 0) || appState === "thinking" || appState === "speaking") return;

    stop();
    setError(null);
    setAppState("thinking");
    const controller = new AbortController();
    abortRef.current = controller;
    const requestSessionId = storeRef.current.activeSessionId;
    const activeSession = storeRef.current.sessions[requestSessionId];
    if (!activeSession) return;

    const userMessage = createMessage("user", trimmed || "请分析这些附件", attachments);
    const requestSession = {
      ...activeSession,
      messages: [...activeSession.messages, userMessage],
      updatedAt: new Date().toISOString(),
    };
    commitStore((current) => updateSessionInStore(current, requestSessionId, () => requestSession));

    try {
      const referenceContext = requestSession.inspirationReferences.length
        ? `\n\n当前方案已选灵感参考（仅作为可选参考，不要强行采用）：\n${requestSession.inspirationReferences
            .map((reference) => `- ${reference.fileName}：${reference.reason}`)
            .join("\n")}`
        : "";
      const acceptedContext = requestSession.acceptedAnswerIds.length
        ? `\n\n用户已加入当前方案的回答：\n${requestSession.messages
            .filter((message) => requestSession.acceptedAnswerIds.includes(message.id))
            .map((message) => `- ${message.content}`)
            .join("\n")}`
        : "";
      const attachmentContext = attachments.length
        ? `\n\n本轮附件：\n${attachments.map((attachment) => {
            if (attachment.extractedText) return `- ${attachment.name}（文字内容）：\n${attachment.extractedText}`;
            if (attachment.kind === "image") return `- ${attachment.name}（图片内容随本轮请求提供）`;
            return `- ${attachment.name}（文件已在本地保存，当前版本尚未提取正文）`;
          }).join("\n")}`
        : "";
      const requestMessages = requestSession.messages.map((message, index) =>
        index === requestSession.messages.length - 1 && message.role === "user"
          ? { ...message, content: `${message.content}${referenceContext}${acceptedContext}${attachmentContext}` }
          : message
      );
      const attachmentImages = await collectAttachmentImages(requestMessages, loadAttachmentBlob);
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiKeysToHeaders(loadApiKeys()) },
        body: JSON.stringify({
          model: requestSession.model,
          skill: requestSession.skill,
          messages: requestMessages,
          attachmentImages,
          brainstorm: requestSession.brainstorm,
          researchData: requestSession.researchData,
        }),
        signal: controller.signal,
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof data === "object" && data && "error" in data ? String(data.error) : "Muse 暂时无法回应";
        throw new Error(message);
      }

      let turn: MuseTurnResponse;
      try {
        turn = parseMuseTurn(data, requestSession.skill);
      } catch (cause) {
        const providerMessage =
          typeof data === "object" && data !== null && "message" in data && typeof data.message === "string"
            ? data.message
            : null;
        if (!providerMessage) throw cause;
        turn = {
          message: providerMessage,
          question: null,
          statePatch: {},
          confirmation: { required: false, subject: null },
          briefReady: false,
          briefMarkdown: null,
          skillOutput: null,
        };
      }
      const assistantText = [turn.message, turn.question].filter(Boolean).join("\n\n");
      const assistantMessage = createMessage("assistant", assistantText);
      commitStore((current) =>
        updateSessionInStore(current, requestSessionId, (target) => ({
          ...target,
          messages: [...requestSession.messages, assistantMessage],
          brainstorm: mergeBrainstormState(requestSession.brainstorm, turn.statePatch),
          briefMarkdown: turn.briefReady ? turn.briefMarkdown : target.briefMarkdown,
          skillOutput: turn.skillOutput ?? target.skillOutput,
          updatedAt: new Date().toISOString(),
        }))
      );
      setAppState("idle");
    } catch (cause) {
      if (controller.signal.aborted) return;
      setError((cause as Error).message);
      setAppState("error");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }

  function createSession() {
    stop();
    setError(null);
    const current = storeRef.current.sessions[storeRef.current.activeSessionId];
    if (current && current.messages.length === 0) return;
    const session = createEmptyMuseSession();
    commitStore((existing) => ({
      ...existing,
      activeSessionId: session.id,
      sessionOrder: [session.id, ...existing.sessionOrder],
      sessions: { ...existing.sessions, [session.id]: session },
    }));
  }

  function switchSession(sessionId: string) {
    if (!storeRef.current.sessions[sessionId] || storeRef.current.activeSessionId === sessionId) return;
    stop();
    setError(null);
    commitStore((current) => ({ ...current, activeSessionId: sessionId }));
  }

  function renameSession(sessionId: string, title: string) {
    const trimmed = title.trim();
    if (!trimmed || !storeRef.current.sessions[sessionId]) return;
    commitStore((current) => ({
      ...current,
      titles: { ...current.titles, [sessionId]: trimmed },
    }));
  }

  function deleteSession(sessionId: string) {
    if (!storeRef.current.sessions[sessionId]) return;
    if (storeRef.current.activeSessionId === sessionId) stop();
    setError(null);
    commitStore((current) => {
      const sessions = { ...current.sessions };
      const titles = { ...current.titles };
      delete sessions[sessionId];
      delete titles[sessionId];
      const sessionOrder = current.sessionOrder.filter((id) => id !== sessionId);
      if (sessionOrder.length === 0) return createEmptyMuseSessionStore();
      return {
        ...current,
        sessions,
        titles,
        sessionOrder,
        activeSessionId:
          current.activeSessionId === sessionId ? sessionOrder[0] : current.activeSessionId,
      };
    });
  }

  function setModel(model: MuseModel) {
    const sessionId = storeRef.current.activeSessionId;
    commitStore((current) =>
      updateSessionInStore(current, sessionId, (session) => ({
        ...session,
        model,
        updatedAt: new Date().toISOString(),
      }))
    );
  }

  function setSkill(skill: MuseSkillId) {
    const source = storeRef.current.sessions[storeRef.current.activeSessionId];
    if (!source || source.skill === skill) return;
    stop();
    const next = createSessionForSkill(source, skill);
    commitStore((current) => ({ ...current, activeSessionId: next.id, sessionOrder: [next.id, ...current.sessionOrder], sessions: { ...current.sessions, [next.id]: next } }));
  }

  function setAcceptedAnswer(messageId: string, accepted: boolean) {
    const sessionId = storeRef.current.activeSessionId;
    commitStore((current) => updateSessionInStore(current, sessionId, (session) => setAnswerAccepted(session, messageId, accepted)));
  }

  function importResearchData(data: ResearchData) {
    if (data.records.length === 0) return;
    const sessionId = storeRef.current.activeSessionId;
    commitStore((current) => updateSessionInStore(current, sessionId, (session) => {
      const records = [...(session.researchData?.records ?? []), ...data.records].slice(-500);
      const nextData: ResearchData = { version: 1, importedAt: new Date().toISOString(), records, fieldStats: calculateResearchStats(records) };
      return { ...session, researchData: nextData, updatedAt: new Date().toISOString() };
    }));
  }

  function clearResearchData() {
    const sessionId = storeRef.current.activeSessionId;
    commitStore((current) => updateSessionInStore(current, sessionId, (session) => ({
      ...session,
      researchData: null,
      updatedAt: new Date().toISOString(),
    })));
  }

  function addInspirationReference(reference: Omit<InspirationReference, "attachedAt">) {
    const sessionId = storeRef.current.activeSessionId;
    commitStore((current) => updateSessionInStore(current, sessionId, (session) => ({
      ...session,
      inspirationReferences: [
        ...session.inspirationReferences.filter((item) => item.assetId !== reference.assetId),
        { ...reference, attachedAt: new Date().toISOString() },
      ].slice(-6),
      updatedAt: new Date().toISOString(),
    })));
  }

  const summaries = useMemo<MuseSessionSummary[]>(
    () =>
      store.sessionOrder
        .map((id) => store.sessions[id])
        .filter((item): item is MuseSession => Boolean(item))
        .map((item) => ({
          id: item.id,
          title: deriveSessionTitle(item, store.titles[item.id]),
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
          skill: item.skill,
        })),
    [store]
  );

  return {
    session: store.sessions[store.activeSessionId],
    activeSessionId: store.activeSessionId,
    summaries,
    appState,
    error,
    submit,
    stop,
    createSession,
    switchSession,
    renameSession,
    deleteSession,
    setModel,
    setSkill,
    setAcceptedAnswer,
    importResearchData,
    clearResearchData,
    addInspirationReference,
  };
}
