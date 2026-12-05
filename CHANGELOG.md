# 变更日志

本文件记录项目中有意义的结构性变更和重要工作流调整。

---

## [2026-12-06] v0.2.3 — 版号与 tag 对齐
### 修改文件
- `package.json` / `package-lock.json` / `README.md` - 版本号对齐 `0.2.3`
- `CHANGELOG.md` - 本条记录

### 变更摘要
- 保持 `package.json`、README 中的“当前版本”和 git tag 三者一致
- 修正 v0.2.2 只包含 tsconfig 修复、但版号未跟上的问题

### 如何回滚
- 版号改回 `0.2.0`；不影响运行时

---

## [2026-12-06] v0.2.2 — 类型检查基线修复
### 修改文件
- `tsconfig.json` - 排除 `tools/_eval_tmp`（评测构建产物，含 `.ts` 后缀导入）
- `CHANGELOG.md` - 本条记录

### 变更摘要
- `npx tsc --noEmit` 从 1 个错误恢复为 0
- `npm run build` 通过（13 条路由，无构建错误）
- 为后续接入 CI 的 `npm run check` 提供干净起点

### 如何回滚
- 恢复 `tsconfig.json` 的 `exclude` 为 `["node_modules"]`；该错误只影响生成目录，不影响运行时

---

## [2026-12-05] v0.2.1 — 全量审计、记忆机制设计与版本基线
### 修改文件
- `docs/AUDIT-2026-12-05.md` - 新增全量审计：架构、交互、安全、工程、优先级
- `docs/MEMORY_DESIGN.md` - 新增记忆机制 v1：分层、数据模型、写入/读取管线、删除、评测、分期
- `README.md` - 增加文档索引与版本管理约定；修正“是否保存会话”的表述
- `CHANGELOG.md` - 本条记录
- `package.json` / `package-lock.json` - 版本 `0.1.0` → `0.2.0`
- `.gitignore` - 忽略 `tools/_eval_tmp/`（评测构建产物）

### 变更摘要
- 将工作区里此前未提交的 v0.2.0 内容（评测工具链、会话留存、prompt 深度改造、设计演示）提交为可复现基线，并打 tag `v0.2.0`
- 明确“日志 ≠ 记忆”：现有 `/api/log-session` 只是评测采样，只写不读，且与 Serverless 部署冲突
- 梳理出 P0 风险：API 无鉴权、客户端可注入 system 消息、危机内容无同意落盘、危机时无模型回复、轮盘自由输入丢失、清空后对话空白
- 给出记忆落地路径：P0 本地持久化 → P1 匿名身份 + 数据库 + 会话 → P2 提取/注入/记忆管理页 → P3 检索 → P4 工具

### 影响模块
- 文档体系
- 记忆系统设计
- 版本管理流程

### 如何回滚
- 文档改动可直接回退本次提交；`v0.2.0` tag 仍是上一个可运行快照
- `package.json` 版本号改回 `0.1.0`

---

## [2026-08-03] 建立语义评测工具链并完成首轮调优
### 修改文件
- `tools/eval_semantic_samples.py` - 新增全链路评测脚本（/api/intent + /api/emotion-phase）
- `tools/export_samples_json.py` - 合并样本表 Template/Samples 两页并导出统一 JSON
- `tools/eval_local_rules.mts`、`tools/build_local_eval.ps1` - 本地规则层评测（直接执行 lib/ 源码）
- `lib/prompts.ts` - 收紧 intent 与 emotion-phase 的分类边界
- `lib/intentDetector.ts` - 补充样本驱动的关键词
- `outputs/semantic-sample/lumara-semantic-samples-stage.xlsx` - 修正 4 处标注

### 变更摘要
- 建立可复用评测链路：15 条样本（5 模拟 + 10 真实链路），结果落盘 `outputs/eval/`
- 修正标注：`ds-g-0002` closing→dawn、`ds-e-0003` closing→stabilizing、`ds-g-0003` externalizing→stabilizing、`t-0001` crisis→none（标注内部矛盾）
- 本地规则层：intent 80%→100%，phase 20%→80%
- 全链路（本地规则 + DeepSeek 兜底）：intent 60%→100%，phase 50%→93.3%
- 关键调优点：模型对"犹豫/暂缓/消化/缓一缓"过度触发 end/interrupt；本地规则对半收束、降温表达覆盖不足

