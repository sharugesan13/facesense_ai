import base64
from collections import Counter
from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
import time
from typing import Literal
from bson import ObjectId
import cv2
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
import numpy as np
from PIL import Image
from pydantic import BaseModel, Field
import torch
import torch.nn as nn
import torch.nn.functional as F
from torchvision import transforms
from torchvision.models import convnext_tiny

from auth_router import get_current_user, require_role
from db import get_db
from ws_router import room_manager

load_dotenv()

router = APIRouter(prefix="/api/vision", tags=["Facial Expression Recognition & Insights"])

DEFAULT_CLASSES = ["angry", "disgust", "fear", "happy", "neutral", "sad", "surprise"]
DEFAULT_IMG_SIZE = 224
EMA_ALPHA = 0.35
FACE_PAD_RATIO = 0.12

FER_MODEL_PATH = Path(
    os.environ.get(
        "FER_MODEL_PATH",
        str(Path(__file__).resolve().parents[2] / "convnext_tiny_fer2013_focal_best.pt"),
    )
)
FER_INFERENCE_FPS = float(os.environ.get("FER_INFERENCE_FPS", "2.0"))

_model: nn.Module | None = None
_device: torch.device | None = None
_class_names: list[str] = list(DEFAULT_CLASSES)
_img_size: int = DEFAULT_IMG_SIZE
_preprocess = None
_face_cascade: cv2.CascadeClassifier | None = None
_last_sample_ts: dict[str, float] = {}
_student_ema_probs: dict[str, np.ndarray] = {}


def get_device() -> torch.device:
    if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
        return torch.device("mps")
    if torch.cuda.is_available():
        return torch.device("cuda")
    return torch.device("cpu")


def build_preprocess(img_size: int):
    return transforms.Compose(
        [
            transforms.Grayscale(num_output_channels=3),
            transforms.Resize((img_size, img_size)),
            transforms.ToTensor(),
            transforms.Normalize(
                mean=[0.485, 0.456, 0.406],
                std=[0.229, 0.224, 0.225],
            ),
        ]
    )


def get_fer_model() -> tuple[nn.Module, torch.device, list[str], int]:
    global _model, _device, _class_names, _img_size, _preprocess

    if _model is not None and _device is not None and _preprocess is not None:
        return _model, _device, _class_names, _img_size

    if not FER_MODEL_PATH.exists():
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Checkpoint not found at '{FER_MODEL_PATH}'.",
        )

    device = get_device()
    ckpt = torch.load(FER_MODEL_PATH, map_location="cpu", weights_only=False)

    class_names = (
        [str(c).lower() for c in ckpt.get("class_names", DEFAULT_CLASSES)]
        if isinstance(ckpt, dict)
        else list(DEFAULT_CLASSES)
    )
    img_size = int(ckpt.get("img_size", DEFAULT_IMG_SIZE)) if isinstance(ckpt, dict) else DEFAULT_IMG_SIZE

    model = convnext_tiny(weights=None)
    in_features = model.classifier[2].in_features
    model.classifier[2] = nn.Sequential(
        nn.Dropout(p=0.4),
        nn.Linear(in_features, len(class_names)),
    )

    state_dict = (
        ckpt["model_state_dict"]
        if isinstance(ckpt, dict) and "model_state_dict" in ckpt
        else ckpt
    )
    if isinstance(state_dict, dict):
        state_dict = {k.replace("module.", ""): v for k, v in state_dict.items()}

    model.load_state_dict(state_dict)
    model.to(device).eval()

    preprocess = build_preprocess(img_size)
    with torch.no_grad():
        _ = model(torch.zeros(1, 3, img_size, img_size, device=device))

    _model = model
    _device = device
    _class_names = class_names
    _img_size = img_size
    _preprocess = preprocess
    return _model, _device, _class_names, _img_size


def get_face_cascade() -> cv2.CascadeClassifier:
    global _face_cascade
    if _face_cascade is None:
        cascade_path = os.path.join(cv2.data.haarcascades, "haarcascade_frontalface_default.xml")
        clf = cv2.CascadeClassifier(cascade_path)
        if clf.empty():
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to load Haar Cascade from {cascade_path}.",
            )
        _face_cascade = clf
    return _face_cascade


