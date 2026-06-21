import type { FormEventHandler, RefObject } from "react";

import type { BusyState, ChatMessage, ChatRoom, Config, EmotionAnalysis, MoodHistoryItem, Participant, VectorEntry } from "../lib/vibechat";
import { ChatPanel } from "./ChatPanel";
import { InsightPanel } from "./InsightPanel";
import { MoodMap } from "./MoodMap";

type ExperiencePanelProps = {
  analysis: EmotionAnalysis | null;
  bottomRef: RefObject<HTMLDivElement | null>;
  busy: BusyState;
  composer: string;
  config: Config | null;
  messages: ChatMessage[];
  moodHistory: MoodHistoryItem[];
  resonanceScore: number;
  room: ChatRoom | null;
  self: Participant | null;
  userId: string;
  vectorEntries: VectorEntry[];
  onComposerChange: (value: string) => void;
  onSendMessage: FormEventHandler<HTMLFormElement>;
  onUseHistory: (item: MoodHistoryItem) => void;
};

export function ExperiencePanel({
  analysis,
  bottomRef,
  busy,
  composer,
  config,
  messages,
  moodHistory,
  resonanceScore,
  room,
  self,
  userId,
  vectorEntries,
  onComposerChange,
  onSendMessage,
  onUseHistory
}: ExperiencePanelProps) {
  return (
    <section className="experience-panel">
      <div className="visual-column">
        <MoodMap analysis={analysis} config={config} vectorEntries={vectorEntries} />
        <InsightPanel analysis={analysis} moodHistory={moodHistory} resonanceScore={resonanceScore} onUseHistory={onUseHistory} />
      </div>

      <ChatPanel
        bottomRef={bottomRef}
        busy={busy}
        composer={composer}
        messages={messages}
        room={room}
        self={self}
        userId={userId}
        onComposerChange={onComposerChange}
        onSendMessage={onSendMessage}
      />
    </section>
  );
}
