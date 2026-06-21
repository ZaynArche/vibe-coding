from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel, Field


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:12]}"


class EmotionVector(BaseModel):
    joy: float = Field(default=0.0, ge=0, le=1)
    sadness: float = Field(default=0.0, ge=0, le=1)
    anxiety: float = Field(default=0.0, ge=0, le=1)
    anger: float = Field(default=0.0, ge=0, le=1)
    calm: float = Field(default=0.0, ge=0, le=1)
    loneliness: float = Field(default=0.0, ge=0, le=1)
    hope: float = Field(default=0.0, ge=0, le=1)
    shame: float = Field(default=0.0, ge=0, le=1)


class AnalyzeRequest(BaseModel):
    text: str = Field(min_length=2, max_length=1600)


class EmotionAnalysis(BaseModel):
    id: str = Field(default_factory=lambda: new_id("emo"))
    text: str
    label: str
    primary_emotion: str
    explanation: str
    intensity: float = Field(ge=0, le=1)
    valence: float = Field(ge=-1, le=1)
    arousal: float = Field(ge=0, le=1)
    keywords: list[str] = Field(default_factory=list)
    color: str = "#4F8A8B"
    accent_color: str = "#F6BD60"
    vector: EmotionVector = Field(default_factory=EmotionVector)
    safety_level: Literal["normal", "sensitive", "crisis"] = "normal"
    support_message: str | None = None
    source: Literal["llm"] = "llm"
    provider: str = "openai"
    model: str | None = None
    created_at: datetime = Field(default_factory=utc_now)


class Participant(BaseModel):
    user_id: str
    alias: str
    avatar_gradient: str
    emotion_label: str
    joined_at: datetime = Field(default_factory=utc_now)


class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: new_id("msg"))
    room_id: str
    sender_id: str
    sender_alias: str
    role: Literal["user", "assistant", "system"] = "user"
    text: str = Field(min_length=1, max_length=1200)
    created_at: datetime = Field(default_factory=utc_now)


class ChatRoom(BaseModel):
    id: str = Field(default_factory=lambda: new_id("room"))
    title: str
    kind: Literal["pair", "waiting"] = "waiting"
    status: Literal["matched", "waiting_peer"] = "waiting_peer"
    participants: list[Participant] = Field(default_factory=list)
    awaiting_peer: bool = True
    match_score: float | None = None
    strategy: Literal["similar"] = "similar"
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class JoinMatchRequest(BaseModel):
    user_id: str = Field(min_length=3, max_length=80)
    analysis: EmotionAnalysis
    strategy: Literal["similar"] = "similar"


class JoinMatchResponse(BaseModel):
    match_status: Literal["matched", "waiting"]
    reason: str
    room: ChatRoom
    self_participant: Participant
    similarity: float | None = None


class SendMessageRequest(BaseModel):
    user_id: str = Field(min_length=3, max_length=80)
    text: str = Field(min_length=1, max_length=1200)


class MessageListResponse(BaseModel):
    room: ChatRoom
    messages: list[ChatMessage]
