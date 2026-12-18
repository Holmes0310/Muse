import { NextRequest, NextResponse } from "next/server";
import { synthesizeSpeechStream } from "@/lib/baiduTts";
import { API_KEY_HEADERS } from "@/lib/apiKeys";

const MAX_TTS_LENGTH = 8_000;

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求内容不是有效的 JSON" }, { status: 400 });
  }
  const text = typeof body === "object" && body && "text" in body ? body.text : null;
  if (typeof text !== "string" || !text.trim() || text.length > MAX_TTS_LENGTH) {
    return NextResponse.json({ error: "语音文本为空或过长" }, { status: 400 });
  }

  const apiKey = request.headers.get(API_KEY_HEADERS.baiduApiKey);
  const secretKey = request.headers.get(API_KEY_HEADERS.baiduSecretKey);
  if (!apiKey || !secretKey) {
    return NextResponse.json(
      { error: "请先在左下角设置中填写百度语音合成 API Key / Secret Key" },
      { status: 400 }
    );
  }

  const stream = synthesizeSpeechStream(text, apiKey, secretKey, request.signal);
  return new NextResponse(stream, {
    headers: { "Content-Type": "audio/mpeg" },
  });
}
