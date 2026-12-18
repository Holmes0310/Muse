import { act, fireEvent, renderHook, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EMPTY_API_KEYS, loadApiKeys } from "@/lib/apiKeys";
import { useOpeningGreeting } from "./useOpeningGreeting";

vi.mock("@/lib/apiKeys", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/apiKeys")>();
  return { ...original, loadApiKeys: vi.fn(() => original.EMPTY_API_KEYS) };
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(loadApiKeys).mockReturnValue(EMPTY_API_KEYS);
});

describe("useOpeningGreeting", () => {
  it("speaks once on opening, even when React replays effects", async () => {
    const sources: string[] = [];
    const play = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("Audio", class extends EventTarget {
      constructor(src: string) {
        super();
        sources.push(src);
      }
      play = play;
      pause = vi.fn();
    });

    const { unmount } = renderHook(() => useOpeningGreeting(), { wrapper: StrictMode });
    await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
    expect(sources).toEqual(["/audio/muse-welcome.m4a"]);

    fireEvent.keyDown(window, { key: "Enter" });
    expect(play).toHaveBeenCalledTimes(1);
    unmount();
  });

  it("retries Baidu audio on the first gesture when autoplay is blocked", async () => {
    vi.mocked(loadApiKeys).mockReturnValue({ ...EMPTY_API_KEYS, baiduApiKey: "test", baiduSecretKey: "test" });
    const play = vi.fn()
      .mockRejectedValueOnce(new DOMException("Autoplay blocked", "NotAllowedError"))
      .mockResolvedValueOnce(undefined);
    const pause = vi.fn();
    vi.stubGlobal("Audio", class extends EventTarget {
      play = play;
      pause = pause;
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(new Blob(["audio"]), { status: 200 })));
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:test"), revokeObjectURL: vi.fn() });

    const { unmount } = renderHook(() => useOpeningGreeting());
    await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
    await act(async () => { await Promise.resolve(); });
    fireEvent.pointerDown(window);
    await waitFor(() => expect(play).toHaveBeenCalledTimes(2));
    expect(fetch).toHaveBeenCalledTimes(1);
    unmount();
    expect(pause).toHaveBeenCalledTimes(1);
  });
});
