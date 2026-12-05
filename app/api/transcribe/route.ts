import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

// 语音转写临时目录：默认放在项目 data/tmp（D 盘，已 gitignore），
// 避免占用系统盘 Temp。可用环境变量 LUMARA_ASR_TMP_DIR 覆盖。
const ASR_TMP_DIR =
  process.env.LUMARA_ASR_TMP_DIR || path.join(process.cwd(), "data", "tmp");

function getFfmpegPath() {
  return process.env.FFMPEG_PATH || "ffmpeg";
}

function runFfmpeg(inputPath: string, outputPath: string) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(getFfmpegPath(), [
      "-y",
      "-i",
      inputPath,
      "-ac",
      "1",
      "-ar",
      "16000",
      "-f",
      "wav",
      outputPath,
    ]);

    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(stderr || `ffmpeg exited with code ${code}`));
      }
    });
  });
}

async function convertToAliyunWav(file: File) {
  const workDir = path.join(ASR_TMP_DIR, `lumara-asr-${randomUUID()}`);
  const inputPath = path.join(workDir, "input.webm");
  const outputPath = path.join(workDir, "output.wav");

  await mkdir(workDir, { recursive: true });

  try {
    const inputBuffer = Buffer.from(await file.arrayBuffer());
    await writeFile(inputPath, inputBuffer);
    await runFfmpeg(inputPath, outputPath);
    return await readFile(outputPath);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

/*
  /api/transcribe 说明：
  1. 前端仍然用浏览器录音，不改 UI。
  2. 服务端先把 webm/mp4 转成阿里云 NLS 更稳定识别的 wav 16k 单声道。
  3. DeepSeek 仍然只负责聊天、意图识别和总结。
*/
export async function POST(req: Request) {
  try {
    const appKey = process.env.ALIYUN_NLS_APP_KEY;
    const token = process.env.ALIYUN_NLS_TOKEN;
    const asrUrl = process.env.ALIYUN_NLS_ASR_URL || "https://nls-gateway-cn-shanghai.aliyuncs.com/stream/v1/asr";

    if (!appKey || !token) {
      return NextResponse.json({ error: "未配置阿里云语音 AppKey 或 Token。" }, { status: 400 });
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "缺少录音文件 file。" }, { status: 400 });
    }

    const wavAudio = await convertToAliyunWav(file);
    const url = new URL(asrUrl);
    url.searchParams.set("appkey", appKey);
    url.searchParams.set("format", "wav");
    url.searchParams.set("sample_rate", "16000");
    url.searchParams.set("enable_punctuation_prediction", "true");
    url.searchParams.set("enable_inverse_text_normalization", "true");

    const controller = new AbortController();
    const timeoutMs = Number(process.env.AI_HTTP_TIMEOUT_MS || 30000);
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url.toString(), {
        method: "POST",
        headers: {
          "X-NLS-Token": token,
          "Content-Type": "application/octet-stream",
        },
        body: wavAudio,
        signal: controller.signal,
      });

      const data = (await response.json()) as {
        result?: string;
        message?: string;
        status?: number;
      };

      if (!response.ok || data.status !== 20000000) {
        return NextResponse.json(
          { error: data.message || "阿里云语音转写失败，请稍后重试。" },
          { status: response.ok ? 502 : response.status },
        );
      }

      const text = typeof data.result === "string" ? data.result.trim() : "";
      if (!text) {
        return NextResponse.json({ error: "转写为空，请重试。" }, { status: 422 });
      }

      return NextResponse.json({ text });
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    console.error("/api/transcribe error", error);
    return NextResponse.json({ error: "语音转写失败，请稍后重试。" }, { status: 500 });
  }
}
