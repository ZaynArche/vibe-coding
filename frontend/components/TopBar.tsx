import { Clock3, MessageCircle, Radio, ShieldCheck } from "lucide-react";

import type { Config } from "../lib/vibechat";

type TopBarProps = {
  config: Config | null;
};

export function TopBar({ config }: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark">
          <MessageCircle size={22} />
        </div>
        <div>
          <strong>VibeChat</strong>
          <span>AI 情绪匿名社交</span>
        </div>
      </div>
      <div className="status-strip">
        <span className="status-pill">
          <Radio size={15} />
          {config?.provider || "llm"}
        </span>
        <span className="status-pill">
          <ShieldCheck size={15} />
          匿名身份
        </span>
        <span className="status-pill">
          <Clock3 size={15} />
          实时轮询
        </span>
      </div>
    </header>
  );
}
