from __future__ import annotations

import asyncio
import math
from copy import deepcopy
from dataclasses import dataclass, field
from uuid import uuid4

from .models import ChatMessage, ChatRoom, EmotionAnalysis, Participant, utc_now


ALIAS_PREFIX = {
    "joy": ["晨光", "橙汽水", "风铃"],
    "sadness": ["蓝雨", "晚潮", "旧车站"],
    "anxiety": ["雾灯", "窄桥", "未眠"],
    "anger": ["热铁", "赤岸", "雷声"],
    "calm": ["青苔", "浅湾", "松风"],
    "loneliness": ["远岛", "月台", "空街"],
    "hope": ["新芽", "星线", "小火苗"],
    "shame": ["折纸", "暗格", "回声"],
}

GRADIENTS = {
    "joy": "linear-gradient(135deg,#F6BD60,#2A9D8F)",
    "sadness": "linear-gradient(135deg,#5E81AC,#88C0D0)",
    "anxiety": "linear-gradient(135deg,#E76F51,#457B9D)",
    "anger": "linear-gradient(135deg,#D62828,#F77F00)",
    "calm": "linear-gradient(135deg,#2A9D8F,#A7C957)",
    "loneliness": "linear-gradient(135deg,#6D597A,#7EA8BE)",
    "hope": "linear-gradient(135deg,#90BE6D,#F9C74F)",
    "shame": "linear-gradient(135deg,#8D6E63,#B5838D)",
}


@dataclass
class RoomRecord:
    room: ChatRoom
    analyses: dict[str, EmotionAnalysis] = field(default_factory=dict)
    messages: list[ChatMessage] = field(default_factory=list)


def vector_values(analysis: EmotionAnalysis) -> list[float]:
    vector = analysis.vector
    return [
        vector.joy,
        vector.sadness,
        vector.anxiety,
        vector.anger,
        vector.calm,
        vector.loneliness,
        vector.hope,
        vector.shame,
    ]


def similarity(a: EmotionAnalysis, b: EmotionAnalysis) -> float:
    left = vector_values(a)
    right = vector_values(b)
    dot = sum(x * y for x, y in zip(left, right))
    left_norm = math.sqrt(sum(x * x for x in left))
    right_norm = math.sqrt(sum(y * y for y in right))
    cosine = dot / max(left_norm * right_norm, 0.0001)
    intensity = 1 - abs(a.intensity - b.intensity)
    valence = 1 - abs(a.valence - b.valence) / 2
    return round(max(0, min(1, 0.74 * cosine + 0.16 * intensity + 0.10 * valence)), 3)


def anonymous_alias(analysis: EmotionAnalysis, seed: str) -> str:
    options = ALIAS_PREFIX.get(analysis.primary_emotion, ALIAS_PREFIX["calm"])
    index = int(uuid4().hex[:2], 16) % len(options)
    suffix = abs(hash(seed)) % 90 + 10
    return f"匿名{options[index]} {suffix}"


def gradient_for(analysis: EmotionAnalysis) -> str:
    return GRADIENTS.get(analysis.primary_emotion, GRADIENTS["calm"])


def room_title(analysis: EmotionAnalysis) -> str:
    names = {
        "joy": "轻快同频房",
        "sadness": "蓝色同频房",
        "anxiety": "未眠同频房",
        "anger": "热浪同频房",
        "calm": "平静同频房",
        "loneliness": "远岛同频房",
        "hope": "新芽同频房",
        "shame": "回声同频房",
    }
    return names.get(analysis.primary_emotion, "同频匿名房")


def system_message(room_id: str, text: str) -> ChatMessage:
    return ChatMessage(room_id=room_id, sender_id="system", sender_alias="VibeChat", role="system", text=text)


