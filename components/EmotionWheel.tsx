// EmotionWheel.tsx
"use client";
// 「河岸」情绪轮盘组件 - 精确还原版
// 依赖：framer-motion, react-router-dom（或替换useNavigate为props回调）

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

// ─── 类型 ────────────────────────────────────────────────────────────────────
interface Emotion {
  id: string;
  label: string;
  glow: string;       // 光晕颜色
  glowRgb: string;    // RGB用于box-shadow
  Icon: () => JSX.Element;
  position: { top?: string; bottom?: string; left?: string; right?: string; transform?: string };
  shakeType: "heavy" | "blur" | "drip" | "pulse";
}

// ─── SVG图标（线性风格，纯白描边）────────────────────────────────────────────
const StoneIcon = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M8 22 L6 26 L26 26 L24 22 L20 14 L16 10 L12 13 Z" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5" strokeLinejoin="round" fill="rgba(255,255,255,0.08)" />
    <path d="M16 10 L13 16 L20 14" stroke="rgba(255,255,255,0.5)" strokeWidth="1" strokeLinejoin="round" />
  </svg>
);

const FogIcon = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <line x1="6" y1="12" x2="26" y2="12" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="4" y1="17" x2="28" y2="17" stroke="rgba(255,255,255,0.6)" strokeWidth="1.5" strokeLinecap="round" />
    <line x1="8" y1="22" x2="24" y2="22" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const StormIcon = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 4 C10 4 6 9 8 14 C4 14 3 19 7 20 L25 20 C29 19 28 14 24 14 C26 9 22 4 16 4 Z" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5" strokeLinejoin="round" fill="rgba(255,255,255,0.06)" />
    <path d="M13 20 L11 28 L16 22 L14 22 L17 14" stroke="rgba(255,255,255,0.8)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const HeartCrackIcon = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 27 C16 27 4 19 4 11 C4 7.5 6.5 5 10 5 C12.5 5 14.5 6.5 16 8.5 C17.5 6.5 19.5 5 22 5 C25.5 5 28 7.5 28 11 C28 19 16 27 16 27 Z" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5" fill="rgba(255,255,255,0.06)" />
    <path d="M16 9 L14 15 L17 15 L15 23" stroke="rgba(255,255,255,0.85)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// ─── 情绪数据 ─────────────────────────────────────────────────────────────────
const emotions: Emotion[] = [
  {
    id: "suffocate",
    label: "胸口像压着巨石",
    glow: "#c8a96e",
    glowRgb: "200, 169, 110",
    Icon: StoneIcon,
    // 顶部：严格以圆心为基准，向上偏移，形成十字上方
    position: { top: "50%", left: "50%", transform: "translate(-50%, calc(-100% - 56px))" },
    shakeType: "heavy",
  },
  {
    id: "numb",
    label: "麻木，什么都感觉不到",
    glow: "#7ec8e3",
    glowRgb: "126, 200, 227",
    Icon: FogIcon,
    // 右侧：严格居中后向右偏移，形成十字右侧
    position: { top: "50%", left: "50%", transform: "translate(56px, -50%)" },
    shakeType: "blur",
  },
  {
    id: "rage",
    label: "想发疯但发不出来",
    glow: "#b57bee",
    glowRgb: "181, 123, 238",
    Icon: StormIcon,
    // 左侧：严格居中后向左偏移，形成十字左侧
    position: { top: "50%", left: "50%", transform: "translate(calc(-100% - 56px), -50%)" },
    shakeType: "pulse",
  },
  {
    id: "collapse",
    label: "快撑不住了",
    glow: "#e87ea1",
    glowRgb: "232, 126, 161",
    Icon: HeartCrackIcon,
    // 底部：严格以圆心为基准，向下偏移，形成十字下方
    position: { top: "50%", left: "50%", transform: "translate(-50%, 56px)" },
    shakeType: "drip",
  },
];

