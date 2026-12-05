# Lumara｜彼岸的光

Lumara 是一个面向深夜情绪困境用户的 AI 情绪疗愈助手。它不试图替代心理咨询或医疗诊断，而是在用户情绪最混乱、最想冲动行动、最难表达自己的时刻，先把情绪接住，再陪用户完成一小步稳定、表达和自我看见。

## 一句话定位

为正在经历强烈情绪波动的人，提供温柔、稳定、可交互的 AI 陪伴，帮助用户把混乱感受说出来、稳下来，并重新看见自己仍然拥有的力量。

## 核心体验

- 情绪入口：用户先选择接近当下的状态，例如窒息、麻木、崩溃、愤怒，再进入对应的陪伴流程。
- AI 对话陪伴：通过 DeepSeek API 生成回应，优先承接具体事件和感受，不说教、不空泛安慰。
- 冲动打断：当用户想立刻联系对方、发泄或做出冲动行为时，引导用户先暂停、转移和延迟行动。
- 优点探照灯：根据用户真实表达过的内容，提炼具体、可被证据支持的自我价值线索。
- 情绪外化练习：通过画布、卡片和仪式化页面，把难以说清的感受转成可观察、可处理的对象。
- 语音转文字：支持把录音内容转成文字，降低用户在情绪低谷时的表达门槛。

## 不做什么

- 不做心理疾病诊断。
- 不替代心理咨询师、医生或紧急救援。
- 不承诺解决关系、复合或现实决策。
- 不建立长期用户档案；当前版本没有持久化数据库，但会把会话原文留存在本机用于评测（见“真实对话留存”）。
- 不把用户推向复杂任务，单轮只推进一个很小的稳定动作。

## 当前技术状态

- 前端：Next.js、React、TypeScript
- 状态管理：Zustand，主要用于前端会话状态
- 服务端接口：Next.js Route Handlers，包含聊天、意图识别、优点总结和语音转文字
- AI 能力：DeepSeek API
- 语音能力：阿里云 NLS
- 数据存储：暂无持久化数据库，适合先做演示版和 MVP 验证

## 本地运行

```bash
npm install
npm run dev
```

打开 `http://localhost:3000` 查看页面。

## 真实对话留存（评测采集）

从对话页离开时，前端会把整段会话上报到 `/api/log-session`，服务端追加写入 `data/conversations/YYYYMMDD.jsonl`。该目录已在 `.gitignore` 中，**真实对话不会进入代码库**。

- 用途：积累真实对话并转换为语义评测样本
- 转换：`python tools/convert_conversations_to_samples.py` 生成待复核样本（`data/pending/pending-samples.json`）
- 系统判断：`python tools/eval_semantic_samples.py --file data/pending/pending-samples.json`（judge 模式，把本地规则 + 模型判断写回样本，供人工标注参考）
- 人工补上 gold 标注后，可并入 `outputs/eval/samples.json` 参与正式评测
- 隐私：上线前需在产品中增加用户知情同意；敏感对话请勿提交 git

## 环境变量

复制 `.env.example` 为 `.env.local`，并填入真实密钥。本地密钥文件不会上传到 GitHub。

主要变量：

- `DEEPSEEK_API_KEY`
- `DEEPSEEK_BASE_URL`
- `AI_CHAT_MODEL`
- `AI_INTENT_MODEL`
- `AI_SPOTLIGHT_MODEL`
- `ALIYUN_NLS_APP_KEY`
- `ALIYUN_NLS_TOKEN`
- `ALIYUN_NLS_ASR_URL`
- `ALIYUN_NLS_AUDIO_FORMAT`
- `ALIYUN_NLS_SAMPLE_RATE`
- `AI_HTTP_TIMEOUT_MS`
- `FFMPEG_PATH`

## 部署到 Vercel

推荐使用 Vercel 导入 GitHub 仓库部署。Vercel 会自动识别 Next.js 项目。

构建命令：

```bash
npm run build
```

上线前需要在 Vercel 项目的 Environment Variables 中配置上面的环境变量。页面可以直接展示；聊天和语音能力是否可用，取决于环境变量和第三方服务配置是否完整。

> 注意：`/api/log-session` 依赖本地磁盘、`/api/transcribe` 依赖 ffmpeg，两者在 Serverless 环境都不保证可用。上线前需要改为对象存储/数据库并确认运行时包含 ffmpeg。

## 文档与版本管理

- [全量审计与缺陷清单](docs/AUDIT-2026-12-05.md)
- [记忆机制设计 v1](docs/MEMORY_DESIGN.md)
- [记忆型 Agent 规划](MEMORY_AGENT_PLAN.md)
- [架构说明](ARCHITECTURE.md)

版本约定：

- 语义化版本 `MAJOR.MINOR.PATCH`，`package.json` 与 git tag 保持同步。
- 每个可演示状态打一个 `vX.Y.Z` tag；功能开发走独立分支，合并前跑 `npm run build`。
- 每次 tag 在 `CHANGELOG.md` 补一条记录，写清改了什么、影响模块和回滚方式。
- 记忆相关变更额外记录 `memory_schema_version` 与 `prompt_version`，便于回放与 A/B。

当前版本：`v0.2.3`（审计、记忆设计与类型检查基线）；上一个可运行快照：`v0.2.0`。

