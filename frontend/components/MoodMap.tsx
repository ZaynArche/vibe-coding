import { WandSparkles } from "lucide-react";

import type { Config, EmotionAnalysis, EmotionVector, VectorEntry } from "../lib/vibechat";
import { pct, VECTOR_LABELS } from "../lib/vibechat";

type MoodMapProps = {
  analysis: EmotionAnalysis | null;
  config: Config | null;
  vectorEntries: VectorEntry[];
};

export function MoodMap({ analysis, config, vectorEntries }: MoodMapProps) {
  return (
    <div className="mood-map">
      <div className="map-head">
        <div>
          <p className="eyebrow">Mood Signal</p>
          <h2>{analysis ? analysis.label : "等待输入"}</h2>
        </div>
        <div className="source-badge">
          <WandSparkles size={16} />
          {analysis?.provider || config?.provider || "llm"}
        </div>
      </div>
      <div className="spectrum">
        {vectorEntries.length === 0
          ? (Object.keys(VECTOR_LABELS) as Array<keyof EmotionVector>).map((key) => (
              <div className="spectrum-row idle" key={key}>
                <span>{VECTOR_LABELS[key]}</span>
                <div>
                  <i />
                </div>
              </div>
            ))
          : vectorEntries.map((item) => (
              <div className="spectrum-row" key={item.key}>
                <span>{item.label}</span>
                <div>
                  <i style={{ width: pct(item.value) }} />
                </div>
                <b>{pct(item.value)}</b>
              </div>
            ))}
      </div>
    </div>
  );
}
