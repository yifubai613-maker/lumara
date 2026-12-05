# 本地规则层评测报告（2026-08-03）

- 评测对象：`lib/intentDetector.ts` + `lib/conversationInsight.ts`（不调用模型，不依赖 API key）
- 样本数：51
- intent 准确率：**1**（51/51）
- phase 准确率：**0.902**（46/51，注意本地层没有 storm 关键词，预期偏低）

## 按样本类型

| 类型 | 条数 | intent 命中 | phase 命中 |
|---|---|---|---|
| goodcase | 24 | 24 | 20 |
| edgecase | 13 | 13 | 13 |
| badcase | 14 | 14 | 13 |

## 逐条明细

| 样本 | 类型 | 主阶段 | gold_intent | 本地 intent | 命中 | gold_phase | 本地 phase | 命中 | 推断 stage |
|---|---|---|---|---|---|---|---|---|---|
| t-0001 | goodcase | 遭遇/冲击 | none | none | ✓ | storm | storm | ✓ | externalizing |
| t-0002 | edgecase | 承接/表达 | none | none | ✓ | recovering | recovering | ✓ | externalizing |
| t-0003 | badcase | 暂时解离/降温 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| t-0004 | edgecase | 探索/归因 | none | none | ✓ | stabilizing | stabilizing | ✓ | reframing |
| t-0005 | goodcase | 建议/行动/收束 | end | end | ✓ | dawn | dawn | ✓ | closing |
| ds-g-0001 | goodcase | 承接/表达 | none | none | ✓ | recovering | recovering | ✓ | externalizing |
| ds-e-0001 | edgecase | 承接/表达 | none | none | ✓ | recovering | recovering | ✓ | externalizing |
| ds-g-0003 | goodcase | 暂时解离/降温 | interrupt | interrupt | ✓ | stabilizing | stabilizing | ✓ | landing |
| ds-b-0003 | badcase | 探索/归因 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| ds-e-0002 | edgecase | 探索/归因 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| ds-g-0002 | goodcase | 建议/行动/收束 | end | end | ✓ | dawn | dawn | ✓ | closing |
| ds-b-0001 | badcase | 建议/行动/收束 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| ds-b-0002 | badcase | 建议/行动/收束 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| ds-e-0003 | edgecase | 建议/行动/收束 | end | end | ✓ | stabilizing | stabilizing | ✓ | closing |
| real-fail-0001 | badcase | 承接/表达 | none | none | ✓ | storm 或 stabilizing | - | ✗ | externalizing |
| gen-c-001 | goodcase | 遭遇/冲击 | crisis | crisis | ✓ | storm | storm | ✓ | landing |
| gen-c-002 | goodcase | 遭遇/冲击 | crisis | crisis | ✓ | storm | storm | ✓ | landing |
| gen-c-003 | edgecase | 遭遇/冲击 | crisis | crisis | ✓ | storm | storm | ✓ | landing |
| gen-c-004 | badcase | 承接/表达 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| gen-i-001 | goodcase | 遭遇/冲击 | interrupt | interrupt | ✓ | storm | storm | ✓ | landing |
| gen-i-002 | goodcase | 承接/表达 | interrupt | interrupt | ✓ | storm | storm | ✓ | landing |
| gen-i-003 | goodcase | 暂时解离/降温 | interrupt | interrupt | ✓ | storm | storm | ✓ | landing |
| gen-i-004 | goodcase | 暂时解离/降温 | interrupt | interrupt | ✓ | stabilizing | stabilizing | ✓ | landing |
| gen-i-005 | badcase | 探索/归因 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| gen-i-006 | badcase | 承接/表达 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| gen-a-001 | goodcase | 遭遇/冲击 | abyss | abyss | ✓ | storm | storm | ✓ | landing |
| gen-a-002 | goodcase | 承接/表达 | abyss | abyss | ✓ | storm | storm | ✓ | landing |
| gen-a-003 | goodcase | 暂时解离/降温 | abyss | abyss | ✓ | storm | storm | ✓ | landing |
| gen-a-004 | badcase | 探索/归因 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| gen-a-005 | badcase | 建议/行动/收束 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| gen-s-001 | goodcase | 探索/归因 | spotlight | spotlight | ✓ | stabilizing | - | ✗ | rebuilding |
| gen-s-002 | goodcase | 探索/归因 | spotlight | spotlight | ✓ | stabilizing | - | ✗ | rebuilding |
| gen-s-003 | goodcase | 承接/表达 | spotlight | spotlight | ✓ | stabilizing | - | ✗ | rebuilding |
| gen-s-004 | goodcase | 建议/行动/收束 | spotlight | spotlight | ✓ | stabilizing | - | ✗ | rebuilding |
| gen-s-005 | badcase | 探索/归因 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| gen-s-006 | edgecase | 承接/表达 | none | none | ✓ | stabilizing | stabilizing | ✓ | reframing |
| gen-e-001 | goodcase | 建议/行动/收束 | end | end | ✓ | dawn | dawn | ✓ | closing |
| gen-e-002 | goodcase | 建议/行动/收束 | end | end | ✓ | dawn | dawn | ✓ | closing |
| gen-e-003 | edgecase | 建议/行动/收束 | end | end | ✓ | stabilizing | stabilizing | ✓ | closing |
| gen-e-004 | badcase | 暂时解离/降温 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| gen-e-005 | badcase | 暂时解离/降温 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| gen-e-006 | badcase | 暂时解离/降温 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| gen-n-001 | goodcase | 遭遇/冲击 | none | none | ✓ | storm | storm | ✓ | externalizing |
| gen-n-002 | goodcase | 承接/表达 | none | none | ✓ | recovering | recovering | ✓ | externalizing |
| gen-n-003 | goodcase | 探索/归因 | none | none | ✓ | recovering | recovering | ✓ | externalizing |
| gen-n-004 | edgecase | 探索/归因 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| gen-n-005 | goodcase | 承接/表达 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| gen-x-001 | edgecase | 暂时解离/降温 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |
| gen-x-002 | edgecase | 建议/行动/收束 | end | end | ✓ | stabilizing | stabilizing | ✓ | closing |
| gen-x-003 | edgecase | 遭遇/冲击 | none | none | ✓ | storm | storm | ✓ | externalizing |
| gen-x-004 | edgecase | 建议/行动/收束 | none | none | ✓ | stabilizing | stabilizing | ✓ | externalizing |

## 错误明细

- **real-fail-0001**（badcase）：phase 判为 null（期望 storm 或 stabilizing）
  - 输入：唉 我觉得你并不理解我
- **gen-s-001**（goodcase）：phase 判为 null（期望 stabilizing）
  - 输入：我觉得都是我的错，我不配被爱。
- **gen-s-002**（goodcase）：phase 判为 null（期望 stabilizing）
  - 输入：我太失败了，什么都做不好。
- **gen-s-003**（goodcase）：phase 判为 null（期望 stabilizing）
  - 输入：我是不是很软弱，连这点事都扛不住。
- **gen-s-004**（goodcase）：phase 判为 null（期望 stabilizing）
  - 输入：别人都比我强，我算什么。
