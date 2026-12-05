import { analyzeConversationTurn } from "@/lib/conversationInsight";
import { createDeepSeekChatStream, getChatModel, hasConfiguredApiKey, parseDeepSeekStreamLine } from "@/lib/deepseek";
import { CORE_SYSTEM_PROMPT } from "@/lib/prompts";
import type { Message } from "@/lib/types";

/*
  /api/chat 说明（DeepSeek 流式版）：
  1. 接收前端消息数组，按字符流返回回复文本。
  2. 每轮先生成轻量对话洞察，再把阶段和意图传给 Prompt 与前端。
  3. 无 DeepSeek key：伪流式 mock 文案，前端体验一致。
*/
const MOCK_FOLLOWUPS = [
  "你更怕的是他不回，还是你再次陷入等待？",
  "这一刻你身体哪个位置最紧？我们先从那里开始松一点。",
  "如果今晚只做一件对你有利的小事，你想选哪一件？",
  "你刚刚那句里最刺痛你的三个字是什么？",
];

function buildMockReply(latestUserMessage: string, historyCount: number) {
  const safeText = latestUserMessage.trim() || "这句话";
  const short = safeText.length > 24 ? `${safeText.slice(0, 24)}...` : safeText;
  const follow = MOCK_FOLLOWUPS[historyCount % MOCK_FOLLOWUPS.length];
  return `我听到了。你刚刚说“${short}”，不是一句空泛的难受，而是有一件具体的事正在拉扯你。我们先不急着判断对错，只把它放清楚一点：${follow}`;
}

function streamTextByChar(text: string, delay = 18) {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      let index = 0;
      const timer = setInterval(() => {
        if (index >= text.length) {
          clearInterval(timer);
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode(text[index]));
        index += 1;
      }, delay);
    },
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      messages?: Message[];
      emotion?: string;
    };

    const messages = Array.isArray(body.messages) ? body.messages : [];
    const emotion = body.emotion || "未选择";
    const latestUserMessage = [...messages].reverse().find((msg) => msg.role === "user")?.content || "";
    const insight = analyzeConversationTurn(latestUserMessage, messages);
    const insightHeader = encodeURIComponent(JSON.stringify(insight));

    if (!hasConfiguredApiKey()) {
      const mockText = buildMockReply(latestUserMessage, messages.length);
      return new Response(streamTextByChar(mockText, 15), {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache",
          "X-Lumara-Mode": "mock",
          "X-Lumara-Insight": insightHeader,
        },
      });
    }

    const completion = await createDeepSeekChatStream({
      model: getChatModel(),
      temperature: 0.7,
      maxTokens: 1200,
      thinking: "enabled",
      messages: [
        { role: "system", content: CORE_SYSTEM_PROMPT(emotion, insight) },
        ...messages.map((msg) => ({
          role: msg.role,
          content: msg.content,
        })),
      ],
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          const reader = completion.body?.getReader();
          if (!reader) throw new Error("empty DeepSeek stream");

          const decoder = new TextDecoder("utf-8");
          let buffer = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const line of lines) {
              const part = parseDeepSeekStreamLine(line);
              const delta = part?.choices?.[0]?.delta?.content;
              if (delta) controller.enqueue(encoder.encode(delta));
            }
          }
        } catch (error) {
          console.error("chat stream error", error);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Lumara-Mode": "model",
        "X-Lumara-Insight": insightHeader,
      },
    });
  } catch (error) {
    console.error("/api/chat error", error);
    return new Response("信号有点弱，但我还在。你可以再说一次。", {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Lumara-Mode": "fallback",
      },
    });
  }
}
