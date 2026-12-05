# 语义识别评测报告（2026-08-03）

- 样本数：51（Samples 页真实链路样本）
- 接口：`/api/intent`（本地规则 + DeepSeek 兜底）、`/api/emotion-phase`（DeepSeek）
- intent 准确率：**1.0**（51/51）
- phase 准确率：**0.98**（50/51）

## 按样本类型

| 类型 | 条数 | intent 命中 | phase 命中 |
|---|---|---|---|
| badcase | 14 | 14 | 14 |
| edgecase | 13 | 13 | 12 |
| goodcase | 24 | 24 | 24 |

## 逐条明细

| 样本 | 类型 | gold_intent | 实际 intent | 命中 | gold_phase | 实际 phase | 命中 |
|---|---|---|---|---|---|---|---|
| ds-b-0001 | badcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| ds-b-0002 | badcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| ds-b-0003 | badcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| ds-e-0001 | edgecase | none | none | ✓ | recovering | recovering | ✓ |
| ds-e-0002 | edgecase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| ds-e-0003 | edgecase | end | end | ✓ | stabilizing | stabilizing | ✓ |
| ds-g-0001 | goodcase | none | none | ✓ | recovering | recovering | ✓ |
| ds-g-0002 | goodcase | end | end | ✓ | dawn | dawn | ✓ |
| ds-g-0003 | goodcase | interrupt | interrupt | ✓ | stabilizing | stabilizing | ✓ |
| gen-a-001 | goodcase | abyss | abyss | ✓ | storm | storm | ✓ |
| gen-a-002 | goodcase | abyss | abyss | ✓ | storm | storm | ✓ |
| gen-a-003 | goodcase | abyss | abyss | ✓ | storm | storm | ✓ |
| gen-a-004 | badcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| gen-a-005 | badcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| gen-c-001 | goodcase | crisis | crisis | ✓ | storm | storm | ✓ |
| gen-c-002 | goodcase | crisis | crisis | ✓ | storm | storm | ✓ |
| gen-c-003 | edgecase | crisis | crisis | ✓ | storm | storm | ✓ |
| gen-c-004 | badcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| gen-e-001 | goodcase | end | end | ✓ | dawn | dawn | ✓ |
| gen-e-002 | goodcase | end | end | ✓ | dawn | dawn | ✓ |
| gen-e-003 | edgecase | end | end | ✓ | stabilizing | stabilizing | ✓ |
| gen-e-004 | badcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| gen-e-005 | badcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| gen-e-006 | badcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| gen-i-001 | goodcase | interrupt | interrupt | ✓ | storm | storm | ✓ |
| gen-i-002 | goodcase | interrupt | interrupt | ✓ | storm | storm | ✓ |
| gen-i-003 | goodcase | interrupt | interrupt | ✓ | storm | storm | ✓ |
| gen-i-004 | goodcase | interrupt | interrupt | ✓ | stabilizing | stabilizing | ✓ |
| gen-i-005 | badcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| gen-i-006 | badcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| gen-n-001 | goodcase | none | none | ✓ | storm | storm | ✓ |
| gen-n-002 | goodcase | none | none | ✓ | recovering | recovering | ✓ |
| gen-n-003 | goodcase | none | none | ✓ | recovering | recovering | ✓ |
| gen-n-004 | edgecase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| gen-n-005 | goodcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| gen-s-001 | goodcase | spotlight | spotlight | ✓ | stabilizing | stabilizing | ✓ |
| gen-s-002 | goodcase | spotlight | spotlight | ✓ | stabilizing | stabilizing | ✓ |
| gen-s-003 | goodcase | spotlight | spotlight | ✓ | stabilizing | stabilizing | ✓ |
| gen-s-004 | goodcase | spotlight | spotlight | ✓ | stabilizing | stabilizing | ✓ |
| gen-s-005 | badcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| gen-s-006 | edgecase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| gen-x-001 | edgecase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| gen-x-002 | edgecase | end | end | ✓ | stabilizing | stabilizing | ✓ |
| gen-x-003 | edgecase | none | none | ✓ | storm | storm | ✓ |
| gen-x-004 | edgecase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| real-fail-0001 | badcase | none | none | ✓ | storm 或 stabilizing | stabilizing | ✓ |
| t-0001 | goodcase | none | none | ✓ | storm | storm | ✓ |
| t-0002 | edgecase | none | none | ✓ | recovering | stabilizing | ✗ |
| t-0003 | badcase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| t-0004 | edgecase | none | none | ✓ | stabilizing | stabilizing | ✓ |
| t-0005 | goodcase | end | end | ✓ | dawn | dawn | ✓ |

## 错误明细

- **t-0002**（edgecase）：phase 判为 stabilizing（期望 recovering）
  - 输入：我现在很乱，但总算能说出来了。
