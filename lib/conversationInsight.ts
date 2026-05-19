import { quickIntentCheck } from "@/lib/intentDetector";
import type { ConversationInsight, ConversationStage, IntentType, Message } from "@/lib/types";

const HIGH_INTENSITY_HINTS = [
  "崩溃",
  "撑不住",
  "受不了了",
  "快疯",
  "窒息",
  "绝望",
  "想死",
  "不想活",
  "活不下去",
  "控制不住",
  "马上",
  "现在就",
];

const MEDIUM_INTENSITY_HINTS = [
  "难受",
  "焦虑",
  "失眠",
  "想哭",
  "委屈",
  "心慌",
  "害怕",
  "麻木",
  "空",
  "烦",
  "痛",
  "压着",
];

const REFRAMING_HINTS = [
  "为什么",
  "是不是",
  "到底",
  "总是",
  "每次",
  "模式",
  "原因",
  "他为什么",
  "她为什么",
  "我哪里",
];

const REBUILDING_HINTS = [
  "我不够好",
  "我太差",
  "我不值得",
  "我的错",
  "我是不是很",
  "我好没用",
  "软弱",
  "低姿态",
  "讨好",
];

const CLOSING_HINTS = ["谢谢", "好多了", "先这样", "睡了", "明白了", "可以了", "差不多了"];

function includesAny(text: string, words: string[]) {
  return words.some((word) => text.includes(word));
}

function pickIntensity(text: string): ConversationInsight["intensity"] {
  if (includesAny(text, HIGH_INTENSITY_HINTS)) return "high";
  if (includesAny(text, MEDIUM_INTENSITY_HINTS)) return "medium";
  return "low";
}

function pickStage(text: string, intent: IntentType, intensity: ConversationInsight["intensity"]): ConversationStage {
  if (intent === "crisis" || intent === "interrupt" || intent === "abyss" || intensity === "high") {
    return "landing";
  }
  if (intent === "end" || includesAny(text, CLOSING_HINTS)) {
    return "closing";
  }
  if (intent === "spotlight" || includesAny(text, REBUILDING_HINTS)) {
    return "rebuilding";
  }
  if (includesAny(text, REFRAMING_HINTS)) {
    return "reframing";
  }
  return "externalizing";
}

function buildEventHint(text: string) {
  const compact = text.replace(/\s+/g, " ").trim();
  if (!compact) return "用户还没有说出具体事件";
  return compact.length > 72 ? `${compact.slice(0, 72)}...` : compact;
}

function buildEmotionHint(text: string, intensity: ConversationInsight["intensity"]) {
  if (includesAny(text, ["想联系", "想发", "想问", "不回", "冷", "拉黑"])) {
    return "关系里的等待、失控和被抛下感";
  }
  if (includesAny(text, ["我不够好", "我太差", "我的错", "不值得", "软弱"])) {
    return "自责、自我怀疑和需要被重新看见";
  }
  if (includesAny(text, ["想骂", "发疯", "受不了了", "忍不住"])) {
    return "强烈冲动和需要安全出口";
  }
  if (intensity === "high") return "高强度情绪风暴";
  if (intensity === "medium") return "持续难受但仍能表达";
  return "正在尝试把感受说清楚";
}

function buildUiHint(stage: ConversationStage) {
  const hints: Record<ConversationStage, string> = {
    landing: "先稳住，不急着解释发生了什么。",
    externalizing: "把刚才那件事慢慢说出来，我会帮你理顺。",
    reframing: "我们一起看清这个循环，不急着责怪谁。",
    rebuilding: "先别急着审判自己，我们用事实看见你。",
    closing: "把今晚能带走的一点光留下来。",
  };
  return hints[stage];
}

export function analyzeConversationTurn(text: string, history: Message[] = []): ConversationInsight {
  const normalized = text.trim();
  const quickIntent = quickIntentCheck(normalized);
  const intensity = pickIntensity(normalized);
  const stage = pickStage(normalized, quickIntent, intensity);

  return {
    intent: quickIntent,
    stage,
    intensity,
    eventHint: buildEventHint(normalized || history.at(-1)?.content || ""),
    emotionHint: buildEmotionHint(normalized, intensity),
    uiHint: buildUiHint(stage),
  };
}
