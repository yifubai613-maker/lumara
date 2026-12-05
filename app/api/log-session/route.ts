import { mkdir, appendFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

/*
  /api/log-session 说明：
  1. 前端在会话结束时上报整段对话，用于积累真实对话评测样本。
  2. 落盘到 data/conversations/YYYYMMDD.jsonl，一行一条会话。
  3. 数据仅本地留存，data/ 已在 .gitignore 中，不会进入代码库。
  4. 上线前需要在产品中增加用户知情同意。
*/

const DATA_DIR = join(process.cwd(), "data", "conversations");

function sanitizeMessage(msg: unknown) {
  if (!msg || typeof msg !== "object") return null;
  const m = msg as { role?: unknown; content?: unknown };
  const role = m.role === "user" || m.role === "assistant" ? m.role : null;
  const content = typeof m.content === "string" ? m.content.trim() : "";
  if (!role || !content) return null;
  return { role, content: content.slice(0, 2000) };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      sessionId?: string;
      emotion?: string;
      messages?: unknown[];
    };

    const messages = Array.isArray(body.messages)
      ? body.messages.map(sanitizeMessage).filter(Boolean)
      : [];

    if (messages.length === 0) {
      return NextResponse.json({ ok: false, error: "无有效消息" }, { status: 422 });
    }

    const record = {
      sessionId: body.sessionId || `session-${Date.now()}`,
      emotion: typeof body.emotion === "string" ? body.emotion.slice(0, 50) : "",
      loggedAt: new Date().toISOString(),
      messages,
    };

    const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const file = join(DATA_DIR, `${date}.jsonl`);
    await mkdir(DATA_DIR, { recursive: true });
    await appendFile(file, JSON.stringify(record) + "\n", "utf-8");

    return NextResponse.json({ ok: true, file });
  } catch (error) {
    console.error("/api/log-session error", error);
    return NextResponse.json({ ok: false, error: "会话留存失败" }, { status: 500 });
  }
}
