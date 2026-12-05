# -*- coding: utf-8 -*-
"""语义样本评测 / 判断脚本。

两种模式：
1. 评测模式（样本有 gold_intent）：逐条调用 /api/intent 与 /api/emotion-phase，
   对比 gold 标签，输出准确率与明细。
2. judge 模式（样本无 gold_intent，如真实对话待复核样本）：只记录系统判断
   （本地规则 + 模型兜底），把 judged_* 字段回写到样本文件，供人工标注参考。

用法（先启动 `npm run dev`）：
    python tools/eval_semantic_samples.py                      # 评测默认评测集
    python tools/eval_semantic_samples.py --file data/pending/pending-samples.json
"""
from __future__ import annotations

import argparse
import json
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SAMPLES_JSON = ROOT / "outputs/eval/samples.json"
EVAL_DIR = ROOT / "outputs/eval"
BASE_URL = "http://localhost:3000"
API_TIMEOUT = 25


def call_api(path: str, payload: dict, timeout: int = API_TIMEOUT) -> dict:
    """调用本地 Next.js API 路由，返回 JSON。"""
    req = urllib.request.Request(
        BASE_URL + path,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def phase_match(pred, gold) -> bool:
    """宽松匹配：gold 可能是“storm 或 stabilizing”这类复合标签。"""
    if not pred or not gold:
        return pred == gold
    candidates = [g.strip() for g in str(gold).split("或")]
    return pred in candidates


def intent_hit(pred_intent, gold_intent) -> bool:
    return pred_intent == gold_intent


def eval_one(sample: dict) -> dict:
    uid = str(sample.get("sample_id") or "?")
    utterance = (sample.get("current_user_utterance") or "").strip()
    result: dict = {"sample_id": uid, "utterance": utterance}
    if not utterance:
        result["error"] = "no utterance"
        return result

    # /api/intent：本地规则优先，未命中走 DeepSeek 分类
    try:
        intent_resp = call_api("/api/intent", {"message": utterance})
        result["intent"] = intent_resp.get("intent")
        result["confidence"] = intent_resp.get("confidence")
        insight = intent_resp.get("insight") or {}
        result["stage"] = insight.get("stage")
        result["intensity"] = insight.get("intensity")
    except Exception as exc:
        result["intent_error"] = str(exc)

    # /api/emotion-phase：单句作为最近一轮消息
    try:
        msgs = [
            {"id": f"eval-{uid}", "role": "user", "content": utterance, "timestamp": 0}
        ]
        phase_resp = call_api("/api/emotion-phase", {"recentMessages": msgs})
        result["phase"] = phase_resp.get("phase")
        result["phase_confidence"] = phase_resp.get("confidence")
    except Exception as exc:
        result["phase_error"] = str(exc)

    return result


def write_judged_report(judged: list[dict], out_md: Path) -> None:
    lines = [
        "# 真实对话系统判断记录（judged）",
        "",
        f"- 条数：{len(judged)}",
        "- 说明：以下判断由当前系统（本地规则 + 模型兜底）给出，gold 待人工标注；",
        "  人工复核后可把样本并入评测集。",
        "",
        "| 样本 | 用户消息 | 上下文 | intent | 置信度 | phase | 阶段 |",
        "|---|---|---|---|---|---|---|",
    ]
    for r in judged:
        ctx = (r.get("conversation_context") or "")[:80]
        lines.append(
            f"| {r['sample_id']} | {r['utterance'][:40]} | {ctx} | "
            f"{r.get('intent') or '-'} | {r.get('confidence') or '-'} | "
            f"{r.get('phase') or '-'} | {r.get('stage') or '-'} |"
        )
    out_md.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="语义样本评测 / 判断")
    parser.add_argument("--file", default=None, help="样本文件路径（默认 outputs/eval/samples.json）")
    parser.add_argument("--tag", default=None, help="输出文件标签（默认按日期）")
    args = parser.parse_args()

    sample_file = Path(args.file) if args.file else SAMPLES_JSON
    samples = json.loads(sample_file.read_text(encoding="utf-8"))
    tag = args.tag or datetime.now().strftime("%Y%m%d-%H%M%S")
    print(f"加载样本 {len(samples)} 条（{sample_file}），开始评测…")

    EVAL_DIR.mkdir(parents=True, exist_ok=True)
    results: list[dict] = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        futures = {pool.submit(eval_one, s): s for s in samples}
        for fut in as_completed(futures):
            s = futures[fut]
            try:
                r = fut.result()
            except Exception as exc:
                r = {"sample_id": str(s.get("sample_id")), "error": str(exc)}
            r["gold_intent"] = s.get("gold_intent")
            r["gold_phase"] = s.get("gold_emotion_phase")
            r["should_trigger"] = s.get("should_trigger")
            r["target_scene"] = s.get("target_scene")
            r["sample_type"] = s.get("sample_type")
            r["main_stage"] = s.get("main_stage")
            r["conversation_context"] = s.get("conversation_context")
            results.append(r)

    results.sort(key=lambda r: str(r.get("sample_id")))
    scored = [r for r in results if r.get("gold_intent")]
    judged = [r for r in results if not r.get("gold_intent")]

    # ---- judge 模式：回写判断到样本文件 ----
    if judged:
        judged_map = {r["sample_id"]: r for r in judged}
        now = datetime.now().isoformat(timespec="seconds")
        for s in samples:
            j = judged_map.get(str(s.get("sample_id")))
            if not j:
                continue
            s["judged_intent"] = j.get("intent", "")
            s["judged_confidence"] = j.get("confidence", "")
            s["judged_phase"] = j.get("phase", "")
            s["judged_phase_confidence"] = j.get("phase_confidence", "")
            s["judged_stage"] = j.get("stage", "")
            s["judged_intensity"] = j.get("intensity", "")
            s["judged_at"] = now
        sample_file.write_text(json.dumps(samples, ensure_ascii=False, indent=2), encoding="utf-8")
        judged_md = EVAL_DIR / f"{tag}-judged.md"
        write_judged_report(judged, judged_md)
        print(f"judge 模式：{len(judged)} 条判断已写回 {sample_file}")
        print(f"判断记录: {judged_md}")

    # ---- 评测模式：统计准确率 ----
    if scored:
        intent_scored = [r for r in scored if "intent" in r]
        phase_scored = [r for r in scored if "phase" in r]
        intent_ok = [r for r in intent_scored if intent_hit(r["intent"], r["gold_intent"])]
        phase_ok = [r for r in phase_scored if phase_match(r["phase"], r["gold_phase"])]

        summary = {
            "timestamp": datetime.now().isoformat(timespec="seconds"),
            "total": len(scored),
            "intent_scored": len(intent_scored),
            "intent_accuracy": round(len(intent_ok) / len(intent_scored), 3) if intent_scored else None,
            "phase_scored": len(phase_scored),
            "phase_accuracy": round(len(phase_ok) / len(phase_scored), 3) if phase_scored else None,
        }

        by_type: dict[str, dict] = {}
        for r in scored:
            t = str(r.get("sample_type") or "?")
            g = by_type.setdefault(t, {"total": 0, "intent_ok": 0, "phase_ok": 0})
            g["total"] += 1
            if "intent" in r and intent_hit(r["intent"], r["gold_intent"]):
                g["intent_ok"] += 1
            if "phase" in r and phase_match(r["phase"], r["gold_phase"]):
                g["phase_ok"] += 1
        summary["by_sample_type"] = by_type

        out_json = EVAL_DIR / f"{tag}-semantic-eval.json"
        out_md = EVAL_DIR / f"{tag}-semantic-eval.md"
        out_json.write_text(
            json.dumps({"summary": summary, "results": scored}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

        lines = [
            f"# 语义识别评测报告（{tag}）",
            "",
            f"- 样本数：{len(scored)}",
            f"- 接口：`/api/intent`（本地规则 + DeepSeek 兜底）、`/api/emotion-phase`（DeepSeek）",
            f"- intent 准确率：**{summary['intent_accuracy']}**（{len(intent_ok)}/{len(intent_scored)}）",
            f"- phase 准确率：**{summary['phase_accuracy']}**（{len(phase_ok)}/{len(phase_scored)}）",
            "",
            "## 按样本类型",
            "",
            "| 类型 | 条数 | intent 命中 | phase 命中 |",
            "|---|---|---|---|",
        ]
        for t, g in sorted(by_type.items()):
            lines.append(f"| {t} | {g['total']} | {g['intent_ok']} | {g['phase_ok']} |")
        lines += ["", "## 逐条明细", ""]
        lines.append("| 样本 | 类型 | gold_intent | 实际 intent | 命中 | gold_phase | 实际 phase | 命中 |")
        lines.append("|---|---|---|---|---|---|---|---|")
        for r in scored:
            i_hit = "✓" if "intent" in r and intent_hit(r["intent"], r["gold_intent"]) else "✗"
            p_hit = "✓" if "phase" in r and phase_match(r["phase"], r["gold_phase"]) else "✗"
            lines.append(
                f"| {r['sample_id']} | {r.get('sample_type') or '-'} | "
                f"{r.get('gold_intent') or '-'} | {r.get('intent') or '-'} | {i_hit} | "
                f"{r.get('gold_phase') or '-'} | {r.get('phase') or '-'} | {p_hit} |"
            )
        lines += ["", "## 错误明细", ""]
        for r in scored:
            issues = []
            if "intent" in r and not intent_hit(r["intent"], r["gold_intent"]):
                issues.append(f"intent 判为 {r['intent']}（期望 {r['gold_intent']}）")
            if "phase" in r and not phase_match(r["phase"], r["gold_phase"]):
                issues.append(f"phase 判为 {r['phase']}（期望 {r['gold_phase']}）")
            if "intent_error" in r:
                issues.append(f"intent 接口错误：{r['intent_error'][:80]}")
            if "phase_error" in r:
                issues.append(f"phase 接口错误：{r['phase_error'][:80]}")
            if issues:
                lines.append(f"- **{r['sample_id']}**（{r.get('sample_type')}）：{'；'.join(issues)}")
                lines.append(f"  - 输入：{r['utterance'][:60]}")

        out_md.write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"intent 准确率: {summary['intent_accuracy']} ({len(intent_ok)}/{len(intent_scored)})")
        print(f"phase  准确率: {summary['phase_accuracy']} ({len(phase_ok)}/{len(phase_scored)})")
        print(f"报告已写入: {out_md}")
        print(f"明细已写入: {out_json}")


if __name__ == "__main__":
    main()
