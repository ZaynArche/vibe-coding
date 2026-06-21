"use client";

import type { CSSProperties, FormEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ControlPanel } from "../components/ControlPanel";
import { ExperiencePanel } from "../components/ExperiencePanel";
import { TopBar } from "../components/TopBar";
import {
  apiFetch,
  createUserId,
  HISTORY_KEY,
  SAMPLE_MOODS,
  toErrorMessage,
  VECTOR_LABELS,
  type BusyState,
  type ChatMessage,
  type ChatRoom,
  type Config,
  type EmotionAnalysis,
  type EmotionVector,
  type JoinResponse,
  type MessageListResponse,
  type MoodHistoryItem,
  type Participant,
  type Stage,
  type VectorEntry
} from "../lib/vibechat";

export default function Home() {
  const [userId, setUserId] = useState("");
  const [moodText, setMoodText] = useState(SAMPLE_MOODS[0]);
  const [analysis, setAnalysis] = useState<EmotionAnalysis | null>(null);
  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [self, setSelf] = useState<Participant | null>(null);
  const [composer, setComposer] = useState("");
  const [config, setConfig] = useState<Config | null>(null);
  const [moodHistory, setMoodHistory] = useState<MoodHistoryItem[]>([]);
  const [busy, setBusy] = useState<BusyState>(null);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const stage: Stage = room ? "chat" : analysis ? "match" : "input";
  const activePeerCount = room?.participants.filter((item) => item.user_id !== userId).length || 0;
  const cssVars = {
    "--emotion": analysis?.color || "#2A9D8F",
    "--accent": analysis?.accent_color || "#F6BD60"
  } as CSSProperties;

  useEffect(() => {
    const saved = window.localStorage.getItem("vibechat_user_id");
    const next = saved || createUserId();
    window.localStorage.setItem("vibechat_user_id", next);
    setUserId(next);

    const storedHistory = window.localStorage.getItem(HISTORY_KEY);
    if (storedHistory) {
      try {
        setMoodHistory(JSON.parse(storedHistory) as MoodHistoryItem[]);
      } catch {
        window.localStorage.removeItem(HISTORY_KEY);
      }
    }

    apiFetch<Config>("/api/config")
      .then(setConfig)
      .catch(() => setConfig(null));
  }, []);

  useEffect(() => {
    if (!room) return;
    const load = () => {
      apiFetch<MessageListResponse>(`/api/sessions/${room.id}/messages`)
        .then((data) => {
          setRoom(data.room);
          setMessages(data.messages);
        })
        .catch((err: Error) => setError(err.message));
    };
    load();
    const timer = window.setInterval(load, 1800);
    return () => window.clearInterval(timer);
  }, [room?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  const vectorEntries = useMemo<VectorEntry[]>(() => {
    if (!analysis) return [];
    return (Object.entries(analysis.vector) as [keyof EmotionVector, number][])
      .map(([key, value]) => ({ key, label: VECTOR_LABELS[key], value }))
      .sort((a, b) => b.value - a.value);
  }, [analysis]);

  const resonanceScore = useMemo(() => {
    if (!analysis) return 0;
    const centeredValence = 1 - Math.abs(analysis.valence);
    return Math.round((analysis.intensity * 0.42 + analysis.arousal * 0.28 + centeredValence * 0.3) * 100);
  }, [analysis]);

  function recordMood(result: EmotionAnalysis) {
    const item: MoodHistoryItem = {
      id: result.id,
      label: result.label,
      color: result.color,
      accent_color: result.accent_color,
      intensity: result.intensity,
      valence: result.valence,
      arousal: result.arousal,
      keywords: result.keywords,
      created_at: result.created_at
    };
    setMoodHistory((prev) => {
      const next = [item, ...prev.filter((entry) => entry.id !== item.id)].slice(0, 6);
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }

  async function analyzeMood() {
    setError("");
    setBusy("analyze");
    try {
      const result = await apiFetch<EmotionAnalysis>("/api/emotions/analyze", {
        method: "POST",
        body: JSON.stringify({ text: moodText })
      });
      setAnalysis(result);
      recordMood(result);
      setRoom(null);
      setMessages([]);
    } catch (err) {
      setError(toErrorMessage(err, "情绪分析失败"));
    } finally {
      setBusy(null);
    }
  }

  async function joinMatch() {
    if (!analysis || !userId) return;
    setError("");
    setBusy("match");
    try {
      const result = await apiFetch<JoinResponse>("/api/match/join", {
        method: "POST",
        body: JSON.stringify({ user_id: userId, analysis })
      });
      setRoom(result.room);
      setSelf(result.self_participant);
      const data = await apiFetch<MessageListResponse>(`/api/sessions/${result.room.id}/messages`);
      setRoom(data.room);
      setMessages(data.messages);
    } catch (err) {
      setError(toErrorMessage(err, "匹配失败"));
    } finally {
      setBusy(null);
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!room || !composer.trim() || !userId) return;
    setError("");
    setBusy("send");
    try {
      const data = await apiFetch<MessageListResponse>(`/api/sessions/${room.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ user_id: userId, text: composer.trim() })
      });
      setComposer("");
      setRoom(data.room);
      setMessages(data.messages);
    } catch (err) {
      setError(toErrorMessage(err, "发送失败"));
    } finally {
      setBusy(null);
    }
  }

  function resetFlow() {
    setAnalysis(null);
    setRoom(null);
    setSelf(null);
    setMessages([]);
    setComposer("");
    setError("");
  }

  function useHistoryItem(item: MoodHistoryItem) {
    setMoodText(item.keywords.join("，") || item.label);
  }

  return (
    <main className="app-shell" style={cssVars}>
      <TopBar config={config} />
      <section className="workspace">
        <ControlPanel
          activePeerCount={activePeerCount}
          analysis={analysis}
          busy={busy}
          error={error}
          moodText={moodText}
          room={room}
          stage={stage}
          userId={userId}
          onAnalyze={analyzeMood}
          onJoin={joinMatch}
          onMoodTextChange={setMoodText}
          onReset={resetFlow}
        />
        <ExperiencePanel
          analysis={analysis}
          bottomRef={bottomRef}
          busy={busy}
          composer={composer}
          config={config}
          messages={messages}
          moodHistory={moodHistory}
          resonanceScore={resonanceScore}
          room={room}
          self={self}
          userId={userId}
          vectorEntries={vectorEntries}
          onComposerChange={setComposer}
          onSendMessage={sendMessage}
          onUseHistory={useHistoryItem}
        />
      </section>
    </main>
  );
}
