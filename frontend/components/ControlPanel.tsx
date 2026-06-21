import {
  Activity,
  BrainCircuit,
  CircleAlert,
  Gauge,
  HeartPulse,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  Tags,
  UsersRound
} from "lucide-react";
import type { CSSProperties } from "react";

import type { BusyState, ChatRoom, EmotionAnalysis, Stage } from "../lib/vibechat";
import { pct, SAMPLE_MOODS, signed } from "../lib/vibechat";

type ControlPanelProps = {
  activePeerCount: number;
  analysis: EmotionAnalysis | null;
  busy: BusyState;
  error: string;
  moodText: string;
  room: ChatRoom | null;
  stage: Stage;
  userId: string;
  onAnalyze: () => void;
  onJoin: () => void;
  onMoodTextChange: (value: string) => void;
  onReset: () => void;
};

export function ControlPanel({
  activePeerCount,
  analysis,
  busy,
  error,
  moodText,
  room,
  stage,
  userId,
  onAnalyze,
  onJoin,
  onMoodTextChange,
  onReset
}: ControlPanelProps) {
  return (
    <aside className="control-panel">
      <div className="phase-rail" aria-label="流程状态">
        <span className={stage === "input" ? "active" : ""}>输入</span>
        <span className={stage === "match" ? "active" : ""}>识别</span>
        <span className={stage === "chat" ? "active" : ""}>对话</span>
      </div>

      <section className="tool-section">
        <div className="section-title">
          <BrainCircuit size={20} />
          <h1>此刻心情</h1>
        </div>
        <textarea
          value={moodText}
          onChange={(event) => onMoodTextChange(event.target.value)}
          rows={8}
          maxLength={1600}
          placeholder="写下现在的状态"
          disabled={busy !== null}
        />
        <div className="sample-row">
          {SAMPLE_MOODS.map((item, index) => (
            <button key={item} type="button" onClick={() => onMoodTextChange(item)} disabled={busy !== null}>
              样本 {index + 1}
            </button>
          ))}
        </div>
        <button className="primary-button" type="button" onClick={onAnalyze} disabled={busy !== null || moodText.trim().length < 2}>
          {busy === "analyze" ? <LoaderCircle className="spin" size={18} /> : <Sparkles size={18} />}
          分析情绪
        </button>
      </section>

      {analysis && (
        <section className="tool-section result-section">
          <div className="section-title">
            <HeartPulse size={20} />
            <h2>情绪解析</h2>
          </div>
          <div className="emotion-head">
            <div>
              <p className="eyebrow">标签</p>
              <strong>{analysis.label}</strong>
            </div>
            <div className="intensity-ring" aria-label={`强度 ${pct(analysis.intensity)}`} style={{ "--ring": analysis.intensity } as CSSProperties}>
              <span>{pct(analysis.intensity)}</span>
            </div>
          </div>
          <p className="explanation">{analysis.explanation}</p>
          <div className="metric-grid">
            <span>
              <Gauge size={16} />
              强度 {pct(analysis.intensity)}
            </span>
            <span>
              <Activity size={16} />
              唤醒 {pct(analysis.arousal)}
            </span>
            <span>
              <Tags size={16} />
              倾向 {signed(analysis.valence)}
            </span>
          </div>
          <div className="keyword-row">
            {analysis.keywords.map((keyword) => (
              <span key={keyword}>{keyword}</span>
            ))}
          </div>
          {analysis.safety_level !== "normal" && (
            <div className="safety-note">
              <CircleAlert size={18} />
              <span>{analysis.support_message}</span>
            </div>
          )}
          <button className="primary-button match-button" type="button" onClick={onJoin} disabled={busy !== null}>
            {busy === "match" ? <LoaderCircle className="spin" size={18} /> : <UsersRound size={18} />}
            寻找同频的人
          </button>
        </section>
      )}

      {room && (
        <section className="tool-section room-section">
          <div className="section-title">
            <UsersRound size={20} />
            <h2>{room.title}</h2>
          </div>
          <div className="room-facts">
            <span>{room.awaiting_peer ? "等待同频" : "已匹配"}</span>
            <span>{activePeerCount} 位匿名对象</span>
            <span>{room.match_score === null || room.match_score === undefined ? "相似优先" : `相似度 ${pct(room.match_score)}`}</span>
          </div>
          <div className="participant-list">
            {room.participants.map((participant) => (
              <div className="participant" key={participant.user_id}>
                <span className="avatar" style={{ background: participant.avatar_gradient }} />
                <div>
                  <strong>{participant.user_id === userId ? `${participant.alias}（我）` : participant.alias}</strong>
                  <small>{participant.emotion_label}</small>
                </div>
              </div>
            ))}
          </div>
          <button className="ghost-button" type="button" onClick={onReset}>
            <RefreshCw size={16} />
            新情绪
          </button>
        </section>
      )}

      {error && <div className="error-box">{error}</div>}
    </aside>
  );
}
