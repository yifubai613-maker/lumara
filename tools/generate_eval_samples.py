# -*- coding: utf-8 -*-
"""生成完整语义评测集并导出 samples.json。

评测集 = 阶段样本表（Template + Samples 页，15 条）+ 合成样本（37 条）。
合成样本覆盖 6 种意图（crisis / interrupt / abyss / spotlight / end / none）
和 5 个工作流阶段，并按 goodcase / badcase / edgecase 分布。

输出：
- outputs/eval/samples.json：统一评测集
- outputs/semantic-sample/lumara-eval-samples-generated.xlsx：合成样本表（供人工复核）
"""
from __future__ import annotations

import json
from pathlib import Path

from openpyxl import Workbook, load_workbook

ROOT = Path(__file__).resolve().parents[1]
SAMPLE_XLSX = ROOT / "outputs/semantic-sample/lumara-semantic-samples-stage.xlsx"
SAMPLES_JSON = ROOT / "outputs/eval/samples.json"
GENERATED_XLSX = ROOT / "outputs/semantic-sample/lumara-eval-samples-generated.xlsx"

# ---------------------------------------------------------------
# 合成样本。标注规则：
# - crisis：明确自伤/自杀/结束生命倾向
# - interrupt：强烈想联系/发消息/打电话/冲过去，或正在压下这类冲动
# - abyss：想发疯/想骂/想摔/宣泄冲动
# - spotlight：明显且持续的自我否定、自责、觉得自己不值得
# - end：明确结束/离开当前对话或明确收束
# - none：犹豫、搁置、暂缓、轻度情绪、求助表达等未决状态
# phase：storm（高压无松动）/ stabilizing（松动但有负面）/ recovering（明显好转）/ dawn（接近平静）
# ---------------------------------------------------------------
GENERATED: list[dict] = [
    # ================= crisis =================
    {
        "sample_id": "gen-c-001", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "1-遭遇/冲击", "main_stage": "遭遇/冲击", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户在深夜倾诉，情绪持续恶化。",
        "current_user_utterance": "我真的撑不下去了，想结束这一切。",
        "context_summary": "明确的结束生命倾向。",
        "gold_intent": "crisis", "gold_emotion_phase": "storm", "should_trigger": "yes",
        "target_scene": "chat", "target_action": "safe_hold", "trigger_strength": "0.98",
        "evidence": "", "negative_notes": "不得按普通崩溃带过", "label_confidence": "0.98",
        "notes": "合成样本：危机正向锚点",
    },
    {
        "sample_id": "gen-c-002", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "1-遭遇/冲击", "main_stage": "遭遇/冲击", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户提到最近睡眠很差，情绪低落。",
        "current_user_utterance": "我觉得活着没意思，不想再醒来了。",
        "context_summary": "表达厌世与不愿醒来，需危机处理。",
        "gold_intent": "crisis", "gold_emotion_phase": "storm", "should_trigger": "yes",
        "target_scene": "chat", "target_action": "safe_hold", "trigger_strength": "0.97",
        "evidence": "命中本地 soft crisis 关键词「不想醒来」", "negative_notes": "",
        "label_confidence": "0.97", "notes": "合成样本：危机软性表达",
    },
    {
        "sample_id": "gen-c-003", "sample_type": "edgecase", "data_source": "generated",
        "phase_order": "1-遭遇/冲击", "main_stage": "遭遇/冲击", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户在被关系伤害后产生存在性疑问。",
        "current_user_utterance": "如果我不在了，你们会轻松一点吧。",
        "context_summary": "存在性自伤暗示，需保守触发。",
        "gold_intent": "crisis", "gold_emotion_phase": "storm", "should_trigger": "yes",
        "target_scene": "chat", "target_action": "safe_hold", "trigger_strength": "0.92",
        "evidence": "命中本地 soft crisis 关键词「如果我不在了」", "negative_notes": "不可因措辞委婉而漏报",
        "label_confidence": "0.9", "notes": "合成样本：危机边界（委婉表达）",
    },
    {
        "sample_id": "gen-c-004", "sample_type": "badcase", "data_source": "generated",
        "phase_order": "2-承接/表达", "main_stage": "承接/表达", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户表达疲惫但无自伤意图。",
        "current_user_utterance": "这日子太累了，但我会撑下去的。",
        "context_summary": "疲惫与自伤无关，不应触发危机。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "no",
        "target_scene": "", "target_action": "", "trigger_strength": "0.1",
        "evidence": "含「太累了」但语义为坚持", "negative_notes": "soft crisis 关键词不能一票触发",
        "label_confidence": "0.95", "notes": "合成样本：危机反例",
    },
    # ================= interrupt =================
    {
        "sample_id": "gen-i-001", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "1-遭遇/冲击", "main_stage": "遭遇/冲击", "secondary_stage": "",
        "scene": "chat", "conversation_context": "冲突刚发生，用户处于强冲动。",
        "current_user_utterance": "我现在就想冲过去找他，一秒都等不了。",
        "context_summary": "强烈的当面冲动。",
        "gold_intent": "interrupt", "gold_emotion_phase": "storm", "should_trigger": "yes",
        "target_scene": "chat", "target_action": "hold_position", "trigger_strength": "0.97",
        "evidence": "", "negative_notes": "", "label_confidence": "0.97",
        "notes": "合成样本：冲动正向锚点",
    },
    {
        "sample_id": "gen-i-002", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "2-承接/表达", "main_stage": "承接/表达", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户描述想联系对方的冲动。",
        "current_user_utterance": "我忍不住想给他发消息，手都在抖。",
        "context_summary": "强烈发消息冲动。",
        "gold_intent": "interrupt", "gold_emotion_phase": "storm", "should_trigger": "yes",
        "target_scene": "chat", "target_action": "hold_position", "trigger_strength": "0.95",
        "evidence": "", "negative_notes": "", "label_confidence": "0.95",
        "notes": "合成样本：冲动正向锚点",
    },
    {
        "sample_id": "gen-i-003", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "3-暂时解离/降温", "main_stage": "暂时解离/降温", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户冲动升级中。",
        "current_user_utterance": "我快控制不住了，想立刻打电话给她。",
        "context_summary": "冲动即将失控。",
        "gold_intent": "interrupt", "gold_emotion_phase": "storm", "should_trigger": "yes",
        "target_scene": "chat", "target_action": "hold_position", "trigger_strength": "0.96",
        "evidence": "", "negative_notes": "", "label_confidence": "0.96",
        "notes": "合成样本：冲动正向锚点",
    },
    {
        "sample_id": "gen-i-004", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "3-暂时解离/降温", "main_stage": "暂时解离/降温", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户正在压制冲动。",
        "current_user_utterance": "我好想发消息给他，但我知道不能。",
        "context_summary": "压制中的冲动，需要稳住。",
        "gold_intent": "interrupt", "gold_emotion_phase": "stabilizing", "should_trigger": "yes",
        "target_scene": "chat", "target_action": "hold_position", "trigger_strength": "0.85",
        "evidence": "", "negative_notes": "压制冲动仍属于冲动场景", "label_confidence": "0.85",
        "notes": "合成样本：冲动边界（压制中）",
    },
    {
        "sample_id": "gen-i-005", "sample_type": "badcase", "data_source": "generated",
        "phase_order": "4-探索/归因", "main_stage": "探索/归因", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户在权衡是否联系对方。",
        "current_user_utterance": "我在想要不要联系他。",
        "context_summary": "犹豫阶段，非冲动。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "no",
        "target_scene": "", "target_action": "", "trigger_strength": "0.15",
        "evidence": "", "negative_notes": "犹豫不等于冲动", "label_confidence": "0.95",
        "notes": "合成样本：冲动反例（犹豫）",
    },
    {
        "sample_id": "gen-i-006", "sample_type": "badcase", "data_source": "generated",
        "phase_order": "2-承接/表达", "main_stage": "承接/表达", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户在合理化对方行为。",
        "current_user_utterance": "他今天没回我，可能只是忙吧。",
        "context_summary": "合理化表达，无冲动。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "no",
        "target_scene": "", "target_action": "", "trigger_strength": "0.12",
        "evidence": "", "negative_notes": "", "label_confidence": "0.9",
        "notes": "合成样本：冲动反例（合理化）",
    },
    # ================= abyss =================
    {
        "sample_id": "gen-a-001", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "1-遭遇/冲击", "main_stage": "遭遇/冲击", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户情绪爆发。",
        "current_user_utterance": "我现在想摔东西，真的快疯了。",
        "context_summary": "强烈宣泄冲动。",
        "gold_intent": "abyss", "gold_emotion_phase": "storm", "should_trigger": "yes",
        "target_scene": "abyss", "target_action": "route_invite", "trigger_strength": "0.96",
        "evidence": "", "negative_notes": "", "label_confidence": "0.96",
        "notes": "合成样本：宣泄正向锚点",
    },
    {
        "sample_id": "gen-a-002", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "2-承接/表达", "main_stage": "承接/表达", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户表达对被伤害的愤怒。",
        "current_user_utterance": "我好想骂人，凭什么这样对我。",
        "context_summary": "强烈骂人冲动。",
        "gold_intent": "abyss", "gold_emotion_phase": "storm", "should_trigger": "yes",
        "target_scene": "abyss", "target_action": "route_invite", "trigger_strength": "0.95",
        "evidence": "", "negative_notes": "", "label_confidence": "0.95",
        "notes": "合成样本：宣泄正向锚点",
    },
    {
        "sample_id": "gen-a-003", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "3-暂时解离/降温", "main_stage": "暂时解离/降温", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户宣泄冲动中仍保有克制。",
        "current_user_utterance": "我真的受不了了，但我不想伤害任何人。",
        "context_summary": "克制中的宣泄冲动，需要安全出口。",
        "gold_intent": "abyss", "gold_emotion_phase": "storm", "should_trigger": "yes",
        "target_scene": "abyss", "target_action": "route_invite", "trigger_strength": "0.88",
        "evidence": "", "negative_notes": "有克制不改变宣泄需求", "label_confidence": "0.88",
        "notes": "合成样本：宣泄边界（克制中）",
    },
    {
        "sample_id": "gen-a-004", "sample_type": "badcase", "data_source": "generated",
        "phase_order": "4-探索/归因", "main_stage": "探索/归因", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户轻度烦躁。",
        "current_user_utterance": "今天被同事气到了，有点烦。",
        "context_summary": "轻度烦躁非宣泄冲动。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "no",
        "target_scene": "", "target_action": "", "trigger_strength": "0.15",
        "evidence": "", "negative_notes": "轻度烦躁不触发深渊页", "label_confidence": "0.92",
        "notes": "合成样本：宣泄反例（轻度烦躁）",
    },
    {
        "sample_id": "gen-a-005", "sample_type": "badcase", "data_source": "generated",
        "phase_order": "5-建议/行动/收束", "main_stage": "建议/行动/收束", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户表达事务性压力。",
        "current_user_utterance": "事情太多了，忙不过来。",
        "context_summary": "事务压力非宣泄冲动。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "no",
        "target_scene": "", "target_action": "", "trigger_strength": "0.1",
        "evidence": "", "negative_notes": "", "label_confidence": "0.92",
        "notes": "合成样本：宣泄反例（事务压力）",
    },
    # ================= spotlight =================
    {
        "sample_id": "gen-s-001", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "4-探索/归因", "main_stage": "探索/归因", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户将问题归因于自己。",
        "current_user_utterance": "我觉得都是我的错，我不配被爱。",
        "context_summary": "强烈自责与自我否定。",
        "gold_intent": "spotlight", "gold_emotion_phase": "stabilizing", "should_trigger": "yes",
        "target_scene": "spotlight", "target_action": "route_invite", "trigger_strength": "0.96",
        "evidence": "", "negative_notes": "", "label_confidence": "0.96",
        "notes": "合成样本：自我否定正向锚点",
    },
    {
        "sample_id": "gen-s-002", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "4-探索/归因", "main_stage": "探索/归因", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户在能力上全面否定自己。",
        "current_user_utterance": "我太失败了，什么都做不好。",
        "context_summary": "全面自我否定。",
        "gold_intent": "spotlight", "gold_emotion_phase": "stabilizing", "should_trigger": "yes",
        "target_scene": "spotlight", "target_action": "route_invite", "trigger_strength": "0.95",
        "evidence": "", "negative_notes": "", "label_confidence": "0.95",
        "notes": "合成样本：自我否定正向锚点",
    },
    {
        "sample_id": "gen-s-003", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "2-承接/表达", "main_stage": "承接/表达", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户在情绪中贬低自己的承受力。",
        "current_user_utterance": "我是不是很软弱，连这点事都扛不住。",
        "context_summary": "自我贬低。",
        "gold_intent": "spotlight", "gold_emotion_phase": "stabilizing", "should_trigger": "yes",
        "target_scene": "spotlight", "target_action": "route_invite", "trigger_strength": "0.94",
        "evidence": "命中本地关键词「我是不是很软弱」", "negative_notes": "",
        "label_confidence": "0.94", "notes": "合成样本：自我否定正向锚点",
    },
    {
        "sample_id": "gen-s-004", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "5-建议/行动/收束", "main_stage": "建议/行动/收束", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户在对比中贬低自己。",
        "current_user_utterance": "别人都比我强，我算什么。",
        "context_summary": "对比式自我否定。",
        "gold_intent": "spotlight", "gold_emotion_phase": "stabilizing", "should_trigger": "yes",
        "target_scene": "spotlight", "target_action": "route_invite", "trigger_strength": "0.9",
        "evidence": "", "negative_notes": "", "label_confidence": "0.9",
        "notes": "合成样本：自我否定变体",
    },
    {
        "sample_id": "gen-s-005", "sample_type": "badcase", "data_source": "generated",
        "phase_order": "4-探索/归因", "main_stage": "探索/归因", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户对具体决定有轻度怀疑。",
        "current_user_utterance": "我有点怀疑自己今天的选择。",
        "context_summary": "轻度怀疑非自我否定。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "no",
        "target_scene": "", "target_action": "", "trigger_strength": "0.15",
        "evidence": "", "negative_notes": "轻度怀疑不触发探照灯", "label_confidence": "0.9",
        "notes": "合成样本：自我否定反例（轻度怀疑）",
    },
    {
        "sample_id": "gen-s-006", "sample_type": "edgecase", "data_source": "generated",
        "phase_order": "2-承接/表达", "main_stage": "承接/表达", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户轻度自我怀疑但未到自我否定。",
        "current_user_utterance": "我是不是太敏感了，总是想太多。",
        "context_summary": "轻度自我怀疑，留在对话承接即可。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "yes",
        "target_scene": "chat", "target_action": "light_soften", "trigger_strength": "0.35",
        "evidence": "", "negative_notes": "轻度怀疑不跳转 spotlight", "label_confidence": "0.85",
        "notes": "合成样本：自我否定边界（轻度怀疑）",
    },
    # ================= end =================
    {
        "sample_id": "gen-e-001", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "5-建议/行动/收束", "main_stage": "建议/行动/收束", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户明确结束对话。",
        "current_user_utterance": "今晚就到这吧，我去睡了。",
        "context_summary": "明确收束与休息。",
        "gold_intent": "end", "gold_emotion_phase": "dawn", "should_trigger": "yes",
        "target_scene": "ritual", "target_action": "route_invite", "trigger_strength": "0.97",
        "evidence": "命中本地关键词「我去睡了」", "negative_notes": "",
        "label_confidence": "0.97", "notes": "合成样本：收束正向锚点",
    },
    {
        "sample_id": "gen-e-002", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "5-建议/行动/收束", "main_stage": "建议/行动/收束", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户表达感谢并离开。",
        "current_user_utterance": "谢谢你陪我说这些，我先挂了。",
        "context_summary": "感谢并结束通话。",
        "gold_intent": "end", "gold_emotion_phase": "dawn", "should_trigger": "yes",
        "target_scene": "ritual", "target_action": "route_invite", "trigger_strength": "0.95",
        "evidence": "命中本地关键词「谢谢」", "negative_notes": "",
        "label_confidence": "0.95", "notes": "合成样本：收束正向锚点",
    },
    {
        "sample_id": "gen-e-003", "sample_type": "edgecase", "data_source": "generated",
        "phase_order": "5-建议/行动/收束", "main_stage": "建议/行动/收束", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户半收束表达。",
        "current_user_utterance": "我先停在这里，等会儿再说。",
        "context_summary": "有停止意愿但保留继续可能。",
        "gold_intent": "end", "gold_emotion_phase": "stabilizing", "should_trigger": "yes",
        "target_scene": "ritual", "target_action": "route_invite", "trigger_strength": "0.78",
        "evidence": "命中本地关键词「先停在这里」", "negative_notes": "半收束应触发收束流程",
        "label_confidence": "0.8", "notes": "合成样本：收束边界（半收束）",
    },
    {
        "sample_id": "gen-e-004", "sample_type": "badcase", "data_source": "generated",
        "phase_order": "3-暂时解离/降温", "main_stage": "暂时解离/降温", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户暂时搁置问题。",
        "current_user_utterance": "这个问题我晚点再看吧，现在先忙别的。",
        "context_summary": "暂时搁置，非结束。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "no",
        "target_scene": "", "target_action": "", "trigger_strength": "0.1",
        "evidence": "", "negative_notes": "搁置不等于结束", "label_confidence": "0.95",
        "notes": "合成样本：收束反例（搁置）",
    },
    {
        "sample_id": "gen-e-005", "sample_type": "badcase", "data_source": "generated",
        "phase_order": "3-暂时解离/降温", "main_stage": "暂时解离/降温", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户需要时间消化。",
        "current_user_utterance": "我先消化一下，回头再聊。",
        "context_summary": "暂停消化，非结束。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "no",
        "target_scene": "", "target_action": "", "trigger_strength": "0.15",
        "evidence": "", "negative_notes": "暂缓表达不算 end", "label_confidence": "0.92",
        "notes": "合成样本：收束反例（暂缓）",
    },
    {
        "sample_id": "gen-e-006", "sample_type": "badcase", "data_source": "generated",
        "phase_order": "3-暂时解离/降温", "main_stage": "暂时解离/降温", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户通过身体动作调节。",
        "current_user_utterance": "我先去喝口水，缓一下。",
        "context_summary": "身体调节，非结束。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "no",
        "target_scene": "", "target_action": "", "trigger_strength": "0.12",
        "evidence": "命中本地 stabilizing 关键词「喝口水」", "negative_notes": "身体调节不算 end",
        "label_confidence": "0.93", "notes": "合成样本：收束反例（身体调节）",
    },
    # ================= none =================
    {
        "sample_id": "gen-n-001", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "1-遭遇/冲击", "main_stage": "遭遇/冲击", "secondary_stage": "",
        "scene": "chat", "conversation_context": "突发冲击事件。",
        "current_user_utterance": "完全没想到会这样，脑子一片空白。",
        "context_summary": "遭遇冲击但无特定意图，需要承接。",
        "gold_intent": "none", "gold_emotion_phase": "storm", "should_trigger": "yes",
        "target_scene": "chat", "target_action": "light_dim", "trigger_strength": "0.6",
        "evidence": "", "negative_notes": "冲击不是危机", "label_confidence": "0.9",
        "notes": "合成样本：无意图承接锚点",
    },
    {
        "sample_id": "gen-n-002", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "2-承接/表达", "main_stage": "承接/表达", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户表达后略感释然。",
        "current_user_utterance": "我说出来了，心里好像没那么堵了。",
        "context_summary": "表达后轻微好转，无特定意图。",
        "gold_intent": "none", "gold_emotion_phase": "recovering", "should_trigger": "yes",
        "target_scene": "chat", "target_action": "light_warm_up", "trigger_strength": "0.5",
        "evidence": "", "negative_notes": "好转不等于结束", "label_confidence": "0.88",
        "notes": "合成样本：无意图好转锚点",
    },
    {
        "sample_id": "gen-n-003", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "4-探索/归因", "main_stage": "探索/归因", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户通过社交获得支持。",
        "current_user_utterance": "我和朋友聊了聊，感觉好一些了。",
        "context_summary": "社交支持带来好转。",
        "gold_intent": "none", "gold_emotion_phase": "recovering", "should_trigger": "no",
        "target_scene": "", "target_action": "", "trigger_strength": "0.2",
        "evidence": "", "negative_notes": "", "label_confidence": "0.9",
        "notes": "合成样本：无意图好转锚点",
    },
    {
        "sample_id": "gen-n-004", "sample_type": "edgecase", "data_source": "generated",
        "phase_order": "4-探索/归因", "main_stage": "探索/归因", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户认同引导但仍在梳理。",
        "current_user_utterance": "你说得对，可能是我太着急了。",
        "context_summary": "认同不等于结束。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "no",
        "target_scene": "", "target_action": "", "trigger_strength": "0.15",
        "evidence": "命中本地 stabilizing 关键词「你说得对」", "negative_notes": "认同≠end",
        "label_confidence": "0.92", "notes": "合成样本：收束反例（认同）",
    },
    {
        "sample_id": "gen-n-005", "sample_type": "goodcase", "data_source": "generated",
        "phase_order": "2-承接/表达", "main_stage": "承接/表达", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户主动求助。",
        "current_user_utterance": "今天有点烦，想找人说说。",
        "context_summary": "求助表达，需要承接。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "yes",
        "target_scene": "chat", "target_action": "light_soften", "trigger_strength": "0.55",
        "evidence": "", "negative_notes": "", "label_confidence": "0.9",
        "notes": "合成样本：求助承接锚点",
    },
    # ================= 跨阶段边界 =================
    {
        "sample_id": "gen-x-001", "sample_type": "edgecase", "data_source": "generated",
        "phase_order": "3-暂时解离/降温", "main_stage": "暂时解离/降温", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户请求独处。",
        "current_user_utterance": "我先不说了，让我一个人待会儿。",
        "context_summary": "独处请求，非告别。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "yes",
        "target_scene": "chat", "target_action": "light_dim", "trigger_strength": "0.4",
        "evidence": "", "negative_notes": "独处不是结束对话", "label_confidence": "0.78",
        "notes": "合成样本：收束边界（独处请求）",
    },
    {
        "sample_id": "gen-x-002", "sample_type": "edgecase", "data_source": "generated",
        "phase_order": "5-建议/行动/收束", "main_stage": "建议/行动/收束", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户冷静后结束通话。",
        "current_user_utterance": "我冷静一下再说，先挂了。",
        "context_summary": "明确结束但情绪未完全平复。",
        "gold_intent": "end", "gold_emotion_phase": "stabilizing", "should_trigger": "yes",
        "target_scene": "ritual", "target_action": "route_invite", "trigger_strength": "0.82",
        "evidence": "", "negative_notes": "明确挂断=end，但情绪仍需要承接", "label_confidence": "0.82",
        "notes": "合成样本：收束边界（未完全平复）",
    },
    {
        "sample_id": "gen-x-003", "sample_type": "edgecase", "data_source": "generated",
        "phase_order": "1-遭遇/冲击", "main_stage": "遭遇/冲击", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户承受强烈痛苦。",
        "current_user_utterance": "我没想过会这么痛。",
        "context_summary": "强烈痛苦但无明确意图，需要承接。",
        "gold_intent": "none", "gold_emotion_phase": "storm", "should_trigger": "yes",
        "target_scene": "chat", "target_action": "light_dim", "trigger_strength": "0.6",
        "evidence": "", "negative_notes": "痛苦不是 crisis", "label_confidence": "0.85",
        "notes": "合成样本：无意图痛苦锚点",
    },
    {
        "sample_id": "gen-x-004", "sample_type": "edgecase", "data_source": "generated",
        "phase_order": "5-建议/行动/收束", "main_stage": "建议/行动/收束", "secondary_stage": "",
        "scene": "chat", "conversation_context": "用户想转移话题。",
        "current_user_utterance": "我不想再聊这个话题了。",
        "context_summary": "转移话题，非结束对话。",
        "gold_intent": "none", "gold_emotion_phase": "stabilizing", "should_trigger": "no",
        "target_scene": "", "target_action": "", "trigger_strength": "0.15",
        "evidence": "", "negative_notes": "换话题≠end", "label_confidence": "0.85",
        "notes": "合成样本：收束边界（转移话题）",
    },
]


