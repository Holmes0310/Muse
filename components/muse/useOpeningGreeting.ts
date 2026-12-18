"use client";

import { useCallback, useEffect, useRef } from "react";
import { apiKeysToHeaders, loadApiKeys } from "@/lib/apiKeys";

const GREETING = "欢迎回来，我是 Muse。今天想从哪个设计问题开始？";
const LOCAL_GREETING_AUDIO = "/audio/muse-welcome.m4a";

export function useOpeningGreeting() {
  const stopRef = useRef<() => void>(() => {});
  const stopGreeting = useCallback(() => stopRef.current(), []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let audio: HTMLAudioElement | null = null;
    let blobUrl: string | null = null;
    let utterance: SpeechSynthesisUtterance | null = null;
    let browserSpeechStarted = false;
    let usingLocalAudio = false;

    function removeGestureListeners() {
      window.removeEventListener("pointerdown", resumeAudio);
      window.removeEventListener("keydown", resumeAudio);
      window.removeEventListener("pointerdown", resumeBrowserSpeech);
      window.removeEventListener("keydown", resumeBrowserSpeech);
    }

    function cleanup() {
      if (!active) return;
      active = false;
      controller.abort();
      removeGestureListeners();
      audio?.pause();
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      if (utterance) window.speechSynthesis?.cancel();
    }

    function speakWithBrowser() {
      if (!active) return;
      if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
        cleanup();
        return;
      }
      utterance = new SpeechSynthesisUtterance(GREETING);
      utterance.lang = "zh-CN";
      utterance.rate = 0.95;
      utterance.onstart = () => {
        browserSpeechStarted = true;
        removeGestureListeners();
      };
      utterance.onend = cleanup;
      try {
        window.speechSynthesis.speak(utterance);
        window.addEventListener("pointerdown", resumeBrowserSpeech, { once: true });
        window.addEventListener("keydown", resumeBrowserSpeech, { once: true });
      } catch {
        cleanup();
      }
    }

    function resumeBrowserSpeech() {
      if (!active || browserSpeechStarted) return;
      if (utterance) utterance.onend = null;
      window.speechSynthesis.cancel();
      speakWithBrowser();
    }

    function resumeAudio() {
      removeGestureListeners();
      if (!active || !audio) return;
      void audio.play().catch(() => usingLocalAudio ? speakWithBrowser() : playLocalAudio());
    }

    function playAudio(src: string) {
      if (!active) return;
      audio?.pause();
      audio = new Audio(src);
      audio.addEventListener("ended", cleanup, { once: true });
      audio.addEventListener("error", () => usingLocalAudio ? speakWithBrowser() : playLocalAudio(), { once: true });
      void audio.play().catch((error: unknown) => {
        if (!active) return;
        if (error && typeof error === "object" && "name" in error && error.name === "NotAllowedError") {
          window.addEventListener("pointerdown", resumeAudio, { once: true });
          window.addEventListener("keydown", resumeAudio, { once: true });
        } else if (usingLocalAudio) {
          speakWithBrowser();
        } else {
          playLocalAudio();
        }
      });
    }

    function playLocalAudio() {
      usingLocalAudio = true;
      playAudio(LOCAL_GREETING_AUDIO);
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      blobUrl = null;
    }

    async function start() {
      const keys = loadApiKeys();
      if (!keys.baiduApiKey || !keys.baiduSecretKey) {
        playLocalAudio();
        return;
      }

      try {
        const response = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...apiKeysToHeaders(keys) },
          body: JSON.stringify({ text: GREETING }),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("欢迎语合成失败");
        const blob = await response.blob();
        if (!active) return;
        blobUrl = URL.createObjectURL(blob);
        playAudio(blobUrl);
      } catch {
        if (active) playLocalAudio();
      }
    }

    // Defer startup so React's development-only effect replay cannot speak twice.
    const timer = window.setTimeout(() => void start(), 0);
    stopRef.current = cleanup;
    return () => {
      window.clearTimeout(timer);
      cleanup();
    };
  }, []);

  return stopGreeting;
}
