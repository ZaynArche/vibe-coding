from __future__ import annotations

import json
import math
import re
from typing import Any

import httpx

from .config import Settings
from .models import EmotionAnalysis, EmotionVector


EMOTION_KEYS = ("joy", "sadness", "anxiety", "anger", "calm", "loneliness", "hope", "shame")
SAFETY_LEVELS = {"normal", "sensitive", "crisis"}

SYSTEM_PROMPT = """你是 VibeChat 的情绪识别引擎。请只输出 JSON，不要 Markdown。
字段必须包含：
label: 简短中文情绪标签；
primary_emotion: joy/sadness/anxiety/anger/calm/loneliness/hope/shame 中最主要的一个；
explanation: 60 字以内中文解释；
intensity: 0 到 1；
valence: -1 到 1，负面为负，正面为正；
arousal: 0 到 1；
keywords: 2 到 6 个关键词；
color: 适合该情绪的十六进制颜色；
accent_color: 辅助十六进制颜色；
vector: 包含 joy, sadness, anxiety, anger, calm, loneliness, hope, shame 的 0 到 1 数值；
safety_level: normal/sensitive/crisis；
support_message: 当 safety_level 不是 normal 时给出一句温和求助建议，否则为 null。
"""


def clamp(value: Any, low: float, high: float) -> float:
    number = float(value)
    if math.isnan(number) or math.isinf(number):
        raise ValueError("LLM returned a non-finite number")
    return max(low, min(high, number))


def extract_json(text: str) -> dict[str, Any]:
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        fenced = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, flags=re.S)
        if fenced:
            return json.loads(fenced.group(1))

        start = text.find("{")
        end = text.rfind("}")
        if start >= 0 and end > start:
            return json.loads(text[start : end + 1])
    raise ValueError("LLM response did not contain valid JSON")


def require_fields(data: dict[str, Any]) -> None:
    required = {
        "label",
        "primary_emotion",
        "explanation",
        "intensity",
        "valence",
        "arousal",
        "keywords",
        "color",
        "accent_color",
        "vector",
        "safety_level",
        "support_message",
    }
    missing = sorted(required - set(data))
    if missing:
        raise ValueError(f"LLM response missing required fields: {', '.join(missing)}")


def parse_vector(raw: Any) -> EmotionVector:
    if not isinstance(raw, dict):
        raise ValueError("LLM response vector must be an object")
    values = {key: clamp(raw[key], 0, 1) for key in EMOTION_KEYS}
    if not any(values.values()):
        raise ValueError("LLM response vector cannot be all zero")
    return EmotionVector(**values)


def coerce_analysis(data: dict[str, Any], text: str, provider: str, model: str) -> EmotionAnalysis:
    require_fields(data)
    primary = str(data["primary_emotion"]).strip().lower()
    if primary not in EMOTION_KEYS:
        raise ValueError(f"Unsupported primary_emotion: {primary}")

    safety_level = str(data["safety_level"]).strip().lower()
    if safety_level not in SAFETY_LEVELS:
        raise ValueError(f"Unsupported safety_level: {safety_level}")

    keywords = data["keywords"]
    if not isinstance(keywords, list) or not keywords:
        raise ValueError("LLM response keywords must be a non-empty list")

    return EmotionAnalysis(
        text=text,
        label=str(data["label"])[:24],
        primary_emotion=primary,
        explanation=str(data["explanation"])[:100],
        intensity=clamp(data["intensity"], 0, 1),
        valence=clamp(data["valence"], -1, 1),
        arousal=clamp(data["arousal"], 0, 1),
        keywords=[str(item).strip()[:18] for item in keywords if str(item).strip()][:6],
        color=str(data["color"])[:16],
        accent_color=str(data["accent_color"])[:16],
        vector=parse_vector(data["vector"]),
        safety_level=safety_level,  # type: ignore[arg-type]
        support_message=data["support_message"] if data["support_message"] else None,
        source="llm",
        provider=provider,
        model=model,
    )


def openai_chat_completions_url(base_url: str) -> str:
    base = base_url.rstrip("/")
    if base.endswith("/v1"):
        return f"{base}/chat/completions"
    return f"{base}/v1/chat/completions"


class EmotionAnalyzer:
    def __init__(self, settings: Settings):
        self.settings = settings

    async def analyze(self, text: str) -> EmotionAnalysis:
        provider = self.settings.llm_provider
        if provider == "openai":
            return await self._openai(text)
        if provider == "anthropic":
            return await self._anthropic(text)
        raise RuntimeError("LLM_PROVIDER must be either 'openai' or 'anthropic'")

    async def _openai(self, text: str) -> EmotionAnalysis:
        if not self.settings.openai_api_key:
            raise RuntimeError("OPENAI_API_KEY is empty")
        payload = {
            "model": self.settings.openai_model,
            "temperature": 0.2,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": text},
            ],
            "response_format": {"type": "json_object"},
        }
        async with httpx.AsyncClient(timeout=self.settings.llm_timeout_seconds) as client:
            response = await client.post(
                openai_chat_completions_url(self.settings.openai_base_url),
                headers={"Authorization": f"Bearer {self.settings.openai_api_key}"},
                json=payload,
            )
            response.raise_for_status()
        content = response.json()["choices"][0]["message"]["content"]
        return coerce_analysis(extract_json(content), text, "openai", self.settings.openai_model)

    async def _anthropic(self, text: str) -> EmotionAnalysis:
        if not self.settings.anthropic_api_key:
            raise RuntimeError("ANTHROPIC_API_KEY is empty")
        payload = {
            "model": self.settings.anthropic_model,
            "max_tokens": 900,
            "temperature": 0.2,
            "system": SYSTEM_PROMPT,
            "messages": [{"role": "user", "content": text}],
        }
        async with httpx.AsyncClient(timeout=self.settings.llm_timeout_seconds) as client:
            response = await client.post(
                f"{self.settings.anthropic_base_url}/v1/messages",
                headers={
                    "x-api-key": self.settings.anthropic_api_key,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json",
                },
                json=payload,
            )
            response.raise_for_status()
        body = response.json()
        content = "".join(part.get("text", "") for part in body.get("content", []) if part.get("type") == "text")
        return coerce_analysis(extract_json(content), text, "anthropic", self.settings.anthropic_model)