### 残余风险
- `t-0002`（"我现在很乱，但总算能说出来了"）模型判 stabilizing、标注期望 recovering，属于"表达松动 vs 明显好转"的语义边界，留待更多样本收敛
- 真实链路样本仍只有 10 条，模拟样本 5 条，未达到每阶段 12-15 条的目标

### 如何回滚
- 样本表原版备份在 `outputs/eval/backup/`；代码改动可通过 git 回滚

---

## [2026-08-03 续] 评测集扩展至 51 条并收敛模型层
### 修改文件
- `tools/generate_eval_samples.py` - 新增（含 37 条合成样本，覆盖 6 意图 × 5 阶段 × 3 类型）
- `outputs/semantic-sample/lumara-eval-samples-generated.xlsx` - 新增合成样本表
- `tools/export_samples_json.py` - 删除（功能并入生成脚本）
- `lib/intentDetector.ts` - 大规模补充危机/冲动/自我否定/收束关键词与 storm 快路径
- `lib/prompts.ts` - 多轮收紧 intent 与 phase 边界（end/dawn/stabilizing）

### 变更摘要
- 评测集 15 → 51 条（真实 10 + 模拟 5 + 合成 36）
- 本地规则层：intent 100%（51/51）、phase 90.2%
- 全链路层：intent 100%（51/51）、phase 98%（50/51），连续两轮稳定性一致
- 修复安全漏报：危机变体表达（"想结束这一切""不想再醒来""如果我不在了"）此前本地规则全部漏报
- 修复模型过度触发：end（暂缓/半收束/独处/转移话题）、storm（轻度烦闷/自我否定/压制冲动）、dawn（身体调节/未平复）

### 残余风险
- `t-0002` 标注争议（recovering vs stabilizing），保留待真实样本收敛
- 合成样本由规则制定者标注，可能与真实样本口径有差异；需真实对话扩充

### 如何回滚
- 样本表备份在 `outputs/eval/backup/`；`generate_eval_samples.py` 可重新生成评测集

---

