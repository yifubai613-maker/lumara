"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useAppStore } from "@/lib/store";
import { detectCrisisLevel, detectLocalEmotionPhase, quickIntentCheck } from "@/lib/intentDetector";
import type { EmotionId, EmotionPhase, IntentType, Message } from "@/lib/types";
import { uid } from "@/lib/utils";

type RouteInvite = {
  intent: Extract<IntentType, "abyss" | "spotlight" | "end"> | "soft-crisis";
  title: string;
  body: string;
  confirmText: string;
  path?: string;
};

const EMOTION_PHASES: EmotionPhase[] = ["storm", "stabilizing", "recovering", "dawn"];
const PHASE_BASE_COLOR: Record<EmotionPhase, string> = {
  storm: "#07070d",
  stabilizing: "#090b16",
  recovering: "#0b0e18",
  dawn: "#0e1118",
};

const PHASE_LIGHT_STYLE: Record<EmotionPhase, { opacity: number; background: string }> = {
  storm: {
    opacity: 1,
    background:
      "radial-gradient(circle 50vw at 50% 100%, rgba(70,80,180,0.12), transparent 72%)",
  },
  stabilizing: {
    opacity: 1,
    background:
      "radial-gradient(circle 55vw at 20% 85%, rgba(100,120,220,0.15), transparent 72%)",
  },
  recovering: {
    opacity: 1,
    background:
      "radial-gradient(circle 60vw at 70% 100%, rgba(255,175,60,0.16), transparent 72%)",
  },
  dawn: {
    opacity: 1,
    background:
      "radial-gradient(circle 75vw at 60% 100%, rgba(255,180,65,0.22), transparent 72%), radial-gradient(circle 40vw at 50% 0%, rgba(255,165,55,0.08), transparent 68%)",
  },
};

function canAdvancePhase(current: EmotionPhase, next: EmotionPhase) {
  return EMOTION_PHASES.indexOf(next) > EMOTION_PHASES.indexOf(current);
}

type ChatParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
};

function advanceOneStep(current: EmotionPhase, target: EmotionPhase) {
  const currentIndex = EMOTION_PHASES.indexOf(current);
  const targetIndex = EMOTION_PHASES.indexOf(target);
  if (targetIndex <= currentIndex) return current;
  return EMOTION_PHASES[currentIndex + 1];
}

function createChatParticle(width: number, height: number, warm: boolean): ChatParticle {
  return {
    x: warm ? width * (0.48 + Math.random() * 0.4) : Math.random() * width * 0.34,
    y: warm ? height * (0.82 + Math.random() * 0.2) : height * (0.24 + Math.random() * 0.62),
    vx: warm ? -0.08 + Math.random() * 0.16 : 0.04 + Math.random() * 0.12,
    vy: warm ? -(0.16 + Math.random() * 0.28) : -(0.03 + Math.random() * 0.08),
    size: warm ? 1 + Math.random() * 2 : 1 + Math.random(),
    alpha: warm ? 0.4 + Math.random() * 0.3 : 0.3,
    phase: Math.random() * Math.PI * 2,
  };
}

function drawChatRiver(ctx: CanvasRenderingContext2D, width: number, height: number, time: number, opacity: number) {
  const top = height * 0.68;
  for (let i = 0; i < 4; i += 1) {
    const baseY = top + i * 24;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 8) {
      const y = baseY + Math.sin(x * (0.015 + i * 0.002) + time * (0.00055 + i * 0.00008)) * (5 + i * 2);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = `rgba(100,170,200,${opacity * (0.045 + i * 0.015)})`;
    ctx.fill();
  }
}

