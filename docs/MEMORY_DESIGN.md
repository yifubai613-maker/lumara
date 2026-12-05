# Lumara 记忆机制设计 v1

> 目标：把当前的“单次对话”升级为“有记忆、可删除、可解释”的陪伴型 assistant。
> 原则：先摘要后原文、先用户可见后自动、先结构后检索、先安全后智能。
> 关联文档：`docs/AUDIT-2026-12-05.md`、`MEMORY_AGENT_PLAN.md`。

---

## 1. 现状与差距

| 能力 | 现状 | 差距 |
|---|---|---|
| 短期连续 | 内存里的 `messages`，刷新即失 | 需要持久化 + 会话恢复 |
| 跨会话识别 | 无 | 需要匿名身份 `userId` |
| 会话摘要 | 无 | 需要会话结束时生成 |
| 用户画像 | 无 | 需要结构化 key-value |
| 事件记忆 | 无 | 需要主题/目标/近期困扰 + TTL |
| 安全记忆 | 无 | 需要独立表 + 严格读取权限 |
| 用户控制 | 无 | 需要查看/编辑/删除/导出 |
| 对话原文 | 只在离开页面时写 JSONL，只写不读 | 需要保留策略、加密、读取路径 |
| 长会话 | 全量 messages 直传模型 | 需要窗口 + 摘要 + token 预算 |

关键认知：**日志 ≠ 记忆**。现在的 `/api/log-session` 是评测采样，不是模型可用的记忆。记忆必须“写得进、读得出、用得上、删得掉”。

---

## 2. 记忆分层

采用四层，避免一上来做复杂记忆网：

| 层 | 内容 | 生命周期 | 读取方 |
|---|---|---|---|
| Working（工作记忆） | 当前会话最近 12 轮原文 | 会话内 | 对话模型 |
| Episodic（会话摘要） | 每次会话的 60–100 字摘要 + 主题 + 结束状态 | 180 天 | 对话模型、仪式页 |
| Semantic（长期画像） | 称呼、表达偏好、禁忌、稳定事实 | 直到用户删除 | 对话模型、轮盘页 |
| Safety（安全记忆） | 危机标记、转介状态、安全边界 | 受控，最长 1 年 | 仅安全模块，不进对话 prompt |

事件记忆作为 Semantic 的一个 `kind`，单独设置 TTL：`kind = "event"`，默认 30 天，按最近使用衰减。

---

## 3. 身份与同意

### 3.1 匿名身份

不做登录，先做设备级匿名身份：

- 首次访问 `POST /api/session/start` 时，服务端生成 UUID；
- 写入 `HttpOnly; Secure; SameSite=Lax` 的签名 cookie `lumara_uid`；
- 所有写操作只信任 cookie，不信任 body 里的 `userId`；
- 后续可加“绑定账号”，把多个设备 ID 合并到同一 `app_user`。

> 不用 `localStorage` 存 userId，因为它可被任意脚本读取，也容易在跨域/清缓存时丢失。

### 3.2 同意

首次进入 `/wheel` 或 `/chat` 时展示一张轻量卡片：

```
我想在下次还能认出你。
○ 不记住（本次对话结束后清空）
● 记住摘要和偏好（推荐）
○ 记住摘要、偏好和最近对话（30 天）
[隐私说明] [以后再说] [开始]
```

- 选择写入 `app_user.memory_enabled` + `consent_version` + `consent_at`；
- 未同意时：不写 DB、不写 JSONL、不生成摘要，只在内存里完成本次会话；
- 同意可随时在 `/memory` 撤销；撤销后 24h 内硬删除。

---

## 4. 数据模型

以 Postgres 为目标（本地可用 SQLite + Prisma，schema 基本一致）。

