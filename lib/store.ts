import { create } from "zustand";
import type { EmotionId, Message } from "@/lib/types";

/*
  全局状态（Zustand）说明：
  1. 所有页面共享的数据都在这里，避免层层 props 传递。
  2. 目前不落库，刷新页面后会话会消失，符合你“先匿名免登录”的要求。
  3. 如果以后要接数据库，只需要在 addMessage/setEmotion 等 action 中加同步逻辑。
*/
type AppStore = {
  selectedEmotion: EmotionId | null;
  emotionLabel: string;
  messages: Message[];
  abyssTriggered: boolean;
  spotlightTriggered: boolean;
  ritualMemento: string;
  spotlightPoints: string[];

  setEmotion: (emotion: EmotionId, label: string) => void;
  addMessage: (message: Message) => void;
  setMessages: (messages: Message[]) => void;
  updateMessageContent: (id: string, content: string) => void;
  clearMessages: () => void;
  triggerAbyss: (value: boolean) => void;
  triggerSpotlight: (value: boolean) => void;
  setRitualMemento: (value: string) => void;
  setSpotlightPoints: (points: string[]) => void;
};

export const useAppStore = create<AppStore>((set) => ({
  selectedEmotion: null,
  emotionLabel: "",
  messages: [],
  abyssTriggered: false,
  spotlightTriggered: false,
  ritualMemento: "",
  spotlightPoints: [],

  setEmotion: (emotion, label) => set({ selectedEmotion: emotion, emotionLabel: label }),
  addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),
  setMessages: (messages) => set({ messages }),
  updateMessageContent: (id, content) =>
    set((state) => ({
      messages: state.messages.map((msg) => (msg.id === id ? { ...msg, content } : msg)),
    })),
  clearMessages: () => set({ messages: [] }),
  triggerAbyss: (value) => set({ abyssTriggered: value }),
  triggerSpotlight: (value) => set({ spotlightTriggered: value }),
  setRitualMemento: (value) => set({ ritualMemento: value }),
  setSpotlightPoints: (points) => set({ spotlightPoints: points }),
}));
