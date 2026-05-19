"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type WarmSpark = {
  id: number;
  left: string;
  bottom: string;
  delay: number;
};

type FlyingText = {
  id: number;
  text: string;
};

type VortexParticle = {
  angle: number;
  baseRadius: number;
  radius: number;
  speed: number;
  ellipse: number;
  size: number;
  color: string;
};

type BurstParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: string;
};

function createParticle(index: number): VortexParticle {
  const baseRadius = 24 + Math.random() * 190;

  return {
    angle: Math.random() * Math.PI * 2,
    baseRadius,
    radius: baseRadius,
    speed: 0.008 + Math.random() * 0.012,
    ellipse: 0.48 + Math.random() * 0.34,
    size: 1 + Math.random() * 2,
    color: Math.random() > 0.5 ? "160,100,255" : "100,80,200",
  };
}

function AbyssVortexCanvas({
  pulseSignal,
  onPulseDrained,
}: {
  pulseSignal: number;
  onPulseDrained: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<VortexParticle[]>([]);
  const burstRef = useRef<BurstParticle[]>([]);
  const pulseRef = useRef(0);
  const lastPulseSignalRef = useRef(0);

  useEffect(() => {
    particlesRef.current = Array.from({ length: 120 }, (_, index) => createParticle(index));
  }, []);

  useEffect(() => {
    if (!pulseSignal || pulseSignal === lastPulseSignalRef.current) return;

    lastPulseSignalRef.current = pulseSignal;
    pulseRef.current = 1;

    for (let i = 0; i < 60; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.4 + Math.random() * 2.8;
      burstRef.current.push({
        x: Math.cos(angle) * 8,
        y: Math.sin(angle) * 8,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        size: 1 + Math.random() * 2.2,
        color: Math.random() > 0.45 ? "160,100,255" : "100,80,200",
      });
    }
  }, [pulseSignal]);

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
    };

    const drawSpiralArm = (centerX: number, centerY: number, time: number, offset: number) => {
      ctx.beginPath();
      for (let i = 0; i < 150; i += 1) {
        const s = i / 150;
        const radius = s * 235;
        const angle = time * 0.00055 + offset + s * Math.PI * 4.3;
        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius * 0.58;
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.strokeStyle = "rgba(130,80,230,0.06)";
      ctx.lineWidth = 14;
      ctx.lineCap = "round";
      ctx.stroke();
    };

    const draw = (time: number) => {
      const centerX = width / 2;
      const centerY = height * 0.55;
      const pulse = pulseRef.current;

      ctx.clearRect(0, 0, width, height);

      drawSpiralArm(centerX, centerY, time, 0);
      drawSpiralArm(centerX, centerY, time, Math.PI);

      particlesRef.current.forEach((particle) => {
        particle.angle += particle.speed;
        if (pulse > 0) {
          particle.radius = Math.max(12, particle.radius - pulse * 1.5);
        } else {
          particle.radius += (particle.baseRadius - particle.radius) * 0.025;
        }

        const x = centerX + Math.cos(particle.angle) * particle.radius;
        const y = centerY + Math.sin(particle.angle) * particle.radius * particle.ellipse;
        ctx.beginPath();
        ctx.fillStyle = `rgba(${particle.color},${0.22 + pulse * 0.32})`;
        ctx.arc(x, y, particle.size, 0, Math.PI * 2);
        ctx.fill();
      });

      [18, 32, 46].forEach((radius, index) => {
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([radius * 0.4, radius * 0.2]);
        ctx.lineDashOffset = -time * (0.018 + index * 0.012);
        ctx.strokeStyle = `rgba(160,100,255,${0.18 - index * 0.03})`;
        ctx.lineWidth = 1;
        ctx.ellipse(centerX, centerY, radius, radius * 0.58, time * 0.0002 * (index + 1), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      burstRef.current = burstRef.current
        .map((particle) => {
          const pull = 0.035;
          const dx = -particle.x;
          const dy = -particle.y;
          return {
            ...particle,
            vx: particle.vx + dx * pull * 0.02,
            vy: particle.vy + dy * pull * 0.02,
            x: particle.x + particle.vx,
            y: particle.y + particle.vy,
            life: particle.life - 0.018,
          };
        })
        .filter((particle) => particle.life > 0);

      burstRef.current.forEach((particle) => {
        ctx.beginPath();
        ctx.fillStyle = `rgba(${particle.color},${particle.life})`;
        ctx.arc(centerX + particle.x, centerY + particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
      });

      const coreRadius = 22 + pulse * 8;
      const core = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, coreRadius);
      core.addColorStop(0, "#04030c");
      core.addColorStop(0.58, "rgba(4,3,12,0.92)");
      core.addColorStop(1, "rgba(4,3,12,0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(centerX, centerY, coreRadius, 0, Math.PI * 2);
      ctx.fill();

      if (pulseRef.current > 0) {
        pulseRef.current = Math.max(0, pulseRef.current - 0.018);
        if (pulseRef.current === 0) {
          onPulseDrained();
        }
      }

      frame = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    frame = requestAnimationFrame(draw);

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(frame);
    };
  }, [onPulseDrained]);

  return <canvas ref={canvasRef} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}

/*
  深渊回收站组件说明：
  1. Canvas 全屏绘制漩涡粒子、旋转光圈、螺旋臂和核心暗点。
  2. 用户投入文字时，文字飞向漩涡中心并触发粒子爆发、暖黄光点和反馈文案。
  3. 不落库，不保留用户输入痕迹。
*/
export function AbyssCanvas() {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [flyingText, setFlyingText] = useState<FlyingText | null>(null);
  const [pulseSignal, setPulseSignal] = useState(0);
  const [sparks, setSparks] = useState<WarmSpark[]>([]);
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const addItem = () => {
    const text = input.trim();
    if (!text || flyingText) return;

    const id = Date.now();
    setFlyingText({ id, text });
    setInput("");

    window.setTimeout(() => {
      setFlyingText(null);
      setPulseSignal(id);
      setSparks(
        [0, 1, 2].map((index) => ({
          id: id + index,
          left: `${47 + index * 3}%`,
          bottom: `${38 + index * 2}%`,
          delay: index * 0.12,
        })),
      );
      setFeedbackVisible(true);

      window.setTimeout(() => {
        setFeedbackVisible(false);
      }, 1800);
      window.setTimeout(() => {
        setSparks([]);
      }, 2200);
    }, 1200);
  };

  const startRecording = async () => {
    try {
      setVoiceError(null);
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
        stream.getTracks().forEach((track) => track.stop());

        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (!blob.size) {
          setVoiceError("没有录到声音，请重试。");
          return;
        }

        setTranscribing(true);
        try {
          const file = new File([blob], `abyss-${Date.now()}.webm`, {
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
            return;
          }

          const transcribedText = data.text.trim();
          setInput((current) => (current.trim() ? `${current}\n${transcribedText}` : transcribedText));
        } catch {
          setVoiceError("语音转写失败，请稍后再试。");
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      setVoiceError("无法访问麦克风，请检查浏览器权限。");
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  return (
    <section className="lumara-screen" style={{ minHeight: "100dvh" }}>
      <div style={{ position: "absolute", inset: 0, zIndex: 1, pointerEvents: "none" }}>
        <AbyssVortexCanvas pulseSignal={pulseSignal} onPulseDrained={() => undefined} />
      </div>

      {flyingText ? (
        <motion.div
          key={flyingText.id}
          initial={{ x: "-50%", y: 0, scale: 1, opacity: 1, rotate: 0 }}
          animate={{ x: "-50%", y: "-34vh", scale: 0.3, opacity: 0, rotate: 15 }}
          transition={{ duration: 1.2, ease: "easeOut" }}
          style={{
            position: "absolute",
            left: "50%",
            bottom: 92,
            zIndex: 4,
            maxWidth: 230,
            padding: "10px 14px",
            borderRadius: 14,
            border: "1px solid rgba(255,255,255,0.12)",
            background: "rgba(12,10,24,0.88)",
            color: "var(--text-soft)",
            boxShadow: "0 0 24px rgba(160,100,255,0.18)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {flyingText.text}
        </motion.div>
      ) : null}

      {sparks.map((spark) => (
        <span
          key={spark.id}
          style={{
            position: "absolute",
            left: spark.left,
            bottom: spark.bottom,
            width: 42,
            height: 42,
            borderRadius: "50%",
            transform: "translate(-50%, 0)",
            background: "radial-gradient(circle, rgba(255,232,138,0.86) 0%, rgba(255,232,138,0.24) 34%, rgba(255,232,138,0) 72%)",
            animation: `floatUp 2s ease-out ${spark.delay}s forwards`,
            zIndex: 4,
            pointerEvents: "none",
          }}
        />
      ))}

      {feedbackVisible ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: 158,
            transform: "translateX(-50%)",
            zIndex: 5,
            color: "rgba(240,238,232,0.78)",
            fontSize: 14,
            animation: "abyssFeedback 2.3s ease forwards",
            whiteSpace: "nowrap",
          }}
        >
          扔掉了。不留痕迹。
        </div>
      ) : null}

      <div className="lumara-content" style={{ minHeight: "calc(100dvh - 68px)", display: "flex", flexDirection: "column", zIndex: 2 }}>
        <div>
          <p className="small muted" style={{ margin: 0, textAlign: "center" }}>深渊回收站</p>
          <h2 className="lumara-title" style={{ marginTop: 18, textAlign: "center" }}>
            不能发出去的话，
            <br />
            先扔在这里。
          </h2>
          <p className="lumara-subtitle" style={{ textAlign: "center" }}>
            这里只承接，不评判。扔掉后不留痕迹。
          </p>
        </div>

        <div style={{ flex: 1 }} />

        <div style={{ display: "flex", gap: 8 }}>
          <input
            className="lumara-field"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addItem();
              }
            }}
            placeholder="写下一句你现在最冲动的话…"
            style={{
              flex: 1,
              height: 44,
              padding: "0 12px",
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
            disabled={transcribing || Boolean(flyingText)}
            style={{
              minWidth: 72,
            }}
          >
            {transcribing ? "转写中" : isRecording ? "停止" : "说出"}
          </button>
          <button
            className="lumara-button lumara-button-primary"
            onClick={addItem}
            disabled={!input.trim() || Boolean(flyingText)}
            style={{
              minWidth: 72,
            }}
          >
            投入
          </button>
        </div>

        {voiceError ? (
          <p className="small" style={{ margin: "8px 0 0", color: "var(--accent-danger)" }}>
            {voiceError}
          </p>
        ) : null}

        <button
          className="lumara-button"
          onClick={() => router.push("/chat")}
          style={{
            width: "100%",
            height: 38,
            marginTop: 14,
          }}
        >
          返回聊天
        </button>
      </div>

      <style jsx>{`
        @keyframes floatUp {
          0% {
            opacity: 0;
            transform: translate(-50%, 0) scale(0.72);
          }
          15% {
            opacity: 1;
          }
          100% {
            opacity: 0;
            transform: translate(-50%, -120px) scale(0.18);
          }
        }

        @keyframes abyssFeedback {
          0% {
            opacity: 0;
          }
          13% {
            opacity: 1;
          }
          78% {
            opacity: 1;
          }
          100% {
            opacity: 0;
          }
        }
      `}</style>
    </section>
  );
}
