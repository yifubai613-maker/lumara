type DeepSeekMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type DeepSeekChatOptions = {
  model: string;
  messages: DeepSeekMessage[];
  temperature?: number;
  maxTokens?: number;
  responseFormat?: "json_object";
  stream?: boolean;
  thinking?: "enabled" | "disabled";
};

export type DeepSeekStreamPart = {
  choices?: Array<{
    delta?: {
      content?: string;
    };
  }>;
};

export type DeepSeekChatResult = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

export function hasConfiguredApiKey() {
  return Boolean(process.env.DEEPSEEK_API_KEY);
}

export function getChatModel() {
  return process.env.AI_CHAT_MODEL || "deepseek-chat";
}

export function getIntentModel() {
  return process.env.AI_INTENT_MODEL || "deepseek-chat";
}

export function getSpotlightModel() {
  return process.env.AI_SPOTLIGHT_MODEL || "deepseek-chat";
}

function getBaseUrl() {
  return (process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com/v1").replace(/\/$/, "");
}

function getHttpTimeoutMs() {
  const raw = Number(process.env.AI_HTTP_TIMEOUT_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : 30000;
}

async function requestDeepSeek(options: DeepSeekChatOptions) {
  if (!process.env.DEEPSEEK_API_KEY) {
    throw new Error("missing DEEPSEEK_API_KEY");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), getHttpTimeoutMs());

  try {
    const response = await fetch(`${getBaseUrl()}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: options.model,
        messages: options.messages,
        temperature: options.temperature,
        max_tokens: options.maxTokens,
        stream: options.stream || false,
        response_format: options.responseFormat ? { type: options.responseFormat } : undefined,
        thinking: options.thinking ? { type: options.thinking } : undefined,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`DeepSeek request failed: ${response.status} ${text}`);
    }

    return response;
  } finally {
    clearTimeout(timer);
  }
}

export async function createDeepSeekChatCompletion(options: Omit<DeepSeekChatOptions, "stream">) {
  const response = await requestDeepSeek({ ...options, stream: false });
  return (await response.json()) as DeepSeekChatResult;
}

export async function createDeepSeekChatStream(options: Omit<DeepSeekChatOptions, "stream">) {
  return requestDeepSeek({ ...options, stream: true });
}

export function parseDeepSeekStreamLine(line: string): DeepSeekStreamPart | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data:")) return null;

  const payload = trimmed.slice(5).trim();
  if (!payload || payload === "[DONE]") return null;

  try {
    return JSON.parse(payload) as DeepSeekStreamPart;
  } catch {
    return null;
  }
}
