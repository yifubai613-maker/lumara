export type EmotionId = "suffocate" | "numb" | "collapse" | "rage";

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
};

export type IntentType = "none" | "abyss" | "interrupt" | "spotlight" | "end" | "crisis";

export type ConversationStage = "landing" | "externalizing" | "reframing" | "rebuilding" | "closing";

export type EmotionPhase = "storm" | "stabilizing" | "recovering" | "dawn";

export type CrisisLevel = "none" | "soft" | "hard";

export type ConversationInsight = {
  intent: IntentType;
  stage: ConversationStage;
  intensity: "low" | "medium" | "high";
  eventHint: string;
  emotionHint: string;
  uiHint: string;
};
