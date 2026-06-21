import { Activity, History } from "lucide-react";

import type { EmotionAnalysis, MoodHistoryItem } from "../lib/vibechat";
import { formatShortDate, pct } from "../lib/vibechat";

type InsightPanelProps = {
  analysis: EmotionAnalysis | null;
  moodHistory: MoodHistoryItem[];
  resonanceScore: number;
  onUseHistory: (item: MoodHistoryItem) => void;
};

export function InsightPanel({ analysis, moodHistory, resonanceScore, onUseHistory }: InsightPanelProps) {
  return (
    <div className="insight-panel">
      <div className="map-head">
        <div>
          <p className="eyebrow">Resonance</p>
          <h2>同频信号</h2>
        </div>
        <div className="source-badge">
          <Activity size={16} />
          {analysis ? `${resonanceScore}%` : "--"}
        </div>
      </div>
      <div className="signal-grid">
        <div className="signal-tile">
          <span>共振度</span>
          <strong>{analysis ? `${resonanceScore}%` : "--"}</strong>
          <i style={{ width: analysis ? `${resonanceScore}%` : "28%" }} />
        </div>
        <div className="signal-tile">
          <span>情绪强度</span>
          <strong>{analysis ? pct(analysis.intensity) : "--"}</strong>
          <i style={{ width: analysis ? pct(analysis.intensity) : "22%" }} />
        </div>
        <div className="signal-tile">
          <span>表达唤醒</span>
          <strong>{analysis ? pct(analysis.arousal) : "--"}</strong>
          <i style={{ width: analysis ? pct(analysis.arousal) : "34%" }} />
        </div>
      </div>
      <div className="history-head">
        <History size={17} />
        <span>情绪回顾</span>
      </div>
      <div className="history-list">
        {moodHistory.length === 0 ? (
          <div className="history-empty">暂无记录</div>
        ) : (
          moodHistory.map((item) => (
            <button className="history-item" key={item.id} type="button" onClick={() => onUseHistory(item)}>
              <span className="history-swatch" style={{ background: `linear-gradient(135deg, ${item.color}, ${item.accent_color})` }} />
              <span>
                <strong>{item.label}</strong>
                <small>
                  {formatShortDate(item.created_at)} · 强度 {pct(item.intensity)}
                </small>
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
