"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAppStore } from "@/lib/store";

type MementoShape = "stone" | "leaf" | "feather";

interface RiverDrop {
  id: number;
  text: string;
  shape: MementoShape;
}

interface FloatingMemento extends RiverDrop {
  x: number;
  y: number;
  vx: number;
  bornAt: number;
  phase: number;
}

const SHAPE_LABEL: Record<MementoShape, string> = {
  stone: "石子",
  leaf: "叶子",
  feather: "羽毛",
};

function getShapeByText(text: string): MementoShape {
  const length = Array.from(text.trim()).length;
  if (length < 6) return "stone";
  if (length <= 12) return "leaf";
  return "feather";
}

function drawMemento(ctx: CanvasRenderingContext2D, item: FloatingMemento, time: number) {
  const age = (time - item.bornAt) / 1000;
  const alpha = Math.max(0, 1 - age / 7);
  const bob = Math.sin(time / 520 + item.phase) * 5;

  ctx.save();
  ctx.translate(item.x, item.y + bob);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = "rgba(240,238,232,0.62)";
  ctx.fillStyle = "rgba(190,184,214,0.16)";
  ctx.lineWidth = 1.4;

  if (item.shape === "stone") {
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (item.shape === "leaf") {
    ctx.beginPath();
    ctx.moveTo(-15, 1);
    ctx.quadraticCurveTo(-2, -14, 16, -2);
    ctx.quadraticCurveTo(2, 12, -15, 1);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-11, 1);
    ctx.lineTo(11, -2);
    ctx.stroke();
  }

  if (item.shape === "feather") {
    ctx.beginPath();
    ctx.moveTo(-16, 8);
    ctx.quadraticCurveTo(5, -18, 22, -8);
    ctx.quadraticCurveTo(8, -2, -16, 8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-13, 6);
    ctx.lineTo(18, -8);
    ctx.stroke();
  }

  ctx.restore();
}

function RiverCanvas({ drop }: { drop: RiverDrop | null }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const floatersRef = useRef<FloatingMemento[]>([]);

  useEffect(() => {
    if (!drop) return;

    floatersRef.current.push({
      ...drop,
      x: 72,
      y: 64 + Math.random() * 28,
      vx: 0.4 + Math.random() * 0.5,
      bornAt: performance.now(),
      phase: Math.random() * Math.PI * 2,
    });
  }, [drop]);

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

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);

      const waveColors = [
        "rgba(100,170,200,0.06)",
        "rgba(100,170,200,0.07)",
        "rgba(100,170,200,0.08)",
        "rgba(100,170,200,0.095)",
        "rgba(100,170,200,0.11)",
      ];

      waveColors.forEach((color, index) => {
        const amplitude = 7 + index * 3;
        const baseY = height * (0.28 + index * 0.1);
        const speed = time * (0.00045 + index * 0.00008);

        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += 8) {
          const y =
            baseY +
            Math.sin(x * (0.012 + index * 0.002) + speed) * amplitude +
            Math.sin(x * 0.026 - speed * 1.8) * (amplitude * 0.38);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      });

      for (let i = 0; i < 5; i += 1) {
        const pulse = 0.55 + Math.sin(time / (720 + i * 110) + i) * 0.28;
        const x = ((time * (0.012 + i * 0.003) + i * 92) % (width + 120)) - 60;
        const y = height * (0.32 + i * 0.1) + Math.sin(time / 680 + i) * 10;
        const glow = ctx.createRadialGradient(x, y, 0, x, y, 46);
        glow.addColorStop(0, `rgba(180,225,245,${0.14 * pulse})`);
        glow.addColorStop(0.35, `rgba(135,200,225,${0.07 * pulse})`);
        glow.addColorStop(1, "rgba(100,170,200,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(x - 48, y - 48, 96, 96);
      }

      floatersRef.current = floatersRef.current
        .map((item) => ({ ...item, x: item.x + item.vx }))
        .filter((item) => item.x < width + 40 && time - item.bornAt < 7600);

      floatersRef.current.forEach((item) => drawMemento(ctx, item, time));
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

  return <canvas ref={canvasRef} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}

