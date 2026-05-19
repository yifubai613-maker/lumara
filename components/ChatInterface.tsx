"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useAppStore } from "@/lib/store";
import { quickIntentCheck } from "@/lib/intentDetector";
import type { EmotionId, IntentType, Message } from "@/lib/types";
import { uid } from "@/lib/utils";

/*
  核心对话组件说明（对话流增强版）：
  1. 前端结构保持原有轻量聊天界面。
  2. 发消息前先走本地规则，再调用 /api/intent 做 DeepSeek 辅助意图识别。
  3. 录音入口保留；当前只使用 DeepSeek，若无语音转写接口会给出明确提示。
*/
export function ChatInterface() {
  const router = useRouter();
  const messages = useAppStore((s) => s.messages);
  const addMessage = useAppStore((s) => s.addMessage);
  const updateMessageContent = useAppStore((s) => s.updateMessageContent);
  const clearMessages = useAppStore((s) => s.clearMessages);
  const emotionLabel = useAppStore((s) => s.emotionLabel);
  const setEmotion = useAppStore((s) => s.setEmotion);
  const setSpotlightPoints = useAppStore((s) => s.setSpotlightPoints);
  const setRitualMemento = useAppStore((s) => s.setRitualMemento);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [interruptAction, setInterruptAction] = useState<string | null>(null);
  const [crisisAlert, setCrisisAlert] = useState<string | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [composerHint, setComposerHint] = useState("你不需要讲完整，先讲最难受的一句。");
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [runtimeMode, setRuntimeMode] = useState<"model" | "mock" | "unknown">("unknown");

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const bootedRef = useRef(false);

  useEffect(() => {
    if (bootedRef.current) return;

    const savedId = sessionStorage.getItem("lumara_emotion_id");
    const savedLabel = sessionStorage.getItem("lumara_emotion_label");
    if (savedId && savedLabel && !emotionLabel) {
      setEmotion(savedId as EmotionId, savedLabel);
    }

    if (messages.length === 0) {
      addMessage({
        id: uid("m"),
        role: "assistant",
        content: "我在这里。你可以从刚刚最难受的一刻说起。",
        timestamp: Date.now(),
      });
    }
    bootedRef.current = true;
  }, [addMessage, emotionLabel, messages.length, setEmotion]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const interruptCommands = useMemo(
    () => [
      "先锁屏，去接一杯冰水，用双手握住 30 秒。",
      "把手机放远一点，站起来看窗外10 秒。",
      "深吸气 4 秒，停 4 秒，呼气 6 秒，做 3 轮。",
      "把最想说的话写在纸上，不发出去。",
    ],
    [],
  );

  const runIntentRouting = async (text: string) => {
    let intent: IntentType = quickIntentCheck(text);

    try {
      const response = await fetch("/api/intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });

      if (response.ok) {
        const data = (await response.json()) as { intent?: IntentType; confidence?: number };
        if (intent === "none" && data.intent && (data.confidence || 0) >= 0.62) {
          intent = data.intent;
        }
      }
    } catch {
      // 意图接口失败时继续使用本地规则结果。
    }

    if (intent === "crisis") {
      setCrisisAlert(
        "我注意到你现在非常痛苦。请先确认人身安全。全国心理援助热线：12356（中国大陆）。如果有紧急危险，请立刻联系 120 或身边可信任的人。",
      );
      return "stop";
    }

    if (intent === "interrupt") {
      const random = interruptCommands[Math.floor(Math.random() * interruptCommands.length)];
      setInterruptAction(random);
      return "continue";
    }

    if (intent === "abyss") {
      router.push("/abyss");
      return "continue";
    }

    if (intent === "spotlight") {
      try {
        const response = await fetch("/api/spotlight", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages }),
        });

        if (response.ok) {
          const data = (await response.json()) as { points?: string[] };
          if (Array.isArray(data.points) && data.points.length > 0) {
            setSpotlightPoints(data.points);
          }
        }
      } catch {
        // 忽略错误，保持流程可继续。
      }
      router.push("/spotlight");
      return "continue";
    }

    if (intent === "end") {
      setRitualMemento(text);
      router.push("/ritual");
      return "continue";
    }

    return "continue";
  };

  const sendMessage = async (textFromVoice?: string) => {
    const text = (textFromVoice ?? input).trim();
    if (!text || loading) return;

    const userMessage: Message = {
      id: uid("m"),
      role: "user",
      content: text,
      timestamp: Date.now(),
    };

    setInput("");
    addMessage(userMessage);

    const routeResult = await runIntentRouting(text);
    if (routeResult === "stop") return;

    setLoading(true);
    setComposerHint("Lumara 正在和你一起整理这段话…");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, userMessage],
          emotion: emotionLabel,
        }),
      });

      if (!response.ok) {
        throw new Error("chat failed");
      }

      const modeHeader = response.headers.get("X-Lumara-Mode");
      if (modeHeader === "model") {
        setRuntimeMode("model");
      } else if (modeHeader === "mock") {
        setRuntimeMode("mock");
      } else {
        setRuntimeMode("unknown");
      }

      const aiMessageId = uid("m");
      addMessage({
        id: aiMessageId,
        role: "assistant",
        content: "",
        timestamp: Date.now(),
      });
      setStreamingMessageId(aiMessageId);

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("empty stream");
      }

      const decoder = new TextDecoder("utf-8");
      let assembled = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        assembled += decoder.decode(value, { stream: true });
        updateMessageContent(aiMessageId, assembled);
      }

      if (!assembled.trim()) {
        updateMessageContent(aiMessageId, "我在这里，刚刚信号抖了一下。你可以再说一句，我们继续。\n");
      }
    } catch {
      addMessage({
        id: uid("m"),
        role: "assistant",
        content: "信号有点弱，但我还在。你可以再说一次，我们慢慢来。",
        timestamp: Date.now(),
      });
    } finally {
      setLoading(false);
      setStreamingMessageId(null);
      setComposerHint("你不需要讲完整，先讲最难受的一句。");
    }
  };

  const startRecording = async () => {
    try {
      setVoiceError(null);
      setComposerHint("正在录音…把想说但不敢发的话说出来。");

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        setIsRecording(false);
        setComposerHint("录音结束，正在转写成文字…");

        stream.getTracks().forEach((track) => track.stop());

        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (!blob.size) {
          setVoiceError("没有录到声音，请重试。");
          setComposerHint("这次没收到声音，试着靠近麦克风再录一次。");
          return;
        }

        setTranscribing(true);
        try {
          const file = new File([blob], `lumara-${Date.now()}.webm`, {
            type: blob.type || "audio/webm",
          });

          const formData = new FormData();
          formData.append("file", file);
          formData.append("language", "zh");

          const response = await fetch("/api/transcribe", {
            method: "POST",
            body: formData,
          });

          const data = (await response.json()) as { text?: string; error?: string };

          if (!response.ok || !data.text) {
            setVoiceError(data.error || "语音转写失败，请改用文字输入。");
            setComposerHint("语音识别暂不可用，先打字继续也可以。");
            return;
          }

          setInput(data.text);
          void sendMessage(data.text);
        } catch {
          setVoiceError("语音转写失败，请稍后再试。");
          setComposerHint("语音转写失败了，先打字继续也可以。");
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      setVoiceError("无法访问麦克风，请检查浏览器权限。");
      setComposerHint("麦克风权限未打开，暂时无法录音。");
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  return (
    <section className="lumara-screen" style={{ padding: 14, fontFamily: "'Noto Sans SC', sans-serif" }}>
      <div className="lumara-content panel" style={{ minHeight: "calc(100dvh - 28px)", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden" }}>
      <div style={{ padding: "14px", borderBottom: "1px solid var(--line-soft)", display: "flex", alignItems: "center", gap: 8 }}>
        <button
          className="lumara-button"
          onClick={() => router.back()}
          style={{
            height: 30,
            padding: "0 10px",
          }}
        >
          ← 返回
        </button>

        <div style={{ flex: 1 }}>
          <div className="small muted" style={{ fontWeight: 300, letterSpacing: 0 }}>Lumara 对话中</div>
          <div style={{ marginTop: 4, fontSize: 13, fontWeight: 400, color: "var(--text-soft)" }}>{emotionLabel || "未选择情绪"}</div>
          <div className="small" style={{ marginTop: 4, fontWeight: 300, color: runtimeMode === "model" ? "var(--accent-calm)" : "var(--text-muted)" }}>
            {runtimeMode === "model" ? "真实模型模式" : runtimeMode === "mock" ? "演示模式（请配置 API）" : "等待首次回复…"}
          </div>
        </div>

        <button
          className="lumara-button"
          onClick={clearMessages}
          style={{
            height: 30,
            padding: "0 10px",
          }}
        >
          清空
        </button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
        <AnimatePresence>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24 }}
              style={{
                alignSelf: msg.role === "assistant" ? "flex-start" : "flex-end",
                maxWidth: "86%",
                padding: msg.role === "assistant" ? "12px 14px" : "10px 12px",
                borderRadius: msg.role === "assistant" ? "12px 16px 16px 16px" : "16px 12px 16px 16px",
                background: msg.role === "assistant" ? "rgba(12, 10, 24, 0.82)" : "rgba(181,123,238,0.16)",
                border: msg.role === "assistant" ? "1px solid rgba(255,255,255,0.08)" : "1px solid rgba(181,123,238,0.32)",
                boxShadow: msg.role === "assistant" ? "0 4px 20px rgba(0,0,0,0.28)" : "0 0 18px rgba(181,123,238,0.12)",
                lineHeight: 1.7,
                fontFamily: "'Noto Sans SC', sans-serif",
                fontSize: 14,
                fontWeight: 300,
                whiteSpace: "pre-wrap",
                color: "var(--text-soft)",
              }}
            >
              {msg.content}
              {streamingMessageId === msg.id ? (
                <motion.span
                  initial={{ opacity: 0.2 }}
                  animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{ duration: 0.9, repeat: Infinity }}
                  style={{ marginLeft: 2 }}
                >
                  ▋
                </motion.span>
              ) : null}
            </motion.div>
          ))}
        </AnimatePresence>
        {loading ? <div className="small muted">Lumara 正在整理语言…</div> : null}
        <div ref={bottomRef} />
      </div>

      <div style={{ borderTop: "1px solid var(--line-soft)", padding: 12, display: "flex", gap: 8 }}>
        <input
          className="lumara-field"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void sendMessage();
            }
          }}
          placeholder="你可以从最难受的一句话开始…"
          style={{
            flex: 1,
            height: 42,
            padding: "0 12px",
            fontSize: 14,
            fontWeight: 300,
          }}
        />

        <button
          className="lumara-button"
          onClick={() => {
            if (isRecording) {
              stopRecording();
            } else {
              void startRecording();
            }
          }}
          disabled={transcribing}
          style={{
            minWidth: 68,
            border: "1px solid rgba(143,213,184,0.5)",
            background: isRecording ? "rgba(255,138,124,0.26)" : "rgba(143,213,184,0.14)",
            cursor: transcribing ? "not-allowed" : "pointer",
          }}
        >
          {transcribing ? "转写中" : isRecording ? "停止" : "录音"}
        </button>

        <button
          className="lumara-button lumara-button-primary"
          onClick={() => void sendMessage()}
          disabled={loading}
          style={{
            minWidth: 76,
          }}
        >
          发送
        </button>
      </div>

      <div className="small muted" style={{ padding: "0 14px 10px" }}>
        {composerHint}
      </div>

      {voiceError ? (
        <div className="small" style={{ padding: "0 14px 10px", color: "var(--accent-danger)" }}>
          {voiceError}
        </div>
      ) : null}

      {interruptAction ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(2, 3, 8, 0.72)",
            display: "grid",
            placeItems: "center",
            padding: 18,
          }}
        >
          <div className="panel" style={{ padding: 16, width: "min(320px, 100%)" }}>
            <p className="small muted" style={{ marginTop: 0 }}>
              先做这一件事
            </p>
            <p style={{ marginTop: 6, lineHeight: 1.7 }}>{interruptAction}</p>
            <button
              className="lumara-button"
              onClick={() => setInterruptAction(null)}
              style={{
                width: "100%",
                height: 40,
                border: "1px solid rgba(143,213,184,0.45)",
                background: "rgba(143,213,184,0.16)",
              }}
            >
              完成了，继续聊
            </button>
          </div>
        </div>
      ) : null}

      {crisisAlert ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(2, 3, 8, 0.84)",
            display: "grid",
            placeItems: "center",
            padding: 18,
          }}
        >
          <div className="panel" style={{ padding: 16, borderColor: "rgba(255,138,124,0.45)", width: "min(320px, 100%)" }}>
            <p style={{ marginTop: 0, lineHeight: 1.8 }}>{crisisAlert}</p>
            <button
              className="lumara-button"
              onClick={() => setCrisisAlert(null)}
              style={{
                width: "100%",
                height: 40,
                border: "1px solid rgba(255,138,124,0.52)",
                background: "rgba(255,138,124,0.12)",
              }}
            >
              我知道了
            </button>
          </div>
        </div>
      ) : null}
      </div>
    </section>
  );
}