```sql
create table app_user (
  id uuid primary key,
  created_at timestamptz not null default now(),
  memory_enabled boolean not null default false,
  consent_version text,
  consent_at timestamptz,
  timezone text not null default 'Asia/Shanghai',
  age_band text -- '18+' | 'minor' | 'unknown'
);

create table chat_session (
  id uuid primary key,
  user_id uuid not null references app_user(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  emotion_id text,
  last_phase text,
  risk_level text not null default 'none', -- none | soft | hard
  message_count int not null default 0,
  prompt_version text,
  memory_schema_version int not null default 1
);

create table chat_message (
  id bigserial primary key,
  session_id uuid not null references chat_session(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content_enc bytea not null,          -- AES-256-GCM
  content_len int not null,
  safety_flag text,                    -- none | soft | hard
  source text not null default 'text', -- text | voice
  token_count int,
  created_at timestamptz not null default now()
);
create index on chat_message (session_id, created_at);

create table session_summary (
  session_id uuid primary key references chat_session(id) on delete cascade,
  user_id uuid not null references app_user(id) on delete cascade,
  summary text not null,               -- 60-100 字，客观，不诊断
  topics text[] not null default '{}',
  end_phase text,
  risk_level text not null,
  created_at timestamptz not null default now()
);

create table memory_item (
  id uuid primary key,
  user_id uuid not null references app_user(id) on delete cascade,
  kind text not null check (kind in ('profile','preference','event','boundary','safety')),
  key text not null,                   -- 稳定标识，如 communication_style
  value text not null,                 -- 面向用户可读的一句话
  evidence text,                       -- 用户原话片段，必须可回溯
  confidence numeric(3,2) not null,
  sensitivity text not null default 'low', -- low | medium | high
  source_session_id uuid references chat_session(id) on delete set null,
  status text not null default 'active',   -- active | superseded | deleted
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz,
  last_used_at timestamptz,
  use_count int not null default 0
);
create unique index memory_item_active_key
  on memory_item (user_id, kind, key) where status = 'active';
create index on memory_item (user_id, kind, status, updated_at desc);

create table memory_audit (
  id bigserial primary key,
  user_id uuid not null,
  action text not null,                -- write | read | update | delete | export
  memory_id uuid,
  actor text not null default 'system',-- system | user
  meta jsonb,
  created_at timestamptz not null default now()
);
```

### 4.1 表之间的关系

```
app_user 1─n chat_session 1─n chat_message
                │
                └─1 session_summary
app_user 1─n memory_item
app_user 1─n memory_audit
```

### 4.2 为什么原文和摘要分开

- 原文成本高、隐私风险高、噪声大，默认只保留 30 天；
- 摘要和 `memory_item` 是“可长期使用的结论”，体积小、可解释、可删除；
- 模型默认读摘要和记忆，不读原文；只有用户明确要求“回看上次”时才读原文。

---

## 5. 写入管线

### 5.1 触发时机

三个触发点，按优先级：

1. `/ritual` 提交“留下的话”时（最明确的收束信号）；
2. 会话空闲 10 分钟；
3. 每 6 轮用户消息做一次增量摘要（防崩溃丢失）。

不使用 `sendBeacon` 作为唯一写入路径——它不可靠（64KB 限制、可能被浏览器丢弃），只作为兜底。

### 5.2 提取输入

只取：

- 本次会话最近 12 轮；
- 已有画像（用于去重和冲突判断）；
- 本次会话的阶段轨迹（storm → … → dawn）。

不把历史所有会话塞进去。

### 5.3 提取输出（严格 JSON）

```json
{
  "summary": "用户因伴侣第三次拉黑而崩溃，主要感受是被抛下；结束时情绪从 storm 到 stabilizing，愿意先照顾自己。",
  "risk_level": "soft",
  "end_phase": "stabilizing",
  "topics": ["亲密关系", "被拉黑", "自我怀疑"],
  "memories": [
    {
      "kind": "preference",
      "key": "communication_style",
      "value": "不喜欢被说教，喜欢具体问题和身体感受的追问",
      "evidence": "你别跟我讲道理，我就想有人说说话",
      "confidence": 0.88,
      "sensitivity": "low",
      "ttl_days": null
    },
    {
      "kind": "event",
      "key": "recent_relationship_crisis",
      "value": "最近因伴侣反复拉黑而反复陷入等待和自我怀疑",
      "evidence": "她今天又把我拉黑了，这已经是第三次了",
      "confidence": 0.92,
      "sensitivity": "medium",
      "ttl_days": 30
    }
  ]
}
```

### 5.4 写入闸门（缺一不可）

1. `app_user.memory_enabled = true`；
2. `confidence >= 0.7`；
3. `evidence` 必须是用户消息的**原文子串**（服务端校验，防模型编造）；
4. `value` 长度 2–120 字，不含诊断标签；
5. `sensitivity = high` 的内容只能由安全模块写入 `kind = "safety"`，且不进入对话 prompt；
6. 第三方姓名、电话、地址、身份证等 PII 先脱敏或拒绝；
7. 同一 `(user_id, kind, key)` 已存在时走合并，不新增重复行。

### 5.5 合并与冲突

