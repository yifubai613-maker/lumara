import type { IntentType } from "@/lib/types";

/*
  关键词意图检测说明：
  1. 先本地关键词快速判断（零成本、低延迟）。
  2. 命中率不足再交给模型接口做补充识别。
  3. 词条只负责高置信触发，模糊表达交给 /api/intent。
*/
const CRISIS_KEYWORDS = ["不想活了", "想死", "活不下去", "去死", "自杀", "结束生命", "我不想存在", "消失算了"];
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
const ABYSS_KEYWORDS = [
  "想发疯",
  "受不了了",
  "要崩了",
  "想骂他",
  "想骂她",
  "手痒",
  "忍不住",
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
];
const END_KEYWORDS = ["我去睡了", "好多了", "谢谢", "先这样", "差不多了", "我要走了", "可以了", "我先下了"];

export function quickIntentCheck(input: string): IntentType {
  const text = input.trim();

  if (CRISIS_KEYWORDS.some((item) => text.includes(item))) return "crisis";
  if (INTERRUPT_KEYWORDS.some((item) => text.includes(item))) return "interrupt";
  if (ABYSS_KEYWORDS.some((item) => text.includes(item))) return "abyss";
  if (SELF_DOUBT_KEYWORDS.some((item) => text.includes(item))) return "spotlight";
  if (END_KEYWORDS.some((item) => text.includes(item))) return "end";

  return "none";
}
