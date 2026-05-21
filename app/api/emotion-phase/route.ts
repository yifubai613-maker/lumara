import { NextResponse } from "next/server";
import { createDeepSeekChatCompletion, getIntentModel, hasConfiguredApiKey } from "@/lib/deepseek";
import { EMOTION_PHASE_PROMPT } from "@/lib/prompts";
import type { EmotionPhase, Message } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { recentMessages?: Message[] };
    const recentMessages = Array.isArray(body.recentMessages) ? body.recentMessages : [];

    if (!hasConfiguredApiKey() || recentMessages.length === 0) {
      return NextResponse.json({ phase: null, confidence: 0 });
    }

    const conversationText = recentMessages
      .filter((msg) => msg.content.trim())
      .map((msg) => `${msg.role === "user" ? "用户" : "Lumara"}：${msg.content.trim()}`)
      .join("\n");

    const completion = await createDeepSeekChatCompletion({
      model: getIntentModel(),
      temperature: 0,
      maxTokens: 120,
      responseFormat: "json_object",
      thinking: "disabled",
      messages: [
        { role: "system", content: EMOTION_PHASE_PROMPT },
        { role: "user", content: conversationText },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content || "{}";
    const parsed = JSON.parse(raw) as { phase?: EmotionPhase; confidence?: number };
    const validPhases: EmotionPhase[] = ["storm", "stabilizing", "recovering", "dawn"];
    const phase = parsed.phase && validPhases.includes(parsed.phase) ? parsed.phase : null;

    return NextResponse.json({
      phase,
      confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0,
    });
  } catch (error) {
    console.error("/api/emotion-phase error", error);
    return NextResponse.json({ phase: null, confidence: 0 });
  }
}
