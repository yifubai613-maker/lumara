# -*- coding: utf-8 -*-
"""把留存真实对话转换成待复核评测样本。

流程：
1. 读取 data/conversations/*.jsonl（/api/log-session 写入）
2. 对每条会话的每个用户消息，生成候选样本：
   - current_user_utterance：该条用户消息
   - conversation_context：前一轮上下文（截断）
   - gold 字段留空，review_status=pending，等人工复核
3. 输出 data/pending/pending-samples.json（真实对话，不入库）

之后用 `python tools/eval_semantic_samples.py --file data/pending/pending-samples.json`
跑系统判断（judged 模式），人工参考判断结果补 gold 后并入评测集。
"""
from __future__ import annotations

import json
import hashlib
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONV_DIR = ROOT / "data" / "conversations"
PENDING_DIR = ROOT / "data" / "pending"
OUT = PENDING_DIR / "pending-samples.json"

MIN_UTTERANCE_LEN = 2
MAX_CONTEXT_LEN = 120


def load_conversations() -> list[dict]:
    convs: list[dict] = []
    if not CONV_DIR.exists():
        return convs
    for f in sorted(CONV_DIR.glob("*.jsonl")):
        for line in f.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                convs.append(json.loads(line))
            except json.JSONDecodeError:
                continue
    return convs


def build_context(messages: list[dict], idx: int) -> str:
    """取用户消息前一轮上下文：前一条助手 + 前一条用户。"""
    parts: list[str] = []
    j = idx - 1
    while j >= 0 and len(parts) < 2:
        m = messages[j]
        if not isinstance(m, dict):
            j -= 1
            continue
        role = m.get("role")
        content = str(m.get("content") or "").strip()
        if role in ("user", "assistant") and content:
            label = "用户" if role == "user" else "Lumara"
            parts.insert(0, f"{label}：{content[:MAX_CONTEXT_LEN]}")
        j -= 1
    return "；".join(parts)[:240]


def main() -> None:
    convs = load_conversations()
    if not convs:
        print("未找到留存对话（data/conversations/ 为空）")
        return

    samples: list[dict] = []
    seen: set[str] = set()
    seq = 0
    today = datetime.now().strftime("%Y%m%d")

    for conv in convs:
        messages = conv.get("messages") or []
        if not isinstance(messages, list):
            continue
        for idx, m in enumerate(messages):
            if not isinstance(m, dict):
                continue
            if m.get("role") != "user":
                continue
            utt = str(m.get("content") or "").strip()
            if len(utt) < MIN_UTTERANCE_LEN or len(utt) > 800:
                continue
            ctx = build_context(messages, idx)
            key = hashlib.sha1(f"{utt}|{ctx}".encode("utf-8")).hexdigest()
            if key in seen:
                continue
            seen.add(key)
            seq += 1
            samples.append(
                {
                    "sample_id": f"real-{today}-{seq:03d}",
                    "sample_type": "realcase",
                    "data_source": "real-user",
                    "phase_order": "",
                    "main_stage": "",
                    "secondary_stage": "",
                    "scene": "chat",
                    "conversation_context": ctx,
                    "current_user_utterance": utt,
                    "context_summary": "",
                    "gold_intent": "",
                    "gold_emotion_phase": "",
                    "should_trigger": "",
                    "target_scene": "",
                    "target_action": "",
                    "trigger_strength": "",
                    "evidence": "",
                    "negative_notes": "",
                    "label_confidence": "",
                    "notes": "真实对话留存待复核",
                    "review_status": "pending",
                    "source_session": conv.get("sessionId", ""),
                    "logged_at": conv.get("loggedAt", ""),
                }
            )

    if not samples:
        print("没有可转换的用户消息")
        return

    PENDING_DIR.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(samples, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"从 {len(convs)} 条会话提取 {len(samples)} 条待复核样本 -> {OUT}")
    stage_count: dict[str, int] = {}
    for s in samples:
        stage_count[s["main_stage"] or "(未分阶段)"] = stage_count.get(s["main_stage"] or "(未分阶段)", 0) + 1
    print("阶段分布（待人工复核后填写）:", stage_count)


if __name__ == "__main__":
    main()