def _decode_image_bytes(raw_bytes: bytes) -> np.ndarray:
    arr = np.frombuffer(raw_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid image frame.")
    return img


class FrameAnalyzeBase64Request(BaseModel):
    lecture_id: str
    student_id: str
    student_name: str = ""
    image_base64: str = Field(..., min_length=16)
    force_sample: bool = False


class SuggestionDecisionRequest(BaseModel):
    decision: Literal["approved", "rejected"]
    custom_message: str | None = Field(default=None, max_length=400)


def _update_ema(ema_key: str, raw_probs: np.ndarray) -> np.ndarray:
    prev = _student_ema_probs.get(ema_key)
    if prev is None or prev.shape != raw_probs.shape:
        smoothed = raw_probs.copy()
    else:
        smoothed = EMA_ALPHA * raw_probs + (1.0 - EMA_ALPHA) * prev
    _student_ema_probs[ema_key] = smoothed
    return smoothed


def _run_face_and_expression(img_bgr: np.ndarray, ema_key: str) -> dict:
    model, device, class_names, _ = get_fer_model()
    assert _preprocess is not None

    h, w, _ = img_bgr.shape
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    gray_eq = cv2.equalizeHist(gray)

    cascade = get_face_cascade()
    faces = cascade.detectMultiScale(
        gray_eq,
        scaleFactor=1.15,
        minNeighbors=5,
        minSize=(80, 80),
    )

    if len(faces) == 0:
        _student_ema_probs.pop(ema_key, None)
        return {
            "face_detected": False,
            "bbox": None,
            "predicted_expression": None,
            "confidence": 0.0,
            "probabilities": {cls: 0.0 for cls in class_names},
        }

    x, y, fw, fh = max(faces, key=lambda b: b[2] * b[3])
    pad_x = int(fw * FACE_PAD_RATIO)
    pad_y = int(fh * FACE_PAD_RATIO)
    x1 = max(0, x - pad_x)
    y1 = max(0, y - pad_y)
    x2 = min(w, x + fw + pad_x)
    y2 = min(h, y + fh + pad_y)

    if x2 <= x1 or y2 <= y1:
        return {
            "face_detected": False,
            "bbox": None,
            "predicted_expression": None,
            "confidence": 0.0,
            "probabilities": {cls: 0.0 for cls in class_names},
        }

    face_crop_bgr = img_bgr[y1:y2, x1:x2]
    face_pil = Image.fromarray(cv2.cvtColor(face_crop_bgr, cv2.COLOR_BGR2RGB))
    tensor = _preprocess(face_pil).unsqueeze(0).to(device)

    with torch.no_grad():
        logits = model(tensor)
        raw_probs = F.softmax(logits, dim=1).squeeze(0).cpu().numpy()

    smoothed_probs = _update_ema(ema_key, raw_probs)
    print("RAW:", {class_names[i]: round(float(raw_probs[i]), 3) for i in range(len(class_names))}, "| EMA:", {class_names[i]: round(float(smoothed_probs[i]), 3) for i in range(len(class_names))})
    best_idx = int(np.argmax(smoothed_probs))
    predicted_label = class_names[best_idx]
    confidence_pct = round(float(smoothed_probs[best_idx]) * 100.0, 2)

    prob_map = {
        class_names[i]: round(float(smoothed_probs[i]) * 100.0, 2)
        for i in range(len(class_names))
    }

    return {
        "face_detected": True,
        "bbox": {"x": int(x1), "y": int(y1), "w": int(x2 - x1), "h": int(y2 - y1)},
        "predicted_expression": predicted_label,
        "confidence": confidence_pct,
        "probabilities": prob_map,
    }


def _record_and_respond(
    lecture_id: str,
    student_id: str,
    student_name: str,
    img_bgr: np.ndarray,
    force_sample: bool = False,
) -> dict:
    if not ObjectId.is_valid(lecture_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid lecture_id.")

    sample_key = f"{lecture_id}:{student_id}"
    now_ts = time.monotonic()
    min_interval = 1.0 / max(FER_INFERENCE_FPS, 0.2)

    if not force_sample and sample_key in _last_sample_ts:
        if (now_ts - _last_sample_ts[sample_key]) < min_interval:
            return {
                "sampled": False,
                "reason": "Frame skipped to respect target inference sampling rate.",
                "lecture_id": lecture_id,
                "student_id": student_id,
            }

    _last_sample_ts[sample_key] = now_ts
    result = _run_face_and_expression(img_bgr, ema_key=sample_key)
    now_dt = datetime.now(timezone.utc)

    db = get_db()
    if result["face_detected"]:
        db["expression_logs"].insert_one(
            {
                "lecture_id": ObjectId(lecture_id),
                "student_id": student_id,
                "student_name": student_name or student_id,
                "predicted_expression": result["predicted_expression"],
                "confidence": result["confidence"],
                "probabilities": result["probabilities"],
                "bbox": result["bbox"],
                "timestamp": now_dt,
            }
        )

    return {
        "sampled": True,
        "lecture_id": lecture_id,
        "student_id": student_id,
        "student_name": student_name or student_id,
        "timestamp": now_dt.isoformat(),
        "disclaimer": "Visible facial expression classification only; not a measure of emotion, attention, or fatigue.",
        **result,
    }


@router.post("/analyze-frame")
def analyze_frame_base64(
    payload: FrameAnalyzeBase64Request,
    lecturer: dict = Depends(require_role(["lecturer"])),
):
    b64_str = payload.image_base64.split(",")[-1].strip()
    try:
        raw_bytes = base64.b64decode(b64_str, validate=True)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid base64 image payload.")

    img_bgr = _decode_image_bytes(raw_bytes)
    return _record_and_respond(
        lecture_id=payload.lecture_id,
        student_id=payload.student_id,
        student_name=payload.student_name,
        img_bgr=img_bgr,
        force_sample=payload.force_sample,
    )


@router.post("/analyze-frame-upload")
async def analyze_frame_upload(
    lecture_id: str = Form(...),
    student_id: str = Form(...),
    student_name: str = Form(default=""),
    force_sample: bool = Form(default=False),
    file: UploadFile = File(...),
    lecturer: dict = Depends(require_role(["lecturer"])),
):
    raw_bytes = await file.read()
    img_bgr = _decode_image_bytes(raw_bytes)
    return _record_and_respond(
        lecture_id=lecture_id,
        student_id=student_id,
        student_name=student_name,
        img_bgr=img_bgr,
        force_sample=force_sample,
    )


@router.get("/insights/{lecture_id}")
def get_lecture_insights(
    lecture_id: str,
    lecturer: dict = Depends(require_role(["lecturer"])),
):
    if not ObjectId.is_valid(lecture_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid lecture_id.")

    _, _, class_names, _ = get_fer_model()
    db = get_db()
    oid = ObjectId(lecture_id)
    logs = list(db["expression_logs"].find({"lecture_id": oid}).sort("timestamp", 1))

    total_detections = len(logs)
    overall_counts = Counter(
        str(row.get("predicted_expression", "")).lower()
        for row in logs
        if row.get("predicted_expression")
    )

    overall_distribution = [
        {
            "expression": cls,
            "count": overall_counts.get(cls, 0),
            "percentage": round((overall_counts.get(cls, 0) / total_detections) * 100.0, 2)
            if total_detections > 0
            else 0.0,
        }
        for cls in class_names
    ]

    by_student: dict[str, list[dict]] = {}
    for row in logs:
        sid = str(row.get("student_id", "unknown"))
        by_student.setdefault(sid, []).append(row)

    student_summaries = []
    for sid, s_logs in by_student.items():
        s_counts = Counter(
            str(r.get("predicted_expression", "")).lower()
            for r in s_logs
            if r.get("predicted_expression")
        )
        top_expr = s_counts.most_common(1)[0][0] if s_counts else None
        recent_exprs = [
            str(r.get("predicted_expression", "")).lower()
            for r in s_logs[-10:]
            if r.get("predicted_expression")
        ]
        recent_counts = Counter(recent_exprs)
        recent_shares = {
            cls: round((recent_counts.get(cls, 0) / len(recent_exprs)) * 100.0, 1)
            for cls in class_names
            if recent_counts.get(cls, 0) > 0
        }
        student_summaries.append(
            {
                "student_id": sid,
                "student_name": s_logs[-1].get("student_name", sid),
                "detections": len(s_logs),
                "most_frequent_expression": top_expr,
                "latest_expression": str(s_logs[-1].get("predicted_expression", "")).lower() or None,
                "latest_confidence": s_logs[-1].get("confidence", 0.0),
                "recent_expression_shares": recent_shares,
                "counts": dict(s_counts),
            }
        )

    buckets: dict[str, Counter] = {}
    for row in logs:
        ts = row.get("timestamp")
        if not ts:
            continue
        ts_utc = ts.replace(tzinfo=timezone.utc if ts.tzinfo is None else ts.tzinfo)
        bucket_key = ts_utc.strftime("%H:%M")
        expr_key = str(row.get("predicted_expression", "neutral")).lower()
        buckets.setdefault(bucket_key, Counter())[expr_key] += 1

    timeline = [
        {"time_bucket": b_key, **dict(b_counter)}
        for b_key, b_counter in sorted(buckets.items())
    ]

    dominant_expression = overall_counts.most_common(1)[0][0] if overall_counts else None

    return {
        "lecture_id": lecture_id,
        "participants_monitored": len(by_student),
        "total_detected_faces": total_detections,
        "dominant_expression": dominant_expression,
        "overall_distribution": overall_distribution,
        "student_summaries": student_summaries,
        "timeline": timeline,
        "disclaimer": "Statistics reflect visible facial expression classifications only, not student performance, attention, or emotional state.",
    }


@router.post("/suggestions/evaluate/{lecture_id}")
def evaluate_activity_suggestion(
    lecture_id: str,
    window_minutes: int = 5,
    lecturer: dict = Depends(require_role(["lecturer"])),
):
    if not ObjectId.is_valid(lecture_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid lecture_id.")

    db = get_db()
    oid = ObjectId(lecture_id)
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=window_minutes)
    recent_logs = list(
        db["expression_logs"].find({"lecture_id": oid, "timestamp": {"$gte": cutoff}})
    )

    if not recent_logs:
        return {
            "suggestion_created": False,
            "reason": "No recent facial expression detections in the selected monitoring window.",
        }

    counts = Counter(
        str(r.get("predicted_expression", "")).lower()
        for r in recent_logs
        if r.get("predicted_expression")
    )
    total = sum(counts.values())
    sad_neutral_share = (counts.get("sad", 0) + counts.get("neutral", 0)) / max(total, 1)

    if sad_neutral_share >= 0.55:
        rationale = (
            f"Recent detections show {round(sad_neutral_share * 100, 1)}% combined sad and neutral facial expressions "
            f"across {total} samples in the last {window_minutes} minutes."
        )
        suggested_action = "Consider taking a short break or starting an interactive Q&A / poll activity."
        student_message = (
            "Your lecturer has suggested a short break or interactive check-in. "
            "Take a moment to reset—the lecture will continue shortly."
        )
    else:
        rationale = (
            f"Recent detections show varied visible expressions across {total} samples in the last {window_minutes} minutes."
        )
        suggested_action = "Consider a quick knowledge-check question or recap prompt to keep participation interactive."
        student_message = "Your lecturer has shared a quick interactive check-in prompt during class."

    suggestion_doc = {
        "lecture_id": oid,
        "lecturer_id": lecturer["_id"],
        "status": "pending",
        "rationale": rationale,
        "suggested_action": suggested_action,
        "student_message": student_message,
        "created_at": datetime.now(timezone.utc),
        "reviewed_at": None,
    }
    ins = db["activity_suggestions"].insert_one(suggestion_doc)
    suggestion_doc["_id"] = ins.inserted_id

    return {
        "suggestion_created": True,
        "suggestion": {
            "id": str(suggestion_doc["_id"]),
            "lecture_id": lecture_id,
            "status": "pending",
            "rationale": rationale,
            "suggested_action": suggested_action,
            "student_message": student_message,
            "created_at": suggestion_doc["created_at"].isoformat(),
        },
    }


@router.get("/suggestions/{lecture_id}")
def list_suggestions(
    lecture_id: str,
    current_user: dict = Depends(get_current_user),
):
    if not ObjectId.is_valid(lecture_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid lecture_id.")

    query: dict = {"lecture_id": ObjectId(lecture_id)}
    if current_user["role"] == "student":
        query["status"] = "approved"

    rows = list(get_db()["activity_suggestions"].find(query).sort("created_at", -1))
    return {
        "suggestions": [
            {
                "id": str(r["_id"]),
                "lecture_id": str(r["lecture_id"]),
                "status": r["status"],
                "rationale": r.get("rationale", "") if current_user["role"] == "lecturer" else None,
                "suggested_action": r.get("suggested_action", "") if current_user["role"] == "lecturer" else None,
                "student_message": r.get("student_message", ""),
                "created_at": r["created_at"].isoformat() if r.get("created_at") else None,
                "reviewed_at": r["reviewed_at"].isoformat() if r.get("reviewed_at") else None,
            }
            for r in rows
        ]
    }


@router.post("/suggestions/{suggestion_id}/decision")
async def decide_suggestion(
    suggestion_id: str,
    payload: SuggestionDecisionRequest,
    lecturer: dict = Depends(require_role(["lecturer"])),
):
    if not ObjectId.is_valid(suggestion_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid suggestion_id.")

    db = get_db()
    oid = ObjectId(suggestion_id)
    doc = db["activity_suggestions"].find_one({"_id": oid, "lecturer_id": lecturer["_id"]})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Suggestion not found.")

    now = datetime.now(timezone.utc)
    final_msg = (
        payload.custom_message.strip()
        if payload.custom_message and payload.custom_message.strip()
        else doc["student_message"]
    )

    db["activity_suggestions"].update_one(
        {"_id": oid},
        {
            "$set": {
                "status": payload.decision,
                "student_message": final_msg,
                "reviewed_at": now,
            }
        },
    )

    if payload.decision == "approved":
        db["announcements"].insert_one(
            {
                "lecture_id": doc["lecture_id"],
                "lecturer_id": lecturer["_id"],
                "title": "Classroom Announcement",
                "message": final_msg,
                "source": "ai_activity_suggestion",
                "created_at": now,
            }
        )
        await room_manager.broadcast_to_room(
            str(doc["lecture_id"]),
            {
                "type": "classroom_announcement",
                "lecture_id": str(doc["lecture_id"]),
                "title": "Classroom Announcement",
                "message": final_msg,
                "timestamp": now.isoformat(),
            },
            roles_allowed={"student"},
        )

    return {
        "id": suggestion_id,
        "status": payload.decision,
        "student_message": final_msg,
        "reviewed_at": now.isoformat(),
    }


@router.get("/announcements/{lecture_id}")
def get_lecture_announcements(
    lecture_id: str,
    current_user: dict = Depends(get_current_user),
):
    if not ObjectId.is_valid(lecture_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid lecture_id.")

    rows = list(
        get_db()["announcements"]
        .find({"lecture_id": ObjectId(lecture_id)})
        .sort("created_at", -1)
    )
    return {
        "announcements": [
            {
                "id": str(r["_id"]),
                "lecture_id": str(r["lecture_id"]),
                "title": r.get("title", "Classroom Announcement"),
                "message": r.get("message", ""),
                "source": r.get("source", "lecturer"),
                "created_at": r["created_at"].isoformat() if r.get("created_at") else None,
            }
            for r in rows
        ]
    }