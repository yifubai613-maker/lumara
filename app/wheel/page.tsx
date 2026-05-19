"use client";

import { useRouter } from "next/navigation";
import EmotionWheel from "@/components/EmotionWheel";
import { useAppStore } from "@/lib/store";
import type { EmotionId } from "@/lib/types";

/*
  /wheel 页面说明：
  1. 只负责注入路由跳转逻辑。
  2. 不改 EmotionWheel 内部图标和样式。
*/
export default function WheelPage() {
  const router = useRouter();
  const setEmotion = useAppStore((s) => s.setEmotion);

  return (
    <main className="mobile-shell" style={{ padding: 0, maxWidth: 520 }}>
      <EmotionWheel
        onSelect={(emotionId, emotionLabel) => {
          const safeEmotionId = emotionId as EmotionId;
          // 同步写入全局状态，聊天页可直接读取当前情绪。
          setEmotion(safeEmotionId, emotionLabel);
          // 冗余保留 sessionStorage，防止刷新后状态丢失。
          sessionStorage.setItem("lumara_emotion_id", emotionId);
          sessionStorage.setItem("lumara_emotion_label", emotionLabel);
          router.push("/chat");
        }}
      />
    </main>
  );
}