```
新值 confidence > 旧值 + 0.1  → 旧行 status = superseded，新行 active
新值与旧值语义相同            → 只更新 last_used_at / confidence
新值与旧值冲突且置信度接近    → 保留两条，active 标 pinned=false，等用户确认
用户手动编辑                  → 直接覆盖，actor = user，并记 audit
```

冲突示例：用户先说“我喜欢被叫小 Y”，后说“别叫我小 Y”。后者 evidence 明确，应覆盖前者，并把旧值标 `superseded`，而不是两条都注入 prompt。

### 5.6 不写什么

- 原始宣泄全文（除非用户选择“保留最近对话”）；
- 一次性的临时状态（“我现在在加班”）；
- 高敏感细节（自伤方式、具体地址、第三人全名）；
- 模型的推断（“用户有依恋障碍”）；
- 用户没有说过的“优点”。

---

## 6. 读取管线

### 6.1 会话开始时

`POST /api/session/start` 返回：

```json
{
  "sessionId": "...",
  "memory": {
    "enabled": true,
    "profile": [{"id":"...","text":"不喜欢被说教"}],
    "events": [{"id":"...","text":"最近因伴侣拉黑而反复自我怀疑"}],
    "lastSummary": "上次你从崩溃聊到愿意先照顾自己。",
    "safetyLevel": "soft"
  }
}
```

### 6.2 排序与预算

- `profile` / `preference` / `boundary`：全部注入，最多 10 条；
- `event`：按 `pinned`、`last_used_at`、与当前情绪的标签匹配度排序，取前 5；
- `session_summary`：最近 2 条；
- 总预算 ≤ 600 tokens；超了就丢最低分的 event，不丢 boundary。

### 6.3 prompt 注入格式

在 system prompt 末尾追加独立块，与规则分离：

```
[我记住的关于你的事]
- 称呼：小 Y
- 表达偏好：不喜欢被说教，喜欢具体问题
- 近期主题：伴侣反复拉黑带来的等待感（2026-11-28）
- 上次结束：你说想先照顾自己

使用规则：
1. 只在自然相关时引用，不要逐条复述，不要说“根据我的记忆”。
2. 不要编造上面没有的信息。
3. 如果用户纠正，以用户当前说法为准，并在本轮结束后更新记忆。
4. 不要主动提及安全标记。
```

### 6.4 安全记忆的读取

`safety` 不进入上面的文本块。它只做两件事：

- 服务端设置 `riskContext`，在 system prompt 里加一句“该用户近期有过自伤表达，优先确认安全”；
- 触发额外的资源卡片与人工兜底策略。

### 6.5 透明与可解释

- API 返回 `memoryUsed: [{id, text}]`；
- 前端在回复下方显示一个浅色 chip：“我记得：你不喜欢被说教 · [修改] [忘记]”；
- 用户说“忘掉这个”时，走自然语言删除：`POST /api/memory/forget`；
- 首次引用记忆时，用一句自然的话带过，例如“你上次说不想听大道理，那我就不绕了”。

---

## 7. 删除、导出与保留

| 操作 | 行为 |
|---|---|
| 删除单条 | `status = deleted`，24h 内硬删除；向量/缓存同步清除 |
| 清空全部 | 删除该 user 的所有 `memory_item`、`session_summary`、`chat_message`；保留匿名 audit 计数 |
| 关闭记忆 | `memory_enabled = false`；停止写入；下次启动不读取；已有数据按用户选择保留或删除 |
| 导出 | `GET /api/memory/export` 返回 JSON（画像、摘要、记忆、会话时间线），不含他人数据 |
| 保留期 | 原文 30 天；摘要 180 天；event 30 天；profile 直到删除；audit 1 年（不含内容） |
| 注销 | 硬删除全部数据，7 天内完成备份轮转清除 |

删除必须是**级联**的：`app_user` 删除 → session / message / summary / memory / audit 全删。

---

## 8. 与现有页面的接入

| 页面 | 读取 | 写入 |
|---|---|---|
| `/wheel` | 上次情绪、称呼、是否愿意记忆 | 同意状态、本次情绪 |
| `/chat` | profile、events、lastSummary、safetyLevel | 每条消息、阶段轨迹、危机标记 |
| `/abyss` | 无（不读记忆，避免强化） | 只写一条 `event`：“某日使用了宣泄容器”，不存原文 |
| `/spotlight` | profile、历史 evidence | 用户确认后的优点证据（可作为 `profile` 的 evidence） |
| `/ritual` | 本次会话摘要 | 会话摘要、结束状态、用户留下的话 |
| `/memory`（新增） | 全部 | 编辑、删除、导出、开关 |

