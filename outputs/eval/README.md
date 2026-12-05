# Lumara 语义评测体系

## 评测集

- 来源：`tools/generate_eval_samples.py` 生成 `samples.json`
- 规模：51 条 = 阶段样本表 15 条（5 模拟 + 10 真实链路）+ 合成样本 36 条
- 覆盖：6 种意图（crisis / interrupt / abyss / spotlight / end / none）× 5 个工作流阶段 × goodcase / badcase / edgecase
- 合成样本表（人工复核用）：`outputs/semantic-sample/lumara-eval-samples-generated.xlsx`

## 两层评测

| 层 | 脚本 | 说明 |
|---|---|---|
| 本地规则层 | `tools/eval_local_rules.mts` | 直接执行 `lib/` 源码（构建时复制，保证一致），不依赖模型 |
| 全链路层 | `tools/eval_semantic_samples.py` | 走真实 `/api/intent` + `/api/emotion-phase`，本地规则命中则直返，否则模型兜底 |

## 真实对话采集（留存链路）

1. 前端离开对话页时通过 `sendBeacon` 上报会话 → `/api/log-session` 追加写入 `data/conversations/YYYYMMDD.jsonl`
2. `python tools/convert_conversations_to_samples.py`：把每条用户消息切分为待复核样本（`data/pending/pending-samples.json`，含前文上下文）
3. `python tools/eval_semantic_samples.py --file data/pending/pending-samples.json --tag <标签>`：judge 模式，把系统判断（本地规则 + 模型）写回样本的 `judged_*` 字段，并输出判断记录 md
4. 人工复核判断结果、补 `gold_intent` / `gold_emotion_phase` 后，把样本并入评测集（`outputs/eval/samples.json`）参与准确率评测

隐私：`data/` 已在 `.gitignore`，真实对话与待复核样本不会进入 git；上线前需增加用户知情同意。

## 复现

```powershell
# 1. 生成评测集
python tools/generate_eval_samples.py
# 2. 本地规则层（需要 Node 24+）
powershell -File tools/build_local_eval.ps1
node tools/_eval_tmp/eval_local_rules.mts
# 3. 全链路层（需要 dev server 运行在 3000 端口）
npm run dev
python tools/eval_semantic_samples.py
```

## 最新结果（2026-08-03）

| 指标 | 本地规则层 | 全链路层 |
|---|---|---|
| intent 准确率 | 100%（51/51） | 100%（51/51） |
| phase 准确率 | 90.2%（46/51） | 98%（50/51） |

全链路连续两轮结果一致（模型稳定性通过）。

## 残余边界

- `t-0002`（"我现在很乱，但总算能说出来了"）：模型判 stabilizing、标注期望 recovering，属于"表达松动 vs 明显好转"的语义边界，保留等待真实样本收敛。
- 合成样本的 gold 标签由规则制定者标注，存在与真实样本标注口径差异的可能；下一步应用真实对话扩充评测集。

## 已发现的系统性问题（已修复）

1. 本地规则对危机变体表达漏报（"想结束这一切""不想再醒来""如果我不在了"）——已扩充 hard 关键词，安全优先
2. 模型层对"暂缓/半收束/独处/转移话题"过度触发 end——提示词多轮收紧后稳定
3. 模型层对"轻度烦闷/自我否定/压制冲动"过度判 storm——已补充 stabilizing 边界
4. 模型层把"去喝口水/回头再聊"误判 dawn——以"感谢/明确收束"作为 dawn 强信号
