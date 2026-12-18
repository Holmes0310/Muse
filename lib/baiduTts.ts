import { WebSocket } from "ws";

const TOKEN_URL = "https://aip.baidubce.com/oauth/2.0/token";
const TTS_WS_URL = "wss://aip.baidubce.com/ws/2.0/speech/publiccloudspeech/v1/tts";
const MAX_CHARS_PER_FRAME = 900;

let cachedToken: { clientId: string; token: string; expiresAt: number } | null = null;

async function getBaiduToken(clientId: string, clientSecret: string): Promise<string> {
  if (cachedToken && cachedToken.clientId === clientId && cachedToken.expiresAt > Date.now()) {
    return cachedToken.token;
  }

  const url = `${TOKEN_URL}?grant_type=client_credentials&client_id=${clientId}&client_secret=${clientSecret}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`百度语音鉴权失败（HTTP ${res.status}）`);
  }

  const data = await res.json();
  if (!data.access_token) {
    throw new Error("百度语音鉴权响应无效");
  }

  cachedToken = {
    clientId,
    token: data.access_token,
    // refresh a bit before the real expiry
    expiresAt: Date.now() + (data.expires_in - 300) * 1000,
  };
  return cachedToken.token;
}

function splitIntoFrames(text: string): string[] {
  const frames: string[] = [];
  for (let i = 0; i < text.length; i += MAX_CHARS_PER_FRAME) {
    frames.push(text.slice(i, i + MAX_CHARS_PER_FRAME));
  }
  return frames.length ? frames : [text];
}

/**
 * Streams synthesized speech for `text` as it arrives from Baidu's streaming
 * TTS WebSocket API, instead of buffering the whole audio server-side first.
 * The returned stream is piped straight through as the /api/tts response body,
 * so the browser's <audio> element can start playing before synthesis finishes.
 */
export function synthesizeSpeechStream(
  text: string,
  clientId: string,
  clientSecret: string,
  signal?: AbortSignal
): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let settled = false;
      let ws: WebSocket | null = null;

      const finish = () => {
        if (settled) return;
        settled = true;
        controller.close();
      };

      const fail = (message: string) => {
        if (settled) return;
        settled = true;
        controller.error(new Error(message));
      };

      const abort = () => {
        ws?.close();
        finish();
      };
      if (signal?.aborted) {
        finish();
        return;
      }
      signal?.addEventListener("abort", abort, { once: true });

      try {
        const token = await getBaiduToken(clientId, clientSecret);
        if (signal?.aborted) return abort();
        const socket = new WebSocket(`${TTS_WS_URL}?access_token=${token}&per=4189`);
        ws = socket;

        socket.on("open", () => {
          socket.send(
            JSON.stringify({
              type: "system.start",
              payload: {
                spd: 4,
                pit: 5,
                vol: 5,
                aue: 3,
                audio_ctrl: JSON.stringify({ sampling_rate: 16000 }),
              },
            })
          );
        });

        socket.on("message", (data: Buffer, isBinary: boolean) => {
          if (isBinary) {
            if (!settled) controller.enqueue(new Uint8Array(data));
            return;
          }

          const msg = JSON.parse(data.toString());
          if (msg.type === "system.started") {
            if (msg.code !== 0) {
              fail("百度语音合成启动失败");
              socket.close();
              return;
            }
            for (const frame of splitIntoFrames(text)) {
              socket.send(JSON.stringify({ type: "text", payload: { text: frame } }));
            }
            socket.send(JSON.stringify({ type: "system.finish" }));
          } else if (msg.type === "system.finished") {
            finish();
            socket.close();
          } else if (msg.type === "system.error") {
            fail("百度语音合成失败");
            socket.close();
          }
        });

        socket.on("error", () => fail("百度语音连接失败"));
        socket.on("close", () => {
          if (signal?.aborted) finish();
          else fail("百度语音连接提前关闭");
        });
      } catch {
        fail("百度语音服务暂时不可用");
      }
    },
  });
}
