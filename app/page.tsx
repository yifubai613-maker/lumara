"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

type LightParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  period: number;
};

function createLightParticle(width: number, height: number): LightParticle {
  return {
    x: Math.random() * width,
    y: Math.random() * height * 0.58,
    vx: -0.3 + Math.random() * 0.6,
    vy: -0.3 + Math.random() * 0.6,
    size: 1.5 + Math.random() * 1.5,
    alpha: 0.5 + Math.random() * 0.3,
    phase: Math.random() * Math.PI * 2,
    period: 2000 + Math.random() * 3000,
  };
}

function HomeLightCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<LightParticle[]>([]);
  const startRef = useRef(0);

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
      particlesRef.current = Array.from({ length: 20 }, () => createLightParticle(width, height));
    };

    const drawLightColumn = (sourceX: number, sourceY: number, breath: number, intro: number) => {
      ctx.save();
      ctx.globalAlpha = intro;
      ctx.filter = "blur(8px)";
      const column = ctx.createLinearGradient(sourceX, 0, sourceX, sourceY);
      column.addColorStop(0, "rgba(255,200,80,0)");
      column.addColorStop(1, `rgba(255,200,80,${0.25 * breath})`);
      ctx.fillStyle = column;
      ctx.beginPath();
      ctx.moveTo(sourceX - 30, 0);
      ctx.lineTo(sourceX + 30, 0);
      ctx.lineTo(sourceX + 2, sourceY);
      ctx.lineTo(sourceX - 2, sourceY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawReflection = (sourceX: number, sourceY: number, time: number, intro: number) => {
      for (let i = 0; i < 4; i += 1) {
        const y = sourceY + 20 + i * 18 + Math.sin(time / 700 + i) * 2.5;
        const waveWidth = 72 + i * 24;
        const highlight = ctx.createRadialGradient(sourceX, y, 0, sourceX, y, waveWidth / 2);
        highlight.addColorStop(0, `rgba(255,220,120,${0.15 * intro})`);
        highlight.addColorStop(0.55, `rgba(255,220,120,${0.06 * intro})`);
        highlight.addColorStop(1, "rgba(255,220,120,0)");
        ctx.fillStyle = highlight;
        ctx.fillRect(sourceX - waveWidth / 2, y - 12, waveWidth, 24);

        ctx.beginPath();
        for (let x = sourceX - waveWidth / 2; x <= sourceX + waveWidth / 2; x += 4) {
          const local = x - sourceX;
          const lineY = y + Math.sin(local * 0.12 + time / 420 + i) * (2 + i * 0.3);
          if (x === sourceX - waveWidth / 2) {
            ctx.moveTo(x, lineY);
          } else {
            ctx.lineTo(x, lineY);
          }
        }
        ctx.strokeStyle = `rgba(255,220,120,${0.12 * intro})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    };

    const drawParticles = (sourceX: number, time: number, intro: number) => {
      particlesRef.current.forEach((particle) => {
        particle.x += particle.vx;
        particle.y += particle.vy;

        if (particle.x < -8) particle.x = width + 8;
        if (particle.x > width + 8) particle.x = -8;
        if (particle.y < -8) particle.y = height * 0.58;
        if (particle.y > height * 0.62) particle.y = -8;

        const distanceToColumn = Math.abs(particle.x - sourceX);
        const columnBoost = Math.max(0, 1 - distanceToColumn / 86) * 0.35;
        const breathing = 0.65 + Math.sin((time / particle.period) * Math.PI * 2 + particle.phase) * 0.35;
        const alpha = Math.min(0.92, (particle.alpha * breathing + columnBoost) * intro);

        ctx.beginPath();
        ctx.fillStyle = `rgba(255,210,100,${alpha})`;
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    const draw = (time: number) => {
      if (!startRef.current) {
        startRef.current = time;
      }

      const elapsed = time - startRef.current;
      const intro = Math.min(1, elapsed / 2000);
      const sourceX = width * 0.5;
      const sourceY = height * 0.72;
      const breathWave = (Math.sin((time / 4000) * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      const sourceRadius = 3 + breathWave * 2;
      const haloRadius = 80 + breathWave * 30;

      ctx.clearRect(0, 0, width, height);
      drawParticles(sourceX, time, intro);
      drawLightColumn(sourceX, sourceY, 0.8 + breathWave * 0.2, intro);
      drawReflection(sourceX, sourceY, time, intro);

      const halo = ctx.createRadialGradient(sourceX, sourceY, 0, sourceX, sourceY, haloRadius);
      halo.addColorStop(0, `rgba(255,220,140,${0.28 * intro})`);
      halo.addColorStop(0.18, `rgba(255,200,80,${0.12 * intro})`);
      halo.addColorStop(1, "rgba(255,200,80,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sourceX, sourceY, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.fillStyle = `rgba(255,220,140,${0.9 * intro})`;
      ctx.arc(sourceX, sourceY, sourceRadius, 0, Math.PI * 2);
      ctx.fill();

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

  return <canvas ref={canvasRef} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: 0 }} />;
}

/*
  首页（移动端 Landing）说明：
  1. 保留原首页文字和两个入口按钮。
  2. 动效层改为 Canvas：远处光源、向上光柱、水面倒影和漂浮光粒。
*/
export default function HomePage() {
  return (
    <main className="mobile-shell">
      <section className="lumara-screen" style={{ minHeight: "100dvh" }}>
        <HomeLightCanvas />

        <div className="lumara-content" style={{ minHeight: "calc(100dvh - 68px)", display: "flex", flexDirection: "column", zIndex: 1 }}>
          <div style={{ textAlign: "center" }}>
            <p className="small muted" style={{ margin: 0 }}>Lumara · 彼岸的光</p>
            <h1
              className="lumara-title home-title"
              style={{ marginTop: 44, textAlign: "center" }}
            >
              夜深时，
              <br />
              先把你接住。
            </h1>
            <div className="home-divider" />
            <p className="lumara-subtitle home-subtitle" style={{ textAlign: "center" }}>
              不需要解释。先选一个最接近的状态，
              <br />
              或者直接说出最难受的一句话。
            </p>
          </div>

          <div style={{ flex: 1 }} />

          <div className="home-actions" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
            <Link
              href="/wheel"
              className="lumara-button home-primary-button"
              style={{
                width: 200,
                height: 48,
                display: "grid",
                placeItems: "center",
              }}
            >
              开始体验
            </Link>
            <Link
              href="/chat"
              className="lumara-button home-secondary-button"
              style={{
                width: 200,
                height: 40,
                display: "grid",
                placeItems: "center",
              }}
            >
              直接进入对话
            </Link>
          </div>
        </div>

        <style jsx>{`
          .home-title {
            opacity: 0;
            transform: translateY(16px);
            animation: homeTitleIn 800ms ease-out 400ms forwards;
          }

          .home-subtitle {
            opacity: 0;
            animation: homeFadeIn 600ms ease-out 900ms forwards;
          }

          .home-divider {
            width: 40px;
            height: 1px;
            margin: 18px auto 0;
            opacity: 0;
            background: linear-gradient(90deg, transparent, rgba(255, 200, 100, 0.5), transparent);
            animation: homeFadeIn 500ms ease-out 1400ms forwards;
          }

          .home-actions {
            opacity: 0;
            transform: translateY(12px);
            animation: homeActionsIn 600ms ease-out 2000ms forwards;
          }

          .home-primary-button {
            border-radius: 24px;
            border: 1px solid rgba(255, 185, 80, 0.35);
            background: rgba(255, 185, 70, 0.12);
            color: rgba(255, 210, 120, 0.9);
            font-size: 15px;
            font-weight: 500;
            letter-spacing: 0.05em;
            box-shadow: 0 0 24px rgba(255, 185, 70, 0.12);
          }

          .home-primary-button:hover,
          .home-primary-button:focus-visible {
            background: rgba(255, 185, 70, 0.2);
            box-shadow: 0 0 30px rgba(255, 185, 70, 0.25);
          }

          .home-primary-button:active,
          .home-secondary-button:active {
            transform: scale(0.97);
            transition-duration: 150ms;
          }

          .home-secondary-button {
            border-radius: 20px;
            border: 1px solid rgba(255, 255, 255, 0.1);
            background: transparent;
            color: rgba(200, 200, 220, 0.45);
            font-size: 13px;
            box-shadow: none;
          }

          .home-secondary-button:hover,
          .home-secondary-button:focus-visible {
            border-color: rgba(255, 255, 255, 0.2);
            background: transparent;
            color: rgba(200, 200, 220, 0.7);
            box-shadow: none;
          }

          @keyframes homeTitleIn {
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }

          @keyframes homeFadeIn {
            to {
              opacity: 1;
            }
          }

          @keyframes homeActionsIn {
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }
        `}</style>
      </section>
    </main>
  );
}