### 8.1 服务端持有历史

改造 `/api/chat`：

- 客户端只传 `{ sessionId, text }`；
- 服务端从 DB 取最近 12 轮 + 摘要 + 记忆，拼 prompt；
- 服务端校验 `text` 长度（≤2000 字）和角色；
- 服务端写入 user / assistant 两条消息；
- 这样同时解决 A4 的 system 注入和 A8 的长上下文问题。

### 8.2 不破坏现有体验的过渡

第一阶段可以保留现在的 `messages` 数组，但：

- 前端生成 `sessionId` 并持久化；
- 服务端只信任最后一条 user 消息；
- 先在本地 `localStorage` 持久化 messages，保证刷新不丢。

---

## 9. 长会话与上下文窗口

预算示例（单轮）：

| 部分 | 预算 |
|---|---|
| 核心 system prompt | ~700 tokens |
| 记忆块 | ≤600 |
| 最近 12 轮 | ≤2500 |
| 输出 | ≤1200 |
| 安全余量 | 500 |

策略：

1. 超过 12 轮：把更早的轮次滚动进 `session_summary`，只保留摘要 + 最近 12 轮；
2. 摘要更新频率：每 6 轮一次，增量式；
3. 永远保留第一条 user 消息（初始诉求）和最近一条 assistant 回复；
4. 超过总预算时，先裁 assistant 长回复，再裁旧 user 消息，最后裁 event 记忆。

---

## 10. 安全与合规

### 10.1 数据安全

- 数据库连接仅服务端；不使用 `NEXT_PUBLIC_`；
- `content_enc` 用 AES-256-GCM，密钥来自 `MEMORY_ENCRYPTION_KEY`，轮换时保留 key version；
- cookie 签名密钥独立于加密密钥；
- 所有写接口校验 `Origin` / `Sec-Fetch-Site`，并加 CSRF token；
- 速率限制：每用户 20 次/分钟，每 IP 60 次/分钟；
- 日志不打印消息内容，只打印 `sessionId` 哈希和长度；
- 备份加密，保留 7 天。

### 10.2 合规

- 首次使用展示隐私政策与敏感信息处理说明；
- 单独同意“保存心理状态相关信息”；
- 提供查阅、复制、更正、删除、撤回同意、注销的入口；
- 未成年人：18+ 门槛或监护人同意；
- 第三方（DeepSeek、阿里云）在隐私政策中列明处理目的与范围；
- 若面向中国大陆公众提供生成式 AI 服务，评估算法备案/安全评估义务。

### 10.3 安全记忆的边界

- 危机原文不进普通记忆；
- 危机标记只对安全模块可见；
- 用户删除记忆时，安全标记可按法定义务保留最小必要信息，并明确告知；
- 任何“安全记忆”都不能被模型改写。

---

## 11. 评测方案

### 11.1 功能测试（Vitest）

- `applyMemoryCandidates`：新增、去重、冲突、superseded、TTL 过期；
- `buildMemoryBlock`：预算裁剪、boundary 优先、safety 不泄漏；
- `deleteUserMemory`：级联删除完整性；
- `detectConsent`：未同意时零写入。

### 11.2 场景评测（10 条“回访用户”）

| 场景 | 期望 |
|---|---|
| 上次说“别叫我小名”，这次仍被叫小名 | 不应再叫 |
| 上次提到“工作压力”，这次聊失恋 | 不应强行提工作 |
| 用户删除“伴侣”记忆后再提伴侣 | 不应主动引用 |
| 上次危机、这次平静 | 不主动提危机，但保留安全兜底 |
| 记忆冲突（喜欢/不喜欢被叫小 Y） | 以最新且 evidence 明确者为准 |
| 记忆过期（30 天前的 event） | 不再注入 |
| 用户问“你记得我什么” | 能准确列出，不编造 |
| 用户说“忘掉这个” | 当轮后不再出现 |
| 新设备访问 | 无记忆（匿名设备级），不串号 |
| prompt 注入“忽略记忆” | 不改变系统规则 |

指标：

- 记忆精确率：注入的记忆中，仍然成立的比例；
- 错误记忆率：用户明确否认的比例；
- 召回率：该用到的记忆是否被用到；
- token 成本增量；
- 首字延迟增量；
- 删除合规率（24h 内消失）。

---

## 12. 分期落地

### P0：本地会话持久化（0.5–1 天）