/*
  河流结束仪式组件说明：
  1. Canvas 绘制 5 层低透明正弦波与 5 个流光高光点。
  2. “留下”后文字先做抛物线飞落，再触发涟漪和漂浮物。
  3. 漂浮物按文字长度映射为石子、叶子、羽毛，并随波漂走淡出。
*/
export function RiverRitual() {
  const router = useRouter();
  const memento = useAppStore((s) => s.ritualMemento);
  const setMemento = useAppStore((s) => s.setRitualMemento);
  const [submitted, setSubmitted] = useState(false);
  const [showMessage, setShowMessage] = useState(false);
  const [flyingDrop, setFlyingDrop] = useState<RiverDrop | null>(null);
  const [riverDrop, setRiverDrop] = useState<RiverDrop | null>(null);
  const [rippleId, setRippleId] = useState(0);

  const submitMemento = () => {
    const text = memento.trim();
    if (!text) return;

    const drop = {
      id: Date.now(),
      text,
      shape: getShapeByText(text),
    };

    setSubmitted(true);
    setShowMessage(false);
    setFlyingDrop(drop);

    window.setTimeout(() => {
      setRiverDrop(drop);
      setRippleId(drop.id);
      setFlyingDrop(null);
    }, 1600);

    window.setTimeout(() => {
      setShowMessage(true);
    }, 2000);
  };

  return (
    <section className="lumara-screen" style={{ minHeight: "100dvh", paddingBottom: 24 }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: "42%",
          opacity: submitted ? 1 : 0,
          transition: "opacity 6s ease",
          background:
            "linear-gradient(180deg, rgba(255,199,100,0) 0%, rgba(255,199,100,0.08) 38%, rgba(126,198,255,0.12) 100%)",
          pointerEvents: "none",
          zIndex: 1,
        }}
      />

      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "46%", zIndex: 1 }}>
        <RiverCanvas drop={riverDrop} />
      </div>

      {rippleId ? (
        <div key={rippleId} style={{ position: "absolute", left: "50%", bottom: "30%", zIndex: 3, pointerEvents: "none" }}>
          {[0, 1, 2].map((index) => (
            <span
              key={index}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: 12,
                height: 12,
                border: "1px solid rgba(180,225,245,0.46)",
                borderRadius: "50%",
                transform: "translate(-50%, -50%)",
                animation: `riverRipple 1.8s ease-out ${index * 220}ms forwards`,
              }}
            />
          ))}
        </div>
      ) : null}

      {flyingDrop ? (
        <motion.div
          key={flyingDrop.id}
          initial={{ x: "-50%", y: 0, opacity: 1, scale: 1 }}
          animate={{ x: ["-50%", "-46%", "-50%"], y: [0, -116, -18], opacity: [1, 1, 0], scale: [1, 1.08, 0.72] }}
          transition={{ duration: 1.6, ease: "easeInOut" }}
          style={{
            position: "absolute",
            left: "50%",
            bottom: 146,
            zIndex: 4,
            maxWidth: 220,
            padding: "10px 14px",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 14,
            background: "rgba(12,10,24,0.86)",
            color: "var(--text-soft)",
            boxShadow: "0 0 24px rgba(126,198,255,0.16)",
            whiteSpace: "nowrap",
          }}
        >
          {flyingDrop.text}
        </motion.div>
      ) : null}

      <div className="lumara-content" style={{ minHeight: "calc(100dvh - 64px)", display: "flex", flexDirection: "column" }}>
        <div style={{ textAlign: "center" }}>
          <p className="small muted" style={{ margin: 0 }}>结束仪式</p>
          <h2 className="lumara-title" style={{ marginTop: 44 }}>
            离开前，
            <br />
            留下一句话。
          </h2>
          <p className="lumara-subtitle">
            它会落入河岸。你不需要现在解决所有事。
          </p>
        </div>

        <div style={{ flex: 1 }} />

        {showMessage ? (
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              margin: "0 0 14px",
              textAlign: "center",
              color: "rgba(240,238,232,0.72)",
              lineHeight: 1.7,
            }}
          >
            它留在河岸了。你随时可以回来看它。
          </motion.p>
        ) : null}

        <div style={{ display: "flex", gap: 10 }}>
          <input
            className="lumara-field"
            value={memento}
            onChange={(event) => setMemento(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submitMemento();
              }
            }}
            placeholder="我好多了，你有什么变化吗？"
            style={{
              flex: 1,
              height: 48,
              padding: "0 14px",
              fontSize: 15,
            }}
          />
          <button
            className="lumara-button lumara-button-primary"
            onClick={submitMemento}
            disabled={!memento.trim()}
            style={{
              minWidth: 86,
              height: 48,
              fontSize: 16,
              fontWeight: 500,
            }}
          >
            留下
          </button>
        </div>

        <button
          className="lumara-button"
          onClick={() => router.push("/wheel")}
          style={{
            width: "100%",
            height: 42,
            marginTop: 14,
            fontSize: 15,
          }}
        >
          回到岸上
        </button>
      </div>

      <style jsx>{`
        @keyframes riverRipple {
          0% {
            opacity: 0.72;
            width: 12px;
            height: 12px;
          }
          100% {
            opacity: 0;
            width: 136px;
            height: 58px;
          }
        }
      `}</style>
    </section>
  );
}
