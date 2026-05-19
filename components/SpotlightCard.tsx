"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { RefObject, useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "@/lib/store";

type DustParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
};

type GlowSpot = {
  left: number;
  top: number;
};

function isInsideBeam(x: number, y: number, width: number, height: number) {
  const maxX = width * 0.72;
  const maxY = height * 0.58;
  if (x < -20 || y < -20 || x > maxX || y > maxY) return false;

  const topSlope = (height * 0.1 + 20) / (maxX + 20);
  const bottomSlope = (maxY + 20) / (maxX + 20);
  const localX = x + 20;

  return y >= -20 + localX * topSlope && y <= -20 + localX * bottomSlope;
}

function createDust(width: number, height: number): DustParticle {
  let x = Math.random() * width * 0.7;
  let y = Math.random() * height * 0.55;

  for (let i = 0; i < 12 && !isInsideBeam(x, y, width, height); i += 1) {
    x = Math.random() * width * 0.7;
    y = Math.random() * height * 0.55;
  }

  return {
    x,
    y,
    vx: -0.15 + Math.random() * 0.3,
    vy: -0.08 + Math.random() * 0.16,
    size: 1 + Math.random(),
    phase: Math.random() * Math.PI * 2,
  };
}

function SpotlightBeamCanvas({ pulse }: { pulse: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dustRef = useRef<DustParticle[]>([]);
  const pulseRef = useRef(0);
  const lastPulseRef = useRef(0);

  useEffect(() => {
    if (!pulse || pulse === lastPulseRef.current) return;
    lastPulseRef.current = pulse;
    pulseRef.current = 0.3;
  }, [pulse]);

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
      dustRef.current = Array.from({ length: 25 }, () => createDust(width, height));
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);

      const breath = 0.85 + Math.sin(time / 4000 * Math.PI * 2) * 0.2;
      const rotate = Math.sin(time / 30000 * Math.PI * 2) * (Math.PI / 90);
      const opacity = Math.min(1.05, Math.max(0.65, breath + pulseRef.current));

      ctx.save();
      ctx.translate(-20, -20);
      ctx.rotate(rotate);
      ctx.translate(20, 20);
      ctx.globalAlpha = opacity;
      ctx.filter = "blur(40px)";
      const beam = ctx.createLinearGradient(-20, -20, width * 0.7, height * 0.55);
      beam.addColorStop(0, "rgba(255,185,80,0.18)");
      beam.addColorStop(1, "rgba(255,185,80,0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-20, -20);
      ctx.lineTo(width * 0.7, height * 0.18);
      ctx.lineTo(width * 0.7, height * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.filter = "none";
      dustRef.current.forEach((dust) => {
        dust.x += dust.vx;
        dust.y += dust.vy;

        if (!isInsideBeam(dust.x, dust.y, width, height)) {
          dust.vx *= -1;
          dust.vy *= -1;
          dust.x += dust.vx * 4;
          dust.y += dust.vy * 4;
        }

        const dustAlpha = 0.2 + Math.sin(time / 900 + dust.phase) * 0.2;
        ctx.beginPath();
        ctx.fillStyle = `rgba(255,210,120,${Math.max(0.06, dustAlpha)})`;
        ctx.arc(dust.x, dust.y, dust.size, 0, Math.PI * 2);
        ctx.fill();
      });

      if (pulseRef.current > 0) {
        pulseRef.current = Math.max(0, pulseRef.current - 0.018);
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
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}

function getCardCenter(cardRef: RefObject<HTMLDivElement>, hostRef: RefObject<HTMLElement>): GlowSpot | null {
  const card = cardRef.current;
  const host = hostRef.current;
  if (!card || !host) return null;

  const cardRect = card.getBoundingClientRect();
  const hostRect = host.getBoundingClientRect();

  return {
    left: cardRect.left - hostRect.left + cardRect.width / 2,
    top: cardRect.top - hostRect.top + cardRect.height / 2,
  };
}

/*
  探照灯组件说明：
  1. Canvas 绘制左上暖光光束和光束内漂浮尘埃。
  2. 优点卡片按 900ms 节奏逐一出现，光斑跟随当前卡片中心。
  3. 所有卡片照亮后显示最终提示。
*/
export function SpotlightCard() {
  const router = useRouter();
  const points = useAppStore((s) => s.spotlightPoints);
  const hostRef = useRef<HTMLElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [visibleCount, setVisibleCount] = useState(0);
  const [beamPulse, setBeamPulse] = useState(0);
  const [glowSpot, setGlowSpot] = useState<GlowSpot>({ left: 140, top: 420 });
  const [finalVisible, setFinalVisible] = useState(false);
  const [haloIds, setHaloIds] = useState<Record<number, number>>({});

  const displayPoints = useMemo(
    () =>
      (points.length > 0
        ? points
        : [
            "你在很痛的时候，依然在认真表达感受。",
            "你没有把情绪压成沉默，而是选择说出来。",
            "你在混乱里仍在寻找清晰，这是你的力量。",
          ]).slice(0, 5),
    [points],
  );

  useEffect(() => {
    setVisibleCount(0);
    setFinalVisible(false);
    setHaloIds({});

    displayPoints.forEach((_, index) => {
      window.setTimeout(() => {
        setVisibleCount((current) => Math.max(current, index + 1));
        setBeamPulse(Date.now() + index);
        setHaloIds((current) => ({ ...current, [index]: Date.now() + index }));
      }, index * 900);
    });

    const finalTimer = window.setTimeout(() => {
      setFinalVisible(true);
    }, Math.max(0, (displayPoints.length - 1) * 900) + 1500);

    return () => {
      window.clearTimeout(finalTimer);
    };
  }, [displayPoints]);

  useEffect(() => {
    const index = visibleCount - 1;
    if (index < 0) return;

    window.requestAnimationFrame(() => {
      const spot = getCardCenter({ current: cardRefs.current[index] }, hostRef);
      if (spot) {
        setGlowSpot(spot);
      }
    });
  }, [visibleCount]);

  return (
    <section ref={hostRef} className="lumara-screen" style={{ minHeight: "100dvh" }}>
      <div style={{ position: "absolute", inset: 0, zIndex: 1, pointerEvents: "none" }}>
        <SpotlightBeamCanvas pulse={beamPulse} />
      </div>

      <div
        style={{
          position: "absolute",
          left: glowSpot.left - 90,
          top: glowSpot.top - 90,
          width: 180,
          height: 180,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(255,200,100,0.12) 0%, transparent 70%)",
          transition: "all 1.2s ease",
          zIndex: 2,
          pointerEvents: "none",
        }}
      />

      <div className="lumara-content" style={{ zIndex: 3 }}>
        <p className="small muted" style={{ margin: 0, textAlign: "center" }}>优点探照灯</p>
        <h2 className="lumara-title" style={{ marginTop: 18, textAlign: "center" }}>
          这些，
          <br />
          是我们看见的你。
        </h2>
        <p className="lumara-subtitle" style={{ textAlign: "center" }}>
          不急着证明什么。先把已经存在的力量照出来。
        </p>

        <div style={{ maxWidth: 280, margin: "38px auto 0", display: "flex", flexDirection: "column", gap: 14 }}>
          {displayPoints.map((point, index) => {
            const visible = index < visibleCount;
            return (
              <motion.div
                key={`${point}-${index}`}
                ref={(node) => {
                  cardRefs.current[index] = node;
                }}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 16 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                style={{
                  position: "relative",
                  display: visible ? "block" : "none",
                  overflow: "hidden",
                  borderRadius: 16,
                  border: "1px solid rgba(255,185,80,0.15)",
                  borderLeft: "3px solid rgba(255,185,80,0.6)",
                  background: "rgba(20,18,40,0.75)",
                  padding: "18px 16px",
                  color: "rgba(235,228,210,0.92)",
                  fontSize: 14,
                  lineHeight: 1.7,
                  boxShadow: "2px 0 12px rgba(255,185,60,0.4)",
                }}
              >
                {haloIds[index] ? (
                  <span
                    key={haloIds[index]}
                    style={{
                      position: "absolute",
                      left: -10,
                      top: -10,
                      width: 60,
                      height: 60,
                      borderRadius: "50%",
                      background: "radial-gradient(circle, rgba(255,200,80,0.35) 0%, transparent 70%)",
                      animation: "cardHalo 800ms ease-out forwards",
                      pointerEvents: "none",
                    }}
                  />
                ) : null}
                <span
                  style={{
                    position: "absolute",
                    left: -3,
                    top: 0,
                    bottom: 0,
                    width: 3,
                    background: "rgba(255,185,80,0.6)",
                    boxShadow: "2px 0 12px rgba(255,185,60,0.4)",
                    animation: visible ? "lineGlow 400ms ease-out 200ms both" : undefined,
                  }}
                />
                <span style={{ position: "relative", zIndex: 1 }}>{point}</span>
              </motion.div>
            );
          })}
        </div>

        {finalVisible ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 2 }}
            style={{
              position: "relative",
              maxWidth: 280,
              margin: "22px auto 0",
              textAlign: "center",
              color: "rgba(255,200,120,0.65)",
              fontSize: 13,
            }}
          >
            这些，是你一直都有的。
            <span
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: "calc(100% + 8px)",
                height: 1,
                background: "linear-gradient(90deg, transparent, rgba(255,200,100,0.4), transparent)",
              }}
            />
          </motion.div>
        ) : null}

        <div style={{ display: "flex", gap: 10, marginTop: 36 }}>
          <button className="lumara-button" onClick={() => router.push("/chat")} style={{ flex: 1, height: 42 }}>
            回到对话
          </button>
          <button className="lumara-button lumara-button-warm" onClick={() => router.push("/ritual")} style={{ flex: 1, height: 42 }}>
            结束仪式
          </button>
        </div>
      </div>

      <style jsx>{`
        @keyframes cardHalo {
          0% {
            opacity: 0;
            transform: scale(0.45);
          }
          35% {
            opacity: 1;
          }
          100% {
            opacity: 0;
            transform: scale(1.7);
          }
        }

        @keyframes lineGlow {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
      `}</style>
    </section>
  );
}