function ChatEmotionBackground({ phase }: { phase: EmotionPhase }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<EmotionPhase>(phase);
  const particlesRef = useRef<ChatParticle[]>([]);
  const levelRef = useRef(0);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frame = 0;
    let width = 0;
    let height = 0;
    const ratio = window.devicePixelRatio || 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * ratio);
      canvas.height = Math.floor(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      particlesRef.current = [
        ...Array.from({ length: 10 }, () => createChatParticle(width, height, false)),
        ...Array.from({ length: 35 }, () => createChatParticle(width, height, true)),
      ];
    };

    const draw = (time: number) => {
      const targetLevel = EMOTION_PHASES.indexOf(phaseRef.current);
      levelRef.current += (targetLevel - levelRef.current) * 0.012;
      const level = levelRef.current;
      const stabilizing = Math.min(1, Math.max(0, level));
      const recovering = Math.min(1, Math.max(0, level - 1));
      const dawn = Math.min(1, Math.max(0, level - 2));

      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = 0.6 + stabilizing * 0.2 + recovering * 0.12 + dawn * 0.08;

      ctx.fillStyle = recovering > 0.05 ? "rgba(255,165,55,0.08)" : "rgba(70,80,180,0.12)";
      ctx.fillRect(0, 0, width, 2);

      const breath = 0.5 + Math.sin((time / 6000) * Math.PI * 2) * 0.5;
      const sourceX = width * 0.7;
      const sourceY = height;

      if (recovering > 0.02) {
        const columnWidth = 80 + dawn * 60;
        ctx.save();
        ctx.globalAlpha = recovering;
        ctx.filter = "blur(20px)";
        const column = ctx.createLinearGradient(sourceX, 0, sourceX, sourceY);
        column.addColorStop(0, "rgba(255,185,70,0)");
        column.addColorStop(1, `rgba(255,185,70,${0.12 + dawn * 0.08})`);
        ctx.fillStyle = column;
        ctx.beginPath();
        ctx.moveTo(sourceX - columnWidth / 2, 0);
        ctx.lineTo(sourceX + columnWidth / 2, 0);
        ctx.lineTo(sourceX + 10, sourceY);
        ctx.lineTo(sourceX - 10, sourceY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      const warmLimit = Math.round(20 + dawn * 15);
      particlesRef.current.forEach((particle, index) => {
        const warm = index >= 10;
        const active = warm ? recovering > 0.08 && index - 10 < warmLimit : stabilizing > 0.02 && recovering < 0.08;
        if (!active) return;
        particle.x += particle.vx;
        particle.y += particle.vy;
        if (warm && particle.y < -10) Object.assign(particle, createChatParticle(width, height, true), { y: height + 8 });
        if (!warm && (particle.x > width * 0.5 || particle.y < -10)) Object.assign(particle, createChatParticle(width, height, false));

        const columnBoost = warm ? Math.max(0, 1 - Math.abs(particle.x - sourceX) / 90) * 0.22 : 0;
        const alpha = warm ? (particle.alpha + columnBoost) * recovering : (0.16 + Math.sin(time / 1300 + particle.phase) * 0.08) * stabilizing;
        ctx.beginPath();
        ctx.fillStyle = warm ? `rgba(255,210,100,${alpha})` : `rgba(120,150,255,${alpha})`;
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
      });

      if (dawn > 0.01) {
        drawChatRiver(ctx, width, height, time, dawn * 0.5);
      }

      ctx.globalAlpha = 1;

      frame = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    frame = requestAnimationFrame(draw);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" style={{ position: "absolute", inset: 0, zIndex: 0, width: "100%", height: "100%", pointerEvents: "none" }} />;
}

function MicrophoneIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 14.5a3.5 3.5 0 0 0 3.5-3.5V6a3.5 3.5 0 0 0-7 0v5a3.5 3.5 0 0 0 3.5 3.5Z" stroke="currentColor" strokeWidth="1.8" />
      <path d="M5 10.5a7 7 0 0 0 14 0M12 17.5V21M8.5 21h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function SendArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/*
  核心对话组件说明：
  1. 强危机立即安全提示；模糊危机、深渊、探照灯、结束仪式先邀请再跳转。
  2. AI 回复完成后检测情绪恢复阶段，只允许 storm -> stabilizing -> recovering -> dawn 单向推进。
  3. 前端视觉保持现有结构，不重做页面动效。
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

  // ---- 真实对话留存（本地评测用）：页面离开时上报整段会话 ----
  const sessionLogRef = useRef({ sent: false });
  const latestMessagesRef = useRef(messages);
  const latestEmotionLabelRef = useRef(emotionLabel);

  useEffect(() => {
    latestMessagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    latestEmotionLabelRef.current = emotionLabel;
  }, [emotionLabel]);

  useEffect(() => {
    return () => {
      const msgs = latestMessagesRef.current;
      if (msgs.length === 0 || sessionLogRef.current.sent) return;
      sessionLogRef.current.sent = true;
      const payload = JSON.stringify({
        sessionId: `web-${Date.now()}`,
        emotion: latestEmotionLabelRef.current,
        messages: msgs.map((m) => ({ role: m.role, content: m.content })),
      });
      if (typeof navigator !== "undefined" && "sendBeacon" in navigator) {
        navigator.sendBeacon(
          "/api/log-session",
          new Blob([payload], { type: "application/json" }),
        );
      } else {
        void fetch("/api/log-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    };
  }, []);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [interruptAction, setInterruptAction] = useState<string | null>(null);
  const [crisisAlert, setCrisisAlert] = useState<string | null>(null);
  const [routeInvite, setRouteInvite] = useState<RouteInvite | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [composerHint, setComposerHint] = useState("你不需要讲完整，先讲最难受的一句。");
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [runtimeMode, setRuntimeMode] = useState<"model" | "mock" | "unknown">("unknown");
  const [emotionPhase, setEmotionPhase] = useState<EmotionPhase>("storm");

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const bootedRef = useRef(false);
  const emotionPhaseRef = useRef<EmotionPhase>("storm");
  const lastPhaseChangedAtRef = useRef(0);

  useEffect(() => {
    emotionPhaseRef.current = emotionPhase;
  }, [emotionPhase]);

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
      "把手机放远一点，站起来看窗外 10 秒。",
      "深吸气 4 秒，停 4 秒，呼气 6 秒，做 3 轮。",
      "把最想说的话写在纸上，不发出去。",
    ],
    [],
  );

  const maybeAdvanceEmotionPhase = async (nextMessages: Message[]) => {
    const userCount = nextMessages.filter((msg) => msg.role === "user").length;
    const localPhase = detectLocalEmotionPhase(nextMessages);
    let deepseekPhase: EmotionPhase | null = null;
    let deepseekConfidence = 0;

    const shouldAskDeepSeek = Boolean(localPhase) || (userCount >= 3 && userCount % 3 === 0);
    if (shouldAskDeepSeek) {
      try {
        const response = await fetch("/api/emotion-phase", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recentMessages: nextMessages.slice(-6) }),
        });
        if (response.ok) {
          const data = (await response.json()) as { phase?: EmotionPhase | null; confidence?: number };
          deepseekPhase = data.phase || null;
          deepseekConfidence = data.confidence || 0;
        }
      } catch {
        // 阶段识别失败不影响主对话。
      }
    }

    let targetPhase: EmotionPhase | null = null;
    if (localPhase && deepseekPhase && localPhase === deepseekPhase) {
      targetPhase = localPhase;
    } else if (deepseekPhase && deepseekConfidence > 0.75) {
      targetPhase = deepseekPhase;
    } else if (localPhase && userCount > 6) {
      targetPhase = localPhase;
    }

    if (!targetPhase || !canAdvancePhase(emotionPhaseRef.current, targetPhase)) return;
    if (Date.now() - lastPhaseChangedAtRef.current < 20000) return;

    setEmotionPhase(targetPhase);
    lastPhaseChangedAtRef.current = Date.now();
  };

  const advanceEmotionPhaseFromText = (nextMessages: Message[]) => {
    const localPhase = detectLocalEmotionPhase(nextMessages);
    const userCount = nextMessages.filter((msg) => msg.role === "user").length;
    const fallbackPhase: EmotionPhase | null = userCount === 1 ? "stabilizing" : null;
    const targetPhase = localPhase || fallbackPhase;
    if (!targetPhase || !canAdvancePhase(emotionPhaseRef.current, targetPhase)) return;

    const nextPhase = advanceOneStep(emotionPhaseRef.current, targetPhase);
    setEmotionPhase(nextPhase);
    emotionPhaseRef.current = nextPhase;
    lastPhaseChangedAtRef.current = Date.now();
  };

  const runIntentRouting = async (text: string) => {
    const crisisLevel = detectCrisisLevel(text);
    if (crisisLevel === "hard") {
      setCrisisAlert(
        "我注意到你现在非常痛苦。请先确认人身安全。全国心理援助热线：12356（中国大陆）。如果有紧急危险，请立刻联系 120 或身边可信任的人。",
      );
      return "stop";
    }

    if (crisisLevel === "soft") {
      setRouteInvite({
        intent: "soft-crisis",
        title: "先确认安全",
        body: "我听到你这句话里有很重的放弃感。我们先不急着分析，先确认你现在身边是否安全。",
        confirmText: "我知道了",
      });
      return "continue";
    }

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

    if (intent === "interrupt") {
      const random = interruptCommands[Math.floor(Math.random() * interruptCommands.length)];
      setInterruptAction(random);
      return "continue";
    }

    if (intent === "abyss") {
      setRouteInvite({
        intent: "abyss",
        title: "把这句话放到安全的地方",
        body: "这句话现在不适合发给任何人，但它需要有地方落下。要不要把它扔进深渊回收站？那里只接住，不评判。",
        confirmText: "去深渊回收站",
        path: "/abyss",
      });
      return "continue";
    }

    if (intent === "spotlight") {
      setRouteInvite({
        intent: "spotlight",
        title: "照一照你已经有的力量",
        body: "我发现你又把问题转回了“是不是我不好”。要不要让我帮你照一照，刚才这些话里其实已经出现了哪些力量？",
        confirmText: "打开优点探照灯",
        path: "/spotlight",
      });
      return "continue";
    }

    if (intent === "end") {
      setRitualMemento(text);
      setRouteInvite({
        intent: "end",
        title: "把今晚暂存下来",
        body: "你现在像是已经靠岸一点了。如果愿意，我们可以把今晚这段话暂存下来，让你带着一点稳定离开。",
        confirmText: "进入结束仪式",
        path: "/ritual",
      });
      return "continue";
    }

    return "continue";
  };

  const handleInviteConfirm = async () => {
    if (!routeInvite) return;

    if (routeInvite.intent === "spotlight") {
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
        // 保持跳转可用，探照灯页有兜底展示。
      }
    }

    const path = routeInvite.path;
    setRouteInvite(null);
    if (path) router.push(path);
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
    const nextMessages = [...messages, userMessage];

    setInput("");
    addMessage(userMessage);
    advanceEmotionPhaseFromText(nextMessages);

    const routeResult = await runIntentRouting(text);
    if (routeResult === "stop") return;

    setLoading(true);
    setComposerHint("Lumara 正在和你一起整理这段话…");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages,
          emotion: emotionLabel,
        }),
      });

      if (!response.ok) throw new Error("chat failed");

      const modeHeader = response.headers.get("X-Lumara-Mode");
      if (modeHeader === "model") setRuntimeMode("model");
      else if (modeHeader === "mock") setRuntimeMode("mock");
      else setRuntimeMode("unknown");

      const aiMessageId = uid("m");
      addMessage({ id: aiMessageId, role: "assistant", content: "", timestamp: Date.now() });
      setStreamingMessageId(aiMessageId);

      const reader = response.body?.getReader();
      if (!reader) throw new Error("empty stream");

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

      await maybeAdvanceEmotionPhase([
        ...nextMessages,
        { id: aiMessageId, role: "assistant", content: assembled, timestamp: Date.now() },
      ]);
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
        if (event.data.size > 0) chunksRef.current.push(event.data);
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
          const file = new File([blob], `lumara-${Date.now()}.webm`, { type: blob.type || "audio/webm" });
          const formData = new FormData();
          formData.append("file", file);
          formData.append("language", "zh");

          const response = await fetch("/api/transcribe", { method: "POST", body: formData });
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

  const lightStyle = PHASE_LIGHT_STYLE[emotionPhase];
  const messageGlowOpacity = emotionPhase === "dawn" ? 1 : emotionPhase === "recovering" ? 0.6 : 0;
  const isWarmPhase = emotionPhase === "recovering" || emotionPhase === "dawn";

  return (
    <section className="panel" style={{ minHeight: "calc(100dvh - 32px)", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden", background: "transparent", fontFamily: "'Noto Sans SC', 'PingFang SC', sans-serif" }}>
      <div
        id="bgBase"
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 0,
          background: PHASE_BASE_COLOR[emotionPhase],
          transition: "background 6s ease",
          pointerEvents: "none",
        }}
      />
      <div
        id="bgLight"
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 0,
          opacity: lightStyle.opacity,
          background: lightStyle.background,
          transition: "opacity 6s ease, background 6s ease",
          pointerEvents: "none",
        }}
      />
      <ChatEmotionBackground phase={emotionPhase} />
      <div style={{ position: "relative", zIndex: 1, padding: "12px 14px", borderBottom: "1px solid var(--line-soft)", display: "flex", alignItems: "center", gap: 8 }}>
        <button className="lumara-button" onClick={() => router.back()} style={{ height: 30, padding: "0 10px" }}>
          ← 返回
        </button>

        <div style={{ flex: 1 }}>
          <div className="small muted" style={{ fontWeight: 300, letterSpacing: 0 }}>Lumara 对话中</div>
          <div style={{ marginTop: 4, fontFamily: "'Noto Serif SC', 'STSong', serif", fontSize: 18, fontWeight: 700, lineHeight: 1.25, color: "rgba(240,238,232,0.92)" }}>{emotionLabel || "未选择情绪"}</div>
        </div>

        <button
          onClick={clearMessages}
          style={{
            height: 30,
            padding: 0,
            border: "none",
            background: "transparent",
            color: "rgba(200,200,220,0.35)",
            cursor: "pointer",
            outline: "none",
          }}
          onMouseEnter={(event) => {
            event.currentTarget.style.color = "rgba(200,200,220,0.6)";
          }}
          onMouseLeave={(event) => {
            event.currentTarget.style.color = "rgba(200,200,220,0.35)";
          }}
        >
          清空
        </button>
      </div>

      <div style={{ position: "relative", zIndex: 1, flex: 1, overflowY: "auto", padding: 16 }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: messageGlowOpacity,
            background:
              "radial-gradient(ellipse at 50% 60%, rgba(255,185,70,0.1) 0%, transparent 70%)",
            transition: "opacity 6s ease",
            pointerEvents: "none",
          }}
        />
        <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", gap: 12 }}>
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
                  borderRadius: msg.role === "assistant" ? "10px 16px 16px 16px" : "16px 10px 16px 16px",
                  background:
                    msg.role === "assistant"
                      ? isWarmPhase
                        ? "rgba(28,24,44,0.88)"
                        : "rgba(22,26,52,0.88)"
                      : isWarmPhase
                        ? "rgba(40,35,65,0.55)"
                        : "rgba(35,45,90,0.55)",
                  border:
                    msg.role === "assistant"
                      ? `1px solid ${isWarmPhase ? "rgba(200,160,80,0.22)" : "rgba(100,88,198,0.32)"}`
                      : `1px solid ${isWarmPhase ? "rgba(200,160,80,0.18)" : "rgba(126,198,255,0.3)"}`,
                  transition: "border-color 6s ease, background-color 6s ease",
                  lineHeight: 1.7,
                  fontSize: 14,
                  fontWeight: 300,
                  color: "rgba(235,228,210,0.9)",
                  whiteSpace: "pre-wrap",
                }}
              >
                {msg.content}
                {streamingMessageId === msg.id ? (
                  <motion.span initial={{ opacity: 0.2 }} animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 0.9, repeat: Infinity }} style={{ marginLeft: 2 }}>
                    ▋
                  </motion.span>
                ) : null}
              </motion.div>
            ))}
          </AnimatePresence>
          {loading ? <div className="small muted">Lumara 正在整理语言…</div> : null}
          <div ref={bottomRef} />
        </div>
      </div>

      <div style={{ position: "relative", zIndex: 1, borderTop: "1px solid var(--line-soft)", padding: 12, display: "flex", alignItems: "center", gap: 8 }}>
        <button
          className="chat-voice-button"
          type="button"
          onClick={() => (isRecording ? stopRecording() : void startRecording())}
          disabled={transcribing}
          aria-label={isRecording ? "停止录音" : "开始录音"}
          style={{
            position: "relative",
            width: 36,
            height: 36,
            display: "grid",
            placeItems: "center",
            flex: "0 0 auto",
            borderRadius: "50%",
            border: isRecording ? "1px solid rgba(255,100,100,0.5)" : "1px solid rgba(255,255,255,0.1)",
            background: "transparent",
            color: isRecording ? "rgba(255,120,120,0.8)" : "rgba(180,180,210,0.5)",
            cursor: transcribing ? "not-allowed" : "pointer",
            opacity: transcribing ? 0.5 : 1,
            outline: "none",
          }}
        >
          <MicrophoneIcon />
          {isRecording ? (
            <span
              style={{
                position: "absolute",
                top: 5,
                right: 5,
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: "rgba(255,100,100,0.95)",
              }}
            />
          ) : null}
        </button>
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
            height: 44,
            borderRadius: 22,
            border: "1px solid rgba(255,255,255,0.1)",
            background: "rgba(255,255,255,0.04)",
            padding: "12px 16px",
            fontWeight: 300,
          }}
        />

        <button
          className="chat-send-button"
          type="button"
          onClick={() => void sendMessage()}
          disabled={loading || !input.trim()}
          aria-label="发送"
          style={{
            width: 44,
            height: 44,
            display: "grid",
            placeItems: "center",
            flex: "0 0 auto",
            borderRadius: "50%",
            border: input.trim() ? "1px solid rgba(255,185,70,0.55)" : "1px solid rgba(255,185,70,0.3)",
            background: "rgba(255,185,70,0.15)",
            color: "rgba(255,200,100,0.85)",
            cursor: loading || !input.trim() ? "not-allowed" : "pointer",
            opacity: input.trim() ? 1 : 0.4,
            outline: "none",
          }}
        >
          <SendArrowIcon />
        </button>
      </div>

      <div className="small muted" style={{ position: "relative", zIndex: 1, padding: "0 14px 10px" }}>
        {composerHint}
      </div>

      {voiceError ? (
        <div className="small" style={{ position: "relative", zIndex: 1, padding: "0 14px 10px", color: "var(--accent-danger)" }}>
          {voiceError}
        </div>
      ) : null}

      {routeInvite ? (
        <div style={{ position: "absolute", inset: 0, background: "rgba(2,3,8,0.74)", display: "grid", placeItems: "center", padding: 18, zIndex: 10 }}>
          <div className="panel" style={{ padding: 16, width: "min(330px, 100%)" }}>
            <p className="small muted" style={{ marginTop: 0 }}>
              {routeInvite.title}
            </p>
            <p style={{ marginTop: 8, lineHeight: 1.8 }}>{routeInvite.body}</p>
            <div style={{ display: "flex", gap: 10 }}>
              <button className="lumara-button" onClick={() => setRouteInvite(null)} style={{ flex: 1, height: 40 }}>
                先继续聊
              </button>
              <button className="lumara-button lumara-button-primary" onClick={() => void handleInviteConfirm()} style={{ flex: 1, height: 40 }}>
                {routeInvite.confirmText}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {interruptAction ? (
        <div style={{ position: "absolute", inset: 0, background: "rgba(2,3,8,0.72)", display: "grid", placeItems: "center", padding: 18, zIndex: 10 }}>
          <div className="panel" style={{ padding: 16 }}>
            <p className="small muted" style={{ marginTop: 0 }}>
              先做这一件事
            </p>
            <p style={{ marginTop: 6, lineHeight: 1.7 }}>{interruptAction}</p>
            <button className="lumara-button" onClick={() => setInterruptAction(null)} style={{ width: "100%", height: 40 }}>
              完成了，继续聊
            </button>
          </div>
        </div>
      ) : null}

      {crisisAlert ? (
        <div style={{ position: "absolute", inset: 0, background: "rgba(2,3,8,0.84)", display: "grid", placeItems: "center", padding: 18, zIndex: 10 }}>
          <div className="panel" style={{ padding: 16, borderColor: "rgba(255,138,124,0.45)" }}>
            <p style={{ marginTop: 0, lineHeight: 1.8 }}>{crisisAlert}</p>
            <button className="lumara-button" onClick={() => setCrisisAlert(null)} style={{ width: "100%", height: 40 }}>
              我知道了
            </button>
          </div>
        </div>
      ) : null}
      <style jsx>{`
        .chat-voice-button:hover {
          border-color: rgba(255, 255, 255, 0.25) !important;
          color: rgba(220, 220, 240, 0.72) !important;
        }

        .chat-voice-button:focus-visible,
        .chat-send-button:focus-visible {
          box-shadow: 0 0 0 2px rgba(255, 185, 70, 0.3);
        }

        .chat-send-button:hover:not(:disabled) {
          background: rgba(255, 185, 70, 0.25) !important;
        }

        .chat-send-button:active:not(:disabled),
        .chat-voice-button:active:not(:disabled) {
          transform: scale(0.97);
        }

        input.lumara-field:focus {
          border-color: rgba(255, 185, 70, 0.25) !important;
        }
      `}</style>
    </section>
  );
}