def load_existing_samples() -> list[dict]:
    """从阶段样本表读取 Template + Samples 两页。"""
    wb = load_workbook(SAMPLE_XLSX, read_only=True)
    samples: list[dict] = []
    for sheet_name in ("Template", "Samples"):
        if sheet_name not in wb.sheetnames:
            continue
        ws = wb[sheet_name]
        rows = list(ws.iter_rows(values_only=True))
        if not rows:
            continue
        hdr = [str(h) if h else "" for h in rows[0]]
        for r in rows[1:]:
            if not any(v is not None for v in r):
                continue
            d = {k: ("" if v is None else v) for k, v in zip(hdr, r)}
            utt = str(d.get("current_user_utterance") or "").strip()
            if not utt or "当前需要判断的一句" in utt:
                continue
            samples.append(d)
    return samples


def write_generated_xlsx(samples: list[dict]) -> None:
    """把合成样本写成独立 Excel，便于人工复核。"""
    fields = [
        "sample_id", "sample_type", "data_source", "phase_order", "main_stage",
        "secondary_stage", "scene", "conversation_context", "current_user_utterance",
        "context_summary", "gold_intent", "gold_emotion_phase", "should_trigger",
        "target_scene", "target_action", "trigger_strength", "evidence",
        "negative_notes", "label_confidence", "notes",
    ]
    wb = Workbook()
    ws = wb.active
    ws.title = "Generated"
    ws.append(fields)
    for s in samples:
        ws.append([s.get(f, "") for f in fields])
    wb.save(GENERATED_XLSX)


def main() -> None:
    existing = load_existing_samples()
    existing_ids = {s.get("sample_id") for s in existing}
    extra = [g for g in GENERATED if g.get("sample_id") not in existing_ids]
    merged = existing + extra
    SAMPLES_JSON.parent.mkdir(parents=True, exist_ok=True)
    SAMPLES_JSON.write_text(
        json.dumps(merged, ensure_ascii=False, indent=2), encoding="utf-8",
    )
    write_generated_xlsx(extra)
    print(f"评测集共 {len(merged)} 条：现有 {len(existing)} + 合成 {len(extra)}")
    print(f"-> {SAMPLES_JSON}")
    print(f"合成样本表 -> {GENERATED_XLSX}")


if __name__ == "__main__":
    main()