// ─── 选中动效参数 ─────────────────────────────────────────────────────────────
const shakeVariants: Record<string, object> = {
  heavy: {
    y: [0, 6, -3, 4, 0],
    scale: [1, 0.97, 1.01, 0.98, 1],
    transition: { duration: 0.5, ease: "easeInOut" },
  },
  blur: {
    opacity: [1, 0.4, 0.7, 0.4, 1],
    filter: ["blur(0px)", "blur(3px)", "blur(1px)", "blur(3px)", "blur(0px)"],
    transition: { duration: 0.6 },
  },
  drip: {
    y: [0, 4, 8, 4, 0],
    transition: { duration: 0.5, ease: "easeInOut" },
  },
  pulse: {
    scale: [1, 1.06, 0.97, 1.04, 1],
    rotate: [0, -2, 2, -1, 0],
    transition: { duration: 0.5 },
  },
};

// ─── 组件 ─────────────────────────────────────────────────────────────────────
interface EmotionWheelProps {
  onSelect: (emotionId: string, emotionLabel: string) => void;
}

export default function EmotionWheel({ onSelect }: EmotionWheelProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [animating, setAnimating] = useState<string | null>(null);
  const [textInput, setTextInput] = useState("");

  const handleSelect = (emotion: Emotion) => {
    if (selected) return;
    setAnimating(emotion.id);
    setSelected(emotion.id);

    setTimeout(() => {
      onSelect(emotion.id, emotion.label);
    }, 700);
  };

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: "#07070f",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "0 20px",
        fontFamily: "'Noto Serif SC', 'STSong', Georgia, serif",
        overflow: "hidden",
        position: "relative",
      }}
    >
      {/* 背景噪点纹理 */}
      <div
        style={{
          position: "fixed",
          inset: 0,
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.04'/%3E%3C/svg%3E")`,
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      {/* 标题区 */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        style={{ textAlign: "center", marginBottom: 48, position: "relative", zIndex: 2 }}
      >
        <h1
          style={{
            fontSize: "clamp(22px, 5vw, 28px)",
            fontWeight: 700,
            color: "#f0eee8",
            margin: 0,
            letterSpacing: "0.02em",
          }}
        >
          你现在，最像哪一种状态？
        </h1>
        <p
          style={{
            fontSize: 14,
            color: "rgba(200,198,210,0.55)",
            marginTop: 10,
            fontFamily: "'Noto Sans SC', sans-serif",
            fontWeight: 300,
            letterSpacing: "0.04em",
          }}
        >
          不需要解释。先选一个最接近的就好。
        </p>
      </motion.div>

      {/* 圆盘容器 */}
      <div style={{ position: "relative", width: 340, height: 340, zIndex: 2 }}>
        {/* 圆盘主体 */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            background:
              "radial-gradient(circle at 40% 35%, rgba(255,255,255,0.04) 0%, rgba(120,110,180,0.06) 40%, rgba(10,8,20,0.95) 75%)",
            boxShadow:
              "inset 0 0 60px rgba(80,60,140,0.15), 0 0 80px rgba(60,40,120,0.12)",
            border: "1px solid rgba(255,255,255,0.05)",
          }}
        />

        {/* 情绪卡片 */}
        {emotions.map((emotion, i) => {
          const isSelected = selected === emotion.id;
          const isOther = selected && !isSelected;
          const isAnimating = animating === emotion.id;

          return (
            <div
              key={emotion.id}
              style={{
                position: "absolute",
                ...emotion.position,
                width: 140,
                cursor: selected ? "default" : "pointer",
                userSelect: "none",
              }}
            >
              {/* 外层 div 负责十字定位；内层 motion 负责动画，避免 transform 冲突导致卡片重叠 */}
              <motion.div
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{
                  opacity: isOther ? 0.08 : 1,
                  scale: isOther ? 0.92 : 1,
                  ...(isAnimating ? shakeVariants[emotion.shakeType] : {}),
                }}
                transition={
                  isOther
                    ? { duration: 0.35, delay: 0.1 }
                    : { duration: 0.5, delay: i * 0.1 }
                }
                onClick={() => handleSelect(emotion)}
                style={{
                  background: "rgba(12, 10, 24, 0.82)",
                  border: isSelected
                    ? `1px solid rgba(${emotion.glowRgb}, 0.6)`
                    : "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 16,
                  padding: "16px 14px 14px",
                  backdropFilter: "blur(12px)",
                  WebkitBackdropFilter: "blur(12px)",
                  boxShadow: isSelected
                    ? `0 0 24px rgba(${emotion.glowRgb}, 0.35), 0 0 60px rgba(${emotion.glowRgb}, 0.15), inset 0 0 20px rgba(${emotion.glowRgb}, 0.06)`
                    : `0 4px 24px rgba(0,0,0,0.4), 0 0 16px rgba(${emotion.glowRgb}, 0.12)`,
                  transition: "box-shadow 0.3s ease, border-color 0.3s ease",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: 10,
                }}
              >
                {/* 图标 */}
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    background: `rgba(${emotion.glowRgb}, 0.1)`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <emotion.Icon />
                </div>

                {/* 文字 */}
                <span
                  style={{
                    fontSize: 13,
                    color: isSelected ? "#f5f3ee" : "rgba(220,216,230,0.85)",
                    lineHeight: 1.5,
                    fontFamily: "'Noto Sans SC', sans-serif",
                    fontWeight: 400,
                    letterSpacing: "0.01em",
                  }}
                >
                  {emotion.label}
                </span>
              </motion.div>
            </div>
          );
        })}
      </div>

      {/* 底部文字输入区 */}
      <AnimatePresence>
        {!selected && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.5, delay: 0.5 }}
            style={{
              marginTop: 52,
              width: "100%",
              maxWidth: 320,
              position: "relative",
              zIndex: 2,
            }}
          >
            <p
              style={{
                textAlign: "center",
                fontSize: 12,
                color: "rgba(180,176,200,0.45)",
                marginBottom: 14,
                fontFamily: "'Noto Sans SC', sans-serif",
                letterSpacing: "0.04em",
              }}
            >
              不知道选哪个也没关系，直接进入聊天写下第一句话也可以。
            </p>
            <div style={{ position: "relative" }}>
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && textInput.trim()) {
                    onSelect("text", textInput.trim());
                  }
                }}
                placeholder="直接说出来也行…"
                style={{
                  width: "100%",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 12,
                  padding: "13px 44px 13px 16px",
                  color: "rgba(230,228,240,0.9)",
                  fontSize: 14,
                  fontFamily: "'Noto Sans SC', sans-serif",
                  outline: "none",
                  boxSizing: "border-box",
                  caretColor: "rgba(181,123,238,0.8)",
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = "rgba(181,123,238,0.35)";
                  e.currentTarget.style.background = "rgba(255,255,255,0.05)";
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
                  e.currentTarget.style.background = "rgba(255,255,255,0.03)";
                }}
              />
              {textInput && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  onClick={() => onSelect("text", textInput.trim())}
                  style={{
                    position: "absolute",
                    right: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "rgba(181,123,238,0.2)",
                    border: "1px solid rgba(181,123,238,0.3)",
                    borderRadius: 8,
                    width: 28,
                    height: 28,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    color: "rgba(200,170,255,0.9)",
                    fontSize: 14,
                  }}
                >
                  ↑
                </motion.button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Google Fonts 加载（放到 index.html 的 <head> 更好，这里做fallback） */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@300;400;500&family=Noto+Serif+SC:wght@400;700&display=swap');
        * { box-sizing: border-box; }
        input::placeholder { color: rgba(160, 155, 185, 0.35); }
      `}</style>
    </div>
  );
}
