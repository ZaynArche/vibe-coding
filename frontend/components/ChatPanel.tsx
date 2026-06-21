import type { FormEventHandler, RefObject } from "react";
import { LoaderCircle, MessageCircle, SendHorizonal } from "lucide-react";

import type { BusyState, ChatMessage, ChatRoom, Participant } from "../lib/vibechat";
import { formatTime } from "../lib/vibechat";

type ChatPanelProps = {
  bottomRef: RefObject<HTMLDivElement | null>;
  busy: BusyState;
  composer: string;
  messages: ChatMessage[];
  room: ChatRoom | null;
  self: Participant | null;
  userId: string;
  onComposerChange: (value: string) => void;
  onSendMessage: FormEventHandler<HTMLFormElement>;
};

export function ChatPanel({ bottomRef, busy, composer, messages, room, self, userId, onComposerChange, onSendMessage }: ChatPanelProps) {
  return (
    <div className="chat-panel">
      <div className="chat-head">
        <div>
          <p className="eyebrow">Anonymous Session</p>
          <h2>{room ? room.title : "匿名对话"}</h2>
        </div>
        <span className={room?.awaiting_peer ? "chat-state waiting" : "chat-state"}>{room ? (room.awaiting_peer ? "候场" : "在线") : "未开始"}</span>
      </div>

      <div className="message-list">
        {messages.length === 0 && (
          <div className="empty-chat">
            <MessageCircle size={30} />
            <span>完成匹配后进入匿名聊天</span>
          </div>
        )}
        {messages.map((message) => {
          const mine = message.sender_id === userId;
          return (
            <article className={`message ${mine ? "mine" : ""} ${message.role === "system" ? "system" : ""}`} key={message.id}>
              {message.role !== "system" && <span className="message-avatar">{message.sender_alias.slice(0, 2)}</span>}
              <div className="bubble">
                {message.role !== "system" && (
                  <div className="message-meta">
                    <strong>{mine ? self?.alias || "我" : message.sender_alias}</strong>
                    <time>{formatTime(message.created_at)}</time>
                  </div>
                )}
                <p>{message.text}</p>
              </div>
            </article>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form className="composer" onSubmit={onSendMessage}>
        <input
          value={composer}
          onChange={(event) => onComposerChange(event.target.value)}
          placeholder={room ? "发送匿名消息" : "先完成情绪匹配"}
          disabled={!room || busy === "send"}
          maxLength={1200}
        />
        <button type="submit" disabled={!room || !composer.trim() || busy === "send"}>
          {busy === "send" ? <LoaderCircle className="spin" size={18} /> : <SendHorizonal size={18} />}
          发送
        </button>
      </form>
    </div>
  );
}
