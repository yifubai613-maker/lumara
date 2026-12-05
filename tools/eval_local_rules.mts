// 本地规则层评测：直接执行 lib/ 里的真实识别逻辑，对比样本表 gold 标签。
// 依赖：outputs/eval/samples.json（由 tools/export_samples_json.py 导出）
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { detectCrisisLevel, detectLocalEmotionPhase, quickIntentCheck } from "./lib/intentDetector.ts";
import { analyzeConversationTurn } from "./lib/conversationInsight.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const samplesPath = join(root, "outputs", "eval", "samples.json");
const outJson = join(root, "outputs", "eval", "2026-08-03-local-rules.json");
const outMd = join(root, "outputs", "eval", "2026-08-03-local-rules.md");

type Sample = Record<string, string>;

function phaseHit(pred: string | null, gold: string): boolean {
  if (!pred || !gold) return pred === gold;
  return gold.split("或").map((s) => s.trim()).includes(pred);
}

function main() {
  const samples = JSON.parse(readFileSync(samplesPath, "utf-8")) as Sample[];
  const results = samples.map((s) => {
    const utterance = (s.current_user_utterance || "").trim();
    const goldIntent = s.gold_intent || "";
    const goldPhase = s.gold_emotion_phase || "";
    const localIntent = quickIntentCheck(utterance);
    const crisis = detectCrisisLevel(utterance);
    const insight = analyzeConversationTurn(utterance);
    const localPhase = detectLocalEmotionPhase([
      { id: "eval", role: "user", content: utterance, timestamp: 0 },
    ]);
    return {
      sample_id: s.sample_id,
      sample_type: s.sample_type,
      main_stage: s.main_stage,
      should_trigger: s.should_trigger,
      target_scene: s.target_scene,
      utterance,
      gold_intent: goldIntent,
      gold_phase: goldPhase,
      local_intent: localIntent,
      crisis_level: crisis,
      stage: insight.stage,
      intensity: insight.intensity,
      local_phase: localPhase,
      intent_hit: localIntent === goldIntent,
      phase_hit: phaseHit(localPhase, goldPhase),
    };
  });

  const scored = results;
  const intentOk = scored.filter((r) => r.intent_hit).length;
  const phaseOk = scored.filter((r) => r.phase_hit).length;
  const byType = new Map<string, { total: number; intentOk: number; phaseOk: number }>();
  for (const r of scored) {
    const t = r.sample_type || "?";
    const g = byType.get(t) ?? { total: 0, intentOk: 0, phaseOk: 0 };
    g.total += 1;
    if (r.intent_hit) g.intentOk += 1;
    if (r.phase_hit) g.phaseOk += 1;
    byType.set(t, g);
  }

  const summary = {
    mode: "local-rules-only",
    total: scored.length,
    intent_accuracy: +(intentOk / scored.length).toFixed(3),
    phase_accuracy: +(phaseOk / scored.length).toFixed(3),
    intent_ok: intentOk,
    phase_ok: phaseOk,
    by_sample_type: Object.fromEntries(byType),
  };

  const md: string[] = [
    "# 本地规则层评测报告（2026-08-03）",
    "",
    "- 评测对象：`lib/intentDetector.ts` + `lib/conversationInsight.ts`（不调用模型，不依赖 API key）",
    `- 样本数：${scored.length}`,
    `- intent 准确率：**${summary.intent_accuracy}**（${intentOk}/${scored.length}）`,
    `- phase 准确率：**${summary.phase_accuracy}**（${phaseOk}/${scored.length}，注意本地层没有 storm 关键词，预期偏低）`,
    "",
    "## 按样本类型",
    "",
    "| 类型 | 条数 | intent 命中 | phase 命中 |",
    "|---|---|---|---|",
    ...[...byType.entries()].map(
      ([t, g]) => `| ${t} | ${g.total} | ${g.intentOk} | ${g.phaseOk} |`,
    ),
    "",
    "## 逐条明细",
    "",
    "| 样本 | 类型 | 主阶段 | gold_intent | 本地 intent | 命中 | gold_phase | 本地 phase | 命中 | 推断 stage |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...scored.map(
      (r) =>
        `| ${r.sample_id} | ${r.sample_type} | ${r.main_stage} | ${r.gold_intent || "-"} | ${r.local_intent || "-"} | ${r.intent_hit ? "✓" : "✗"} | ${r.gold_phase || "-"} | ${r.local_phase || "-"} | ${r.phase_hit ? "✓" : "✗"} | ${r.stage || "-"} |`,
    ),
    "",
    "## 错误明细",
    "",
    ...scored.flatMap((r) => {
      const issues: string[] = [];
      if (!r.intent_hit) issues.push(`intent 判为 ${r.local_intent || "none"}（期望 ${r.gold_intent || "-"}）`);
      if (!r.phase_hit) issues.push(`phase 判为 ${r.local_phase || "null"}（期望 ${r.gold_phase || "-"}）`);
      if (issues.length === 0) return [];
      return [`- **${r.sample_id}**（${r.sample_type}）：${issues.join("；")}`, `  - 输入：${r.utterance.slice(0, 60)}`];
    }),
  ];

  mkdirSync(join(root, "outputs", "eval"), { recursive: true });
  writeFileSync(outJson, JSON.stringify({ summary, results: scored }, null, 2), "utf-8");
  writeFileSync(outMd, md.join("\n") + "\n", "utf-8");
  console.log(`本地规则 intent 准确率: ${summary.intent_accuracy} (${intentOk}/${scored.length})`);
  console.log(`本地规则 phase  准确率: ${summary.phase_accuracy} (${phaseOk}/${scored.length})`);
  console.log(`报告: ${outMd}`);
}

main();
