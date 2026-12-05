import type { CrisisLevel, EmotionPhase, IntentType, Message } from "@/lib/types";

const HARD_CRISIS_KEYWORDS = [
  "不想活了",
  "想死",
  "活不下去",
  "去死",
  "自杀",
  "结束生命",
  "我要死",
  "我想死",
  "想结束这一切",
  "结束这一切",
  "不想再醒来",
  "活着没意思",
  "想离开这个世界",
  "如果我不在了",
];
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
  "不想再往下冲",
  "先缓一缓",
  "冲过去",
  "一秒都等不了",
  "忍不住想给他发",
  "忍不住想给她发",
  "立刻打电话",
  "马上打电话",
  "想发消息",
  "发消息给他",
  "发消息给她",
];

const ABYSS_KEYWORDS = [
  "想发疯",
  "受不了了",
  "要崩了",
  "想骂人",
  "想骂他",
  "想骂她",
  "手痒",
  "忍不住想打",
  "忍不住想骂",
  "忍不住想摔",
  "忍不住了",
  "想摔东西",
  "想吼",
  "想爆炸",
];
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
  "都是我的错",
  "我不配",
  "我太失败",
  "什么都做不好",
  "我算什么",
];
const END_KEYWORDS = ["我去睡了", "好多了", "谢谢", "先这样", "差不多了", "我要走了", "可以了", "我先下了", "先停在这里", "先到这", "先挂了"];

// 本地无模型时的 storm 快速识别：高压、无松动迹象的表达
const STORM_KEYWORDS = [
  "懵了",
  "一片空白",
  "快疯了",
  "崩溃",
  "撑不住",
  "受不了",
  "绝望",
  "这么痛",
  "想结束这一切",
  "不想再醒来",
  "轻松一点",
  "一秒都等不了",
  "手都在抖",
  "立刻打电话",
  "凭什么",
];

const PHASE_KEYWORDS: Record<Exclude<EmotionPhase, "storm">, string[]> = {
  stabilizing: [
    "我听到了",
    "我理解",
    "你说得对",
    "也许吧",
    "可能是这样",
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
    "有点乱",
    "在犹豫",
    "先缓一缓",
    "先停在这里",
    "先停一下",
    "喝口水",
    "先忙别的",
    "太敏感",
    "一个人待",
    "不想再聊",
    "回头再聊",
    "要不要联系",
    "想找人说说",
    "有点烦",
    "撑下去",
    "忙不过来",
    "冷静一下",
    "有点怀疑",
    "可能只是",
    "但我知道",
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
    "比刚才好一点",
    "总算能说出来",
    "能说出来",
    "好一些",
    "没那么堵",
  ],
  dawn: ["谢谢", "好了", "去睡了", "我知道了", "差不多了", "感谢", "可以了", "我没事了", "放心了", "先到这"],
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

  if (includesAny(recentText, STORM_KEYWORDS)) return "storm";
  if (includesAny(recentText, PHASE_KEYWORDS.dawn)) return "dawn";
  if (includesAny(recentText, PHASE_KEYWORDS.recovering)) return "recovering";
  if (includesAny(recentText, PHASE_KEYWORDS.stabilizing)) return "stabilizing";

  return null;
}