class MoodStore:
    def __init__(self) -> None:
        self._rooms: dict[str, RoomRecord] = {}
        self._lock = asyncio.Lock()

    async def join(self, user_id: str, analysis: EmotionAnalysis) -> tuple[str, str, ChatRoom, Participant, float | None]:
        async with self._lock:
            existing = self._find_existing_participant(user_id)
            if existing:
                record = self._rooms[existing[0]]
                participant = record.room.participants[existing[1]]
                status = "waiting" if record.room.awaiting_peer else "matched"
                return status, "你已在当前匿名房间中。", deepcopy(record.room), participant, record.room.match_score

            participant = Participant(
                user_id=user_id,
                alias=anonymous_alias(analysis, user_id),
                avatar_gradient=gradient_for(analysis),
                emotion_label=analysis.label,
            )

            candidate = self._best_room_for(analysis, user_id)
            if candidate:
                record, score = candidate
                record.room.participants.append(participant)
                record.room.awaiting_peer = False
                record.room.kind = "pair"
                record.room.status = "matched"
                record.room.match_score = score
                record.room.updated_at = utc_now()
                record.analyses[user_id] = analysis
                record.messages.append(system_message(record.room.id, f"匹配成功，相似度 {round(score * 100)}%。你们都处在相近的情绪色彩里。"))
                record.messages.append(system_message(record.room.id, self._icebreaker(record)))
                return "matched", "找到一位相似情绪状态的匿名用户。", deepcopy(record.room), participant, score

            room = ChatRoom(title=room_title(analysis), participants=[participant])
            record = RoomRecord(room=room, analyses={user_id: analysis})
            record.messages.append(system_message(room.id, "已创建匿名等待房间，系统会把相似情绪状态的下一位用户加入这里。"))
            self._rooms[room.id] = record
            return "waiting", "暂未找到相似在线用户，已创建等待房间。", deepcopy(room), participant, None

    async def room(self, room_id: str) -> ChatRoom:
        async with self._lock:
            return deepcopy(self._require(room_id).room)

    async def messages(self, room_id: str) -> tuple[ChatRoom, list[ChatMessage]]:
        async with self._lock:
            record = self._require(room_id)
            return deepcopy(record.room), deepcopy(record.messages)

    async def send_message(self, room_id: str, user_id: str, text: str) -> tuple[ChatRoom, list[ChatMessage]]:
        async with self._lock:
            record = self._require(room_id)
            sender = self._participant(record, user_id)
            record.messages.append(ChatMessage(room_id=room_id, sender_id=user_id, sender_alias=sender.alias, role="user", text=text))
            record.room.updated_at = utc_now()
            if self._looks_crisis(text):
                record.messages.append(
                    system_message(
                        room_id,
                        "这条消息包含高风险信号。请优先联系身边可信任的人或当地紧急求助资源，VibeChat 不能替代专业帮助。",
                    )
                )
            return deepcopy(record.room), deepcopy(record.messages)

    def _best_room_for(self, analysis: EmotionAnalysis, user_id: str) -> tuple[RoomRecord, float] | None:
        best: tuple[RoomRecord, float] | None = None
        for record in self._rooms.values():
            if not record.room.awaiting_peer:
                continue
            if any(participant.user_id == user_id for participant in record.room.participants):
                continue
            first = record.room.participants[0]
            other = record.analyses.get(first.user_id)
            if not other:
                continue
            score = similarity(analysis, other)
            if score >= 0.68 and (best is None or score > best[1]):
                best = (record, score)
        return best

    def _find_existing_participant(self, user_id: str) -> tuple[str, int] | None:
        for room_id, record in self._rooms.items():
            for index, participant in enumerate(record.room.participants):
                if participant.user_id == user_id:
                    return room_id, index
        return None

    def _require(self, room_id: str) -> RoomRecord:
        if room_id not in self._rooms:
            raise KeyError(room_id)
        return self._rooms[room_id]

    @staticmethod
    def _participant(record: RoomRecord, user_id: str) -> Participant:
        for participant in record.room.participants:
            if participant.user_id == user_id:
                return participant
        raise PermissionError("User is not in this room")

    @staticmethod
    def _looks_crisis(text: str) -> bool:
        lower = text.lower()
        return any(term in lower for term in ["自杀", "轻生", "不想活", "suicide", "kill myself", "end my life"])

    @staticmethod
    def _icebreaker(record: RoomRecord) -> str:
        labels = [analysis.label for analysis in record.analyses.values()]
        if len(labels) >= 2:
            return f"破冰问题：你们的「{labels[0]}」和「{labels[1]}」分别从今天哪个瞬间开始变明显？"
        return "破冰问题：今天哪个瞬间最能代表你现在的状态？"
