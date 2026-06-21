export type EmotionVector = {
  joy: number;
  sadness: number;
  anxiety: number;
  anger: number;
  calm: number;
  loneliness: number;
  hope: number;
  shame: number;
};

export type EmotionAnalysis = {
  id: string;
  text: string;
  label: string;
  primary_emotion: string;
  explanation: string;
  intensity: number;
  valence: number;
  arousal: number;
  keywords: string[];
  color: string;
  accent_color: string;
  vector: EmotionVector;
  safety_level: "normal" | "sensitive" | "crisis";
  support_message?: string | null;
  source: "llm";
  provider: string;
  model?: string | null;
  created_at: string;
};

export type Participant = {
  user_id: string;
  alias: string;
  avatar_gradient: string;
  emotion_label: string;
};

export type ChatRoom = {
  id: string;
  title: string;
  kind: "pair" | "waiting";
  status: "matched" | "waiting_peer";
  participants: Participant[];
  awaiting_peer: boolean;
  match_score?: number | null;
  updated_at: string;
};

export type ChatMessage = {
  id: string;
  room_id: string;
  sender_id: string;
  sender_alias: string;
  role: "user" | "assistant" | "system";
  text: string;
  created_at: string;
};

export type Config = {
  provider: string;
  openai_configured: boolean;
  anthropic_configured: boolean;
  openai_model: string;
  anthropic_model: string;
};

export type JoinResponse = {
  match_status: "matched" | "waiting";
  reason: string;
  room: ChatRoom;
  self_participant: Participant;
  similarity?: number | null;
};

export type MessageListResponse = {
  room: ChatRoom;
  messages: ChatMessage[];
};

export type MoodHistoryItem = {
  id: string;
  label: string;
  color: string;
  accent_color: string;
  intensity: number;
  valence: number;
  arousal: number;
  keywords: string[];
  created_at: string;
};

export type BusyState = "analyze" | "match" | "send" | null;
export type Stage = "input" | "match" | "chat";
export type VectorEntry = { key: keyof EmotionVector; label: string; value: number };

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
export const HISTORY_KEY = "vibechat_mood_history";

export const SAMPLE_MOODS = [
  "今天很想努力，但整个人有点悬着，担心做不好，又不太想把这种压力说给熟人听。",
  "刚完成一件拖了很久的事，心里轻了很多，想找人分享一点小小的开心。",
  "晚上突然觉得很孤单，好像很多话都卡在喉咙里，不知道该发给谁。",
  "我现在很平静，想和同样不急不躁的人随便聊几句。"
];

export const VECTOR_LABELS: Record<keyof EmotionVector, string> = {
  joy: "愉悦",
  sadness: "低落",
  anxiety: "焦虑",
  anger: "恼火",
  calm: "平静",
  loneliness: "孤单",
  hope: "期待",
  shame: "自责"
};

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {})
    }
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `API ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function signed(value: number): string {
  if (value > 0.15) return `+${value.toFixed(2)}`;
  return value.toFixed(2);
}

export function formatTime(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export function formatShortDate(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export function toErrorMessage(err: unknown, label: string): string {
  if (!(err instanceof Error)) return label;
  try {
    const parsed = JSON.parse(err.message) as { detail?: string };
    return parsed.detail || err.message;
  } catch {
    return err.message || label;
  }
}

export function createUserId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `user_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `user_${Math.random().toString(16).slice(2, 10)}`;
}
