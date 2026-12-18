from datetime import datetime, timezone
import json
from typing import Any
from bson import ObjectId
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
import jwt

from auth_utils import decode_access_token
from db import get_db

router = APIRouter(tags=["WebSocket Signalling"])


class RoomConnectionManager:
    def __init__(self):
        self.rooms: dict[str, list[dict[str, Any]]] = {}

    async def connect(self, lecture_id: str, websocket: WebSocket, user: dict):
        await websocket.accept()
        self.rooms.setdefault(lecture_id, []).append(
            {
                "ws": websocket,
                "user_id": str(user["_id"]),
                "role": user["role"],
                "name": user["full_name"],
            }
        )

    def disconnect(self, lecture_id: str, websocket: WebSocket):
        conns = self.rooms.get(lecture_id, [])
        self.rooms[lecture_id] = [c for c in conns if c["ws"] is not websocket]
        if not self.rooms[lecture_id]:
            self.rooms.pop(lecture_id, None)

    async def broadcast_to_room(
        self,
        lecture_id: str,
        payload: dict[str, Any],
        roles_allowed: set[str] | None = None,
        exclude_ws: WebSocket | None = None,
    ):
        conns = list(self.rooms.get(lecture_id, []))
        dead: list[WebSocket] = []
        message = json.dumps(payload)

        for entry in conns:
            ws: WebSocket = entry["ws"]
            if ws is exclude_ws:
                continue
            if roles_allowed and entry.get("role") not in roles_allowed:
                continue
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)

        for d in dead:
            self.disconnect(lecture_id, d)

    async def send_to_user(self, lecture_id: str, target_user_id: str, payload: dict[str, Any]):
        conns = list(self.rooms.get(lecture_id, []))
        message = json.dumps(payload)
        for entry in conns:
            if entry.get("user_id") == target_user_id:
                try:
                    await entry["ws"].send_text(message)
                except Exception:
                    self.disconnect(lecture_id, entry["ws"])


room_manager = RoomConnectionManager()


def _authenticate_ws_token(token: str | None) -> dict | None:
    if not token:
        return None
    try:
        claims = decode_access_token(token)
    except jwt.PyJWTError:
        return None
    user_id = claims.get("sub")
    if not user_id or not ObjectId.is_valid(user_id):
        return None
    return get_db()["users"].find_one({"_id": ObjectId(user_id)})


@router.websocket("/ws/lectures/{lecture_id}")
async def lecture_websocket(
    websocket: WebSocket,
    lecture_id: str,
    token: str | None = Query(default=None),
):
    user = _authenticate_ws_token(token)
    if not user:
        await websocket.close(code=4001, reason="Unauthorized")
        return

    if not ObjectId.is_valid(lecture_id):
        await websocket.close(code=4004, reason="Invalid lecture ID")
        return

    lecture = get_db()["lectures"].find_one({"_id": ObjectId(lecture_id)})
    if not lecture:
        await websocket.close(code=4004, reason="Lecture not found")
        return

    await room_manager.connect(lecture_id, websocket, user)
    now_iso = datetime.now(timezone.utc).isoformat()

    await room_manager.broadcast_to_room(
        lecture_id,
        {
            "type": "presence_update",
            "event": "joined_room",
            "lecture_id": lecture_id,
            "user_id": str(user["_id"]),
            "user_name": user["full_name"],
            "role": user["role"],
            "timestamp": now_iso,
        },
        exclude_ws=websocket,
    )

    try:
        while True:
            raw_text = await websocket.receive_text()
            try:
                data = json.loads(raw_text)
            except json.JSONDecodeError:
                continue

            msg_type = data.get("type")
            sender_id = str(user["_id"])
            sender_role = user["role"]
            sender_name = user["full_name"]

            if msg_type in ("webrtc_offer", "webrtc_answer", "webrtc_ice_candidate"):
                target_user_id = data.get("target_user_id")
                signal_payload = {
                    "type": msg_type,
                    "lecture_id": lecture_id,
                    "from_user_id": sender_id,
                    "from_name": sender_name,
                    "from_role": sender_role,
                    "sdp": data.get("sdp"),
                    "candidate": data.get("candidate"),
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
                if target_user_id:
                    await room_manager.send_to_user(lecture_id, str(target_user_id), signal_payload)
                else:
                    await room_manager.broadcast_to_room(
                        lecture_id, signal_payload, exclude_ws=websocket
                    )

            elif msg_type == "screen_share_state" and sender_role == "lecturer":
                await room_manager.broadcast_to_room(
                    lecture_id,
                    {
                        "type": "screen_share_state",
                        "lecture_id": lecture_id,
                        "is_sharing": bool(data.get("is_sharing", False)),
                        "lecturer_name": sender_name,
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    },
                )

            elif msg_type == "media_state":
                await room_manager.broadcast_to_room(
                    lecture_id,
                    {
                        "type": "media_state",
                        "lecture_id": lecture_id,
                        "user_id": sender_id,
                        "user_name": sender_name,
                        "role": sender_role,
                        "camera_on": bool(data.get("camera_on", True)),
                        "mic_on": bool(data.get("mic_on", True)),
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    },
                    exclude_ws=websocket,
                )

            elif msg_type == "expression_update":
                target_student_id = str(data.get("student_id") or sender_id)
                await room_manager.broadcast_to_room(
                    lecture_id,
                    {
                        "type": "expression_update",
                        "lecture_id": lecture_id,
                        "student_id": target_student_id,
                        "student_name": data.get("student_name") or sender_name,
                        "face_detected": bool(data.get("face_detected", False)),
                        "predicted_expression": data.get("predicted_expression"),
                        "confidence": data.get("confidence", 0.0),
                        "bbox": data.get("bbox"),
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    },
                    roles_allowed={"lecturer"},
                    exclude_ws=websocket,
                )

            elif msg_type == "approved_announcement" and sender_role == "lecturer":
                message_text = str(data.get("message", "")).strip()
                if message_text:
                    await room_manager.broadcast_to_room(
                        lecture_id,
                        {
                            "type": "classroom_announcement",
                            "lecture_id": lecture_id,
                            "title": str(data.get("title", "Classroom Announcement")),
                            "message": message_text,
                            "timestamp": datetime.now(timezone.utc).isoformat(),
                        },
                        roles_allowed={"student"},
                    )

    except WebSocketDisconnect:
        room_manager.disconnect(lecture_id, websocket)
        await room_manager.broadcast_to_room(
            lecture_id,
            {
                "type": "presence_update",
                "event": "left_room",
                "lecture_id": lecture_id,
                "user_id": str(user["_id"]),
                "user_name": user["full_name"],
                "role": user["role"],
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )