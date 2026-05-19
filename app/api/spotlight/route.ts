import { NextResponse } from "next/server";
import { createDeepSeekChatCompletion, getSpotlightModel, hasConfiguredApiKey } from "@/lib/deepseek";
import { SPOTLIGHT_SUMMARY_PROMPT } from "@/lib/prompts";
import type { Message } from "@/lib/types";

function buildConversationText(messages: Message[]) {
  return messages
    .filter((msg) => msg.content.trim())
    .map((msg) => `${msg.role === "user" ? "用户" : "Lumara"}：${msg.content.trim()}`)
    .join("\n");
}

function fallbackPoints(messages: Message[]) {
  const userText = messages
    .filter((msg) => msg.role === "user")
    .map((msg) => msg.content)
    .join(" ");

  const points: string[] = [];
  if (userText.includes("想") || userText.includes("难受") || userText.includes("崩")) {
    points.push("你在情绪很重的时候，仍愿意把感受说出来。");
  }
  if (userText.includes("联系") || userText.includes("发给") || userText.includes("忍不住")) {
    points.push("你在冲动靠近时，仍给自己留了一个暂停。");
  }
  if (userText.includes("是不是") || userText.includes("为什么") || userText.includes("我的错")) {
    points.push("你没有只责怪自己，而是在尝试看清原因。");
  }

  return points.length > 0
    ? points
    : [
        "你愿意把此刻说出来，而不是独自硬扛。",
        "你在混乱里仍在寻找一个安全出口。",
      ];
}

/*
  /api/spotlight 说明：
  1. 优先根据真实对话调用 DeepSeek 总结具体优点。
  2. 兜底文案也尽量根据用户输入关键词生成，不使用完全固定预设。
*/
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { messages?: Message[] };
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const userMessages = messages.filter((msg) => msg.role === "user" && msg.content.trim());

    if (userMessages.length === 0) {
      return NextResponse.json({ points: fallbackPoints(messages) });
    }

    if (!hasConfiguredApiKey()) {
      return NextResponse.json({ points: fallbackPoints(messages) });
    }

    const completion = await createDeepSeekChatCompletion({
      model: getSpotlightModel(),
      temperature: 0.35,
      maxTokens: 320,
      responseFormat: "json_object",
      thinking: "disabled",
      messages: [
        { role: "system", content: SPOTLIGHT_SUMMARY_PROMPT },
        { role: "user", content: buildConversationText(messages) },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content || "{}";
    const parsed = JSON.parse(raw) as { points?: string[] };
    const points = Array.isArray(parsed.points) ? parsed.points.filter(Boolean).slice(0, 5) : [];

    return NextResponse.json({
      points: points.length > 0 ? points : fallbackPoints(messages),
    });
  } catch (error) {
    console.error("/api/spotlight error", error);
    return NextResponse.json({
      points: [
        "你愿意把此刻说出来，而不是独自硬扛。",
        "你在混乱里仍在寻找一个安全出口。",
      ],
    });
  }
}
