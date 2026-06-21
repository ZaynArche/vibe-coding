from __future__ import annotations

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .emotion import EmotionAnalyzer
from .models import (
    AnalyzeRequest,
    JoinMatchRequest,
    JoinMatchResponse,
    MessageListResponse,
    SendMessageRequest,
)
from .store import MoodStore


settings = get_settings()
analyzer = EmotionAnalyzer(settings)
store = MoodStore()

app = FastAPI(
    title="VibeChat API",
    version="1.0.0",
    description="AI driven anonymous mood matching and chat API.",
)

cors_origins = ["*"] if "*" in settings.cors_origins else list(settings.cors_origins)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins or ["*"],
    allow_credentials="*" not in cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "provider": settings.llm_provider}


@app.get("/api/config")
async def config() -> dict[str, str | bool]:
    return {
        "provider": settings.llm_provider,
        "openai_configured": bool(settings.openai_api_key),
        "anthropic_configured": bool(settings.anthropic_api_key),
        "openai_model": settings.openai_model,
        "anthropic_model": settings.anthropic_model,
    }


@app.post("/api/emotions/analyze")
async def analyze(payload: AnalyzeRequest):
    try:
        return await analyzer.analyze(payload.text)
    except httpx.HTTPStatusError as exc:
        detail = f"{exc.__class__.__name__}: {exc.response.status_code} {exc.response.text}"
        raise HTTPException(status_code=502, detail=detail) from exc
    except Exception as exc:  # noqa: BLE001 - convert provider errors into API errors
        detail = f"{exc.__class__.__name__}: {exc}"
        raise HTTPException(status_code=502, detail=detail) from exc


@app.post("/api/match/join", response_model=JoinMatchResponse)
async def join_match(payload: JoinMatchRequest):
    status, reason, room, participant, score = await store.join(payload.user_id, payload.analysis)
    return JoinMatchResponse(
        match_status="matched" if status == "matched" else "waiting",
        reason=reason,
        room=room,
        self_participant=participant,
        similarity=score,
    )


@app.get("/api/sessions/{room_id}")
async def get_session(room_id: str):
    try:
        return await store.room(room_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Session not found") from exc


@app.get("/api/sessions/{room_id}/messages", response_model=MessageListResponse)
async def get_messages(room_id: str):
    try:
        room, messages = await store.messages(room_id)
        return MessageListResponse(room=room, messages=messages)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Session not found") from exc


@app.post("/api/sessions/{room_id}/messages", response_model=MessageListResponse)
async def send_message(room_id: str, payload: SendMessageRequest):
    try:
        room, messages = await store.send_message(room_id, payload.user_id, payload.text)
        return MessageListResponse(room=room, messages=messages)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Session not found") from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
