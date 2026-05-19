# Lumara

Lumara 是一个基于 Next.js 的情绪陪伴与表达练习 Web 应用，包含聊天、情绪轮、聚光卡片、深渊画布和仪式练习等页面。

## 技术栈

- Next.js：前后端一体的 React 应用框架
- React：页面组件与交互
- TypeScript：类型检查
- Zustand：前端状态管理
- DeepSeek API：对话与意图识别
- 阿里云 NLS：语音转文字

## 本地运行

```bash
npm install
npm run dev
```

打开 `http://localhost:3000` 查看页面。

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
- `FFMPEG_PATH`

## 部署到 Vercel

推荐使用 Vercel 导入 GitHub 仓库部署。Vercel 会自动识别 Next.js 项目。

构建命令：

```bash
npm run build
```

上线前需要在 Vercel 项目的 Environment Variables 中配置上面的环境变量。