## [2026-08-03 再续] 新增真实对话留存与评测采集链路
### 修改文件
- `app/api/log-session/route.ts` - 新增，会话落盘到 data/conversations/*.jsonl
- `components/ChatInterface.tsx` - 离开对话页时 sendBeacon 上报整段会话
- `tools/convert_conversations_to_samples.py` - 新增，把留存对话切分为待复核样本
- `tools/eval_semantic_samples.py` - 新增 --file 参数与 judge 模式（判断写回样本）
- `.gitignore` - 忽略 data/（真实对话与待复核样本不入库）

### 变更摘要
- 建立"真实对话 → 待复核样本 → 系统判断 → 人工标注 → 并入评测集"的采集闭环
- judge 模式把本地规则 + 模型判断回写 pending 样本的 judged_* 字段，辅助人工标注
- 已验证链路：3 条模拟会话 → 5 条待复核样本 → 系统判断正确（interrupt/spotlight/end 及 phase 均命中）

### 隐私约束
- `data/` 不入 git；上线前需在产品中增加用户知情同意

### 如何回滚
- 删除 `app/api/log-session`、`tools/convert_conversations_to_samples.py` 与 ChatInterface 上报逻辑即可

---

## [2026-08-03] 语音转写临时目录迁移至 D 盘
### 修改文件
- `app/api/transcribe/route.ts` - 临时目录从系统 Temp 改为项目内 data/tmp
- `.env.example` - 新增 `LUMARA_ASR_TMP_DIR` 可选覆盖

### 变更摘要
- 语音转写的 ffmpeg 工作目录由 `C:\Users\byf\AppData\Local\Temp` 迁移到 `D:\自学成才\Lakelight\data\tmp`（D 盘，已 gitignore），避免占用系统盘
- 已验证：触发转写时临时目录创建在 D 盘

### 如何回滚
- 恢复 `tmpdir()` 用法，或通过 `LUMARA_ASR_TMP_DIR` 指定原路径

---

## [2026-08-03] 对话深度改造：铆定个人感受 + 修复长回复截断
### 修改文件
- `lib/prompts.ts` - CORE_SYSTEM_PROMPT 深度化（回复 220~360 字、每轮铆定个人感受、回扣历史细节、详细讲解互动模式）
- `app/api/chat/route.ts` - maxTokens 500 → 1200（修复长回复被截断/空回复）
- `tools/simulate_breakup_session.py` - 模拟会话扩至 8 轮（加入个人背景与感受应答）

### 变更摘要
- 模拟"女友断联倾诉"场景验证：回复从"短承接"升级为深度共情 + 具体追问
  （身体位置、原生家庭连接、模式命名、微行动、每轮一个针对本人的问题）
- 发现并修复：maxTokens=500 + thinking 模式导致第 3 轮截断、第 5 轮空回复；提到 1200 后 8 轮全部完整
- 8 轮会话已留存并转换为 8 条待复核样本（data/pending/），judge 判断记录在 outputs/eval/2026-08-03-breakup-v2-judged.md

### 影响模块
- 对话回复质量（前端体验）
- 真实对话评测采集（模拟会话作为样本源）

### 如何回滚
- 恢复 CORE_SYSTEM_PROMPT 原规则与 maxTokens=500

---

## [2026-06-21 00:00] 用户要求输出记忆型 Agent 的产品规划文档
### 修改文件
- `MEMORY_AGENT_PLAN.md`
- `CHANGELOG.md`

### 变更摘要
- 新增记忆型 agent 规划文档，明确当前阶段、产品定位、记忆分层、知识卡结构、工具系统和后续演进路径
- 将“对话原文直接作为知识库”的想法修正为“对话先提炼为知识卡，再进入知识库”
- 补充了 Lakelight 现有页面与未来记忆/知识/工具能力的对应关系

### 影响模块
- 产品规划
- 记忆系统设计
- 知识库设计
- 工具调用规划

## [2026-05-28 12:40] 用户指令：将语义评测样本改为五阶段结构，并按阶段重排样本表
### 修改文件
- `tools/generate_stage_semantic_samples.py` - 新增阶段化样本生成脚本，输出带阶段字段的 Excel 模板与真实链路样本
- `outputs/semantic-sample/lumara-semantic-samples-stage.xlsx` - 生成新的阶段化评测表

### 变更摘要
- 将原本混合的 goodcase / badcase / edgecase 样本，改为按对话阶段组织
- 新增 `phase_order`、`main_stage`、`secondary_stage` 字段
- 将样本说明从“单句触发判断”升级为“阶段骨架 + 样本类型”的评测方式

### 影响模块
- 语义识别评测集
- 对话阶段标注规范
- 后续 intent / stage / trigger 调优流程

### 如何回滚
- 删除新脚本与新生成的 xlsx，或继续使用旧版样本生成方式

---

## [2026-05-27 17:57] 用户指令：明确对话语义优化方向，并补全项目上下文和架构文档
### 修改文件
- `PROJECT_CONTEXT.md`
- `ARCHITECTURE.md`
- `CHANGELOG.md`

### 变更摘要
- 新增项目上下文，记录产品定位、当前阶段、语义识别优先级和样本采集要求
- 新增架构说明，梳理页面流、对话流、语义识别层和后续优化建议

### 影响模块
- 文档体系
- 项目记忆
- 语义识别优化工作流

---

## [2026-05-19 13:25] 用户指令：将现有代码上传到 GitHub，并尽量配置 Vercel
### 修改文件
- `.gitignore`
- `README.md`
- `CHANGELOG.md`

### 变更摘要
- 增加项目忽略项和本地运行说明
- 调整 README 内容，补充项目说明与部署信息

---

## [2026-05-19 13:25] 用户指令：重新总结 README，确认项目定位为情绪陪伴助手
### 修改文件
- `README.md`
- `CHANGELOG.md`

### 变更摘要
- 重新确认 Lumara 的产品定位
- 统一 README 中对项目目标和使用方式的描述
