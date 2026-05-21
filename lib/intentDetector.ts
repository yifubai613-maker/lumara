import type { CrisisLevel, EmotionPhase, IntentType, Message } from "@/lib/types";

const HARD_CRISIS_KEYWORDS = ["不想活了", "想死", "活不下去", "去死", "自杀", "结束生命", "我要死", "我想死"];
const SOFT_CRISIS_KEYWORDS = ["消失算了", "不想存在", "撑不住了", "没意义", "不想醒来", "太累了", "如果我不在了"];

const INTERRUPT_KEYWORDS = [
  "我要发给他",
  "我要发给她",
  "我要问他",
  "我要问她",
  "忍不住想联系",
  "我现在就想发",
  "现在就找他",
  "现在就找她",
  "我想打电话",
  "我想冲过去",
];

const ABYSS_KEYWORDS = ["想发疯", "受不了了", "要崩了", "想骂他", "想骂她", "手痒", "忍不住", "想摔东西", "想吼", "想爆炸"];
const SELF_DOUBT_KEYWORDS = [
  "是不是我不够好",
  "我太差了",
  "我不值得",
  "是不是我的错",
  "我哪里不好",
  "我好没用",
  "我是不是很软弱",
  "我是不是太卑微",
  "都是我的问题",
];
const END_KEYWORDS = ["我去睡了", "好多了", "谢谢", "先这样", "差不多了", "我要走了", "可以了", "我先下了"];

const PHASE_KEYWORDS: Record<Exclude<EmotionPhase, "storm">, string[]> = {
  stabilizing: [
    "我听到了",
    "我理解",
    "你说得对",
    "也许吧",
    "可能是这样",
    "没想到",
    "原来如此",
    "有点道理",
    "我想了一下",
    "想要一点光",
    "给我一点光",
    "需要一点光",
    "有光吗",
    "想要温暖",
    "给我一点温暖",
    "需要温暖",
    "抱抱我",
    "想被抱抱",
    "陪陪我",
    "别丢下我",
    "别让我一个人",
    "能不能陪我",
  ],
  recovering: [
    "好多了",
    "轻多了",
    "想通了",
    "没那么难受了",
    "释然",
    "放下",
    "理解他了",
    "不是我的错",
    "我尽力了",
    "能理解",
    "暖一点了",
    "有点暖了",
    "看到一点光",
    "好像有光了",
    "没那么冷了",
    "心里亮了一点",
  ],
  dawn: ["谢谢", "好了", "去睡了", "我知道了", "差不多了", "感谢", "可以了", "我没事了", "放心了"],
};

function includesAny(text: string, keywords: string[]) {
  return keywords.some((keyword) => text.includes(keyword));
}

export function detectCrisisLevel(input: string): CrisisLevel {
  const text = input.trim();
  if (includesAny(text, HARD_CRISIS_KEYWORDS)) return "hard";
  if (includesAny(text, SOFT_CRISIS_KEYWORDS)) return "soft";
  return "none";
}

export function quickIntentCheck(input: string): IntentType {
  const text = input.trim();

  if (detectCrisisLevel(text) === "hard") return "crisis";
  if (includesAny(text, INTERRUPT_KEYWORDS)) return "interrupt";
  if (includesAny(text, ABYSS_KEYWORDS)) return "abyss";
  if (includesAny(text, SELF_DOUBT_KEYWORDS)) return "spotlight";
  if (includesAny(text, END_KEYWORDS)) return "end";

  return "none";
}

export function detectLocalEmotionPhase(messages: Message[]): EmotionPhase | null {
  const recentText = messages
    .filter((msg) => msg.role === "user")
    .slice(-2)
    .map((msg) => msg.content)
    .join("\n");

  if (!recentText.trim()) return null;

  if (includesAny(recentText, PHASE_KEYWORDS.dawn)) return "dawn";
  if (includesAny(recentText, PHASE_KEYWORDS.recovering)) return "recovering";
  if (includesAny(recentText, PHASE_KEYWORDS.stabilizing)) return "stabilizing";

  return null;
}
