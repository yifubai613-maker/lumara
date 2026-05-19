import { NextResponse } from "next/server";
import { analyzeConversationTurn } from "@/lib/conversationInsight";
import { quickIntentCheck } from "@/lib/intentDetector";
import { createDeepSeekChatCompletion, getIntentModel, hasConfiguredApiKey } from "@/lib/deepseek";
import { INTENT_DETECTION_PROMPT } from "@/lib/prompts";
import type { IntentType } from "@/lib/types";

/*
  /api/intent 说明：
  1. 先本地关键词识别（快 + 便宜）。
  2. 未命中时再调用 DeepSeek 补充判断。
  3. 始终返回阶段洞察，前端可选择是否使用。
*/
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { message?: string };
    const message = (body.message || "").trim();

    if (!message) {
      return NextResponse.json({ intent: "none", confidence: 0, insight: analyzeConversationTurn("") });
    }

    const baseInsight = analyzeConversationTurn(message);
    const quick = quickIntentCheck(message);
    if (quick !== "none") {
      return NextResponse.json({ intent: quick, confidence: 0.9, insight: { ...baseInsight, intent: quick } });
    }

    if (!hasConfiguredApiKey()) {
      return NextResponse.json({ intent: "none", confidence: 0.2, insight: baseInsight });
    }

    const completion = await createDeepSeekChatCompletion({
      model: getIntentModel(),
      temperature: 0,
      maxTokens: 120,
      responseFormat: "json_object",
      thinking: "disabled",
      messages: [
        { role: "system", content: INTENT_DETECTION_PROMPT },
        { role: "user", content: message },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content || "{}";
    const parsed = JSON.parse(raw) as { intent?: IntentType; confidence?: number };
    const intent = parsed.intent || "none";

    return NextResponse.json({
      intent,
      confidence: parsed.confidence || 0.3,
      insight: { ...baseInsight, intent },
    });
  } catch (error) {
    console.error("/api/intent error", error);
    return NextResponse.json({ intent: "none", confidence: 0.1, insight: analyzeConversationTurn("") });
  }
}