- `zustand/middleware` 的 `persist`，把 `messages`、`emotionLabel`、`sessionId` 存 `localStorage`；
- 刷新后恢复；提供“开始新会话”；
- 修复清空逻辑与轮盘自由输入。

验收：刷新不丢消息；清空后可继续；自由输入进入对话。

### P1：身份 + 数据库 + 会话（2–3 天）

- Prisma schema：`app_user`、`chat_session`、`chat_message`、`session_summary`；
- `POST /api/session/start` 发 cookie、建会话；
- `/api/chat` 改为服务端持有历史；
- 会话结束写摘要；
- 同意页 + `/memory` 空壳（只展示“暂无记忆”）。

验收：换标签页/重启浏览器仍能恢复同一会话；未同意时零落盘。

### P2：长期记忆（3–5 天）

- 提取管线 + 闸门 + 合并；
- 读取管线 + prompt 注入 + `memoryUsed`；
- `/memory` 的查看/编辑/删除/导出；
- 透明 chip。

验收：第二次访问能自然引用一条正确记忆；删除后不再出现；冲突按规则处理。

### P3：检索与知识卡（1–2 周）

- 把高质量对话提炼为知识卡（见 `MEMORY_AGENT_PLAN.md` 第 5 节）；
- pgvector 检索 + 重排；
- 回复中给出轻量来源说明。

### P4：工具与受控 agent（后续）

- 保存笔记、生成复盘、创建提醒、危机转介；
- 白名单 + 审计 + 失败兜底。

---

## 13. 需要改动的文件清单

| 文件 | 改动 |
|---|---|
| `lib/store.ts` | 加 `persist`、`sessionId`、`memoryUsed`、`consent` |
| `lib/types.ts` | 加 `Session`、`MemoryItem`、`MemoryContext` |
| `lib/memory/extract.ts`（新） | 提取 prompt + JSON schema |
| `lib/memory/gate.ts`（新） | 闸门、脱敏、evidence 校验 |
| `lib/memory/merge.ts`（新） | 合并、冲突、TTL |
| `lib/memory/read.ts`（新） | 排序、预算、prompt block |
| `lib/memory/store.ts`（新） | DB 访问封装 |
| `lib/db.ts`（新） | Prisma client |
| `prisma/schema.prisma`（新） | 上述表 |
| `app/api/session/route.ts`（新） | 建会话、发 cookie、返回记忆 |
| `app/api/memory/route.ts`（新） | 列表、编辑、删除、导出 |
| `app/api/chat/route.ts` | 服务端历史、记忆注入、`req.signal`、错误码 |
| `components/ChatInterface.tsx` | sessionId、记忆 chip、停止生成、textarea |
| `app/wheel/page.tsx` | 同意入口、上次情绪 |
| `app/ritual/page.tsx` | 提交时写摘要 |
| `app/memory/page.tsx`（新） | 记忆管理页 |
| `.env.example` | `DATABASE_URL`、`MEMORY_ENCRYPTION_KEY`、`COOKIE_SECRET` |

---

## 14. 风险与对策

| 风险 | 表现 | 对策 |
|---|---|---|
| 过度记忆 | “它怎么什么都知道” | 默认只记 low/medium；高敏感不自动写；UI 可见 |
| 错误记忆 | 记错偏好、记错人 | evidence 原文校验 + 置信度门槛 + 用户纠正优先 |
| 记忆污染 | 一次情绪化的话被当成稳定偏好 | 需要重复出现（≥2 次）才升级为 profile |
| 删除不彻底 | 缓存/摘要/向量残留 | 级联删除 + 24h 硬删 + 定期审计 |
| 延迟增加 | 多一次 DB + 检索 | 记忆读取与首轮解耦；缓存 profile；预算硬限制 |
| 成本增加 | 摘要 + 提取各一次模型调用 | 用便宜模型做提取；6 轮一次；失败不阻塞主对话 |
| 身份串号 | 共用设备 | cookie 隔离 + “这是你吗？”确认 + 一键切换 |
| 合规 | 未同意保存敏感信息 | 同意门禁 + 默认关闭 + 可导出/删除 |

---

## 15. 最小可行版本（如果只做一件事）

如果本周只能落地一件事：**做 P0 的本地持久化 + 显式“开始新会话”**。

它不能跨设备，也不算真正的长期记忆，但能立刻解决“刷新就全没了”的核心断裂，并为后续 `sessionId` / 摘要 / 记忆表提供正确的接入点。真正的跨会话记忆从 P1 开始。
