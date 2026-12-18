'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createBrowserCaptureClient } from '@/lib/inspiration/capture/browser';
import { INITIAL_CAPTURE_STATE } from '@/lib/inspiration/capture/client';
import type { InspirationAsset } from '@/lib/inspiration/types';

const CLEANUP_KEY = 'muse:screenshot-cleanup';

export function useScreenshotCapture(onSaved: (asset: InspirationAsset, first: boolean) => void | Promise<void>) {
  const [client] = useState(createBrowserCaptureClient);
  const state = useSyncExternalStore(client.subscribe, client.getSnapshot, () => INITIAL_CAPTURE_STATE);
  useEffect(() => { client.setOnSaved(onSaved); }, [client, onSaved]);

  useEffect(() => {
    try { client.setCleanupDesktop(localStorage.getItem(CLEANUP_KEY) !== 'false'); } catch { /* Preferences are optional. */ }
    void client.checkAvailability();
    const close = () => { void client.stop(); };
    window.addEventListener('pagehide', close);
    const restore = () => { void client.checkAvailability(); };
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('pagehide', close);
      window.removeEventListener('pageshow', restore);
      close();
    };
  }, [client]);

  return {
    ...state,
    start: () => client.start(), stop: () => client.stop(),
    retry: () => client.checkAvailability(),
    setCleanupDesktop: (value: boolean) => {
      client.setCleanupDesktop(value);
      try { localStorage.setItem(CLEANUP_KEY, String(client.getSnapshot().cleanupDesktop)); } catch { /* Keep the current session usable. */ }
    },
  };
}

export type ScreenshotCapture = ReturnType<typeof useScreenshotCapture>;
